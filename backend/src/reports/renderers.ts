import { Workbook } from 'exceljs';
import PDFDocument = require('pdfkit');
import { ReportModel, Section } from './report-data';

const amount = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Text for a cell; money fields and columns get two decimals. */
function cell(section: Section, value: string | number, column: number, label?: string): string {
  if (typeof value !== 'number') return value;
  const isMoney = section.table
    ? section.table.money?.includes(column)
    : /amount|quotation|recurring/i.test(label ?? '');
  return isMoney ? amount(value) : String(value);
}

/** Stops spreadsheet programs from evaluating user text as a formula. */
const safe = (v: string | number) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) && v !== '-' ? `'${v}` : v);

export function renderCsv(model: ReportModel): Buffer {
  const quote = (v: string | number) => `"${String(safe(v)).replace(/"/g, '""')}"`;
  const lines = [[model.title], [model.company.name], ...model.header].map((r) => r.map(quote).join(','));
  for (const s of model.sections) {
    lines.push('', quote(s.title));
    if (s.fields) lines.push(...s.fields.map((f) => f.map(quote).join(',')));
    if (s.table) lines.push(s.table.head.map(quote).join(','), ...s.table.rows.map((r) => r.map(quote).join(',')));
    if (s.text) lines.push(quote(s.text));
  }
  // The byte-order mark makes Excel read the file as UTF-8.
  return Buffer.from('﻿' + lines.join('\r\n'), 'utf8');
}

const logoOf = (model: ReportModel) => {
  const match = model.company.logo?.match(/^data:image\/(png|jpeg);base64,(.+)$/);
  return match ? { extension: match[1] as 'png' | 'jpeg', buffer: Buffer.from(match[2], 'base64') } : null;
};

export async function renderXlsx(model: ReportModel): Promise<Buffer> {
  const book = new Workbook();
  book.creator = model.company.name;
  const summary = book.addWorksheet('Summary');
  summary.columns = [{ width: 34 }, { width: 45 }];
  summary.addRow([model.company.name]).font = { bold: true, size: 16 };
  summary.addRow([model.title]).font = { bold: true };
  model.header.forEach((h) => summary.addRow(h.map(safe)));
  const logo = logoOf(model);
  if (logo) {
    const id = book.addImage({ buffer: logo.buffer as never, extension: logo.extension });
    summary.addImage(id, { tl: { col: 2, row: 0 }, ext: { width: 120, height: 60 } });
  }

  for (const s of model.sections) {
    if (s.table) {
      const sheet = book.addWorksheet(s.title.slice(0, 31));
      sheet.addRow(s.table.head).font = { bold: true };
      s.table.rows.forEach((r) => sheet.addRow(r.map(safe)));
      sheet.columns.forEach((c, i) => {
        c.width = i === 0 ? 34 : 18;
        if (s.table!.money?.includes(i)) c.numFmt = '#,##0.00';
      });
    } else {
      summary.addRow([]);
      summary.addRow([s.title]).font = { bold: true };
      s.fields?.forEach(([k, v]) => {
        const row = summary.addRow([k, safe(v)]);
        if (typeof v === 'number' && /amount|quotation|recurring/i.test(k)) row.getCell(2).numFmt = '#,##0.00';
      });
      if (s.text) {
        const row = summary.addRow([safe(s.text)]);
        summary.mergeCells(row.number, 1, row.number, 2);
        row.getCell(1).alignment = { wrapText: true, vertical: 'top' };
        row.height = 15 * Math.max(1, s.text.split('\n').length + Math.floor(s.text.length / 80));
      }
    }
  }
  return Buffer.from(await book.xlsx.writeBuffer());
}

/** Note: the built-in PDF fonts cover Latin text only. */
export function renderPdf(model: ReportModel): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = 45;
    const width = doc.page.width - 90;
    const bottom = () => doc.page.height - 60;
    const ensure = (height: number) => {
      if (doc.y + height > bottom()) doc.addPage();
    };

    const logo = logoOf(model);
    if (logo) {
      try {
        doc.image(logo.buffer, doc.page.width - 165, 40, { fit: [120, 55], align: 'right' });
      } catch {
        // A corrupt logo must not block the report.
      }
    }
    doc.font('Helvetica-Bold').fontSize(18).fillColor('#1e293b').text(model.company.name, left, 45, { width: width - 130 });
    doc.fontSize(12).fillColor('#4f46e5').text(model.title);
    doc.font('Helvetica').fontSize(9).fillColor('#64748b');
    model.header.forEach(([k, v]) => doc.text(`${k}: ${v}`));
    doc.moveDown();

    const row = (cells: string[], widths: number[], bold: boolean) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
      const height = Math.max(...cells.map((c, i) => doc.heightOfString(c, { width: widths[i] - 8 }))) + 7;
      ensure(height);
      const y = doc.y;
      if (bold) doc.rect(left, y, width, height).fill('#eef2ff');
      let x = left;
      cells.forEach((c, i) => {
        doc.fillColor('#1e293b').text(c, x + 4, y + 4, { width: widths[i] - 8 });
        x += widths[i];
      });
      doc.moveTo(left, y + height).lineTo(left + width, y + height).strokeColor('#e2e8f0').stroke();
      doc.x = left;
      doc.y = y + height;
    };

    model.sections.forEach((s, index) => {
      ensure(70);
      doc.moveDown(0.8);
      doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#4f46e5').text(`${index + 1}. ${s.title}`, left);
      doc.moveDown(0.3);
      if (s.fields) s.fields.forEach(([k, v]) => row([k, cell(s, v, 1, k)], [width * 0.4, width * 0.6], false));
      if (s.table) {
        if (!s.table.rows.length) {
          doc.font('Helvetica').fontSize(9).fillColor('#64748b').text('None', left);
          return;
        }
        const count = s.table.head.length;
        const first = count > 2 ? width * 0.3 : width * 0.6;
        const widths = [first, ...Array(count - 1).fill((width - first) / (count - 1))];
        row(s.table.head, widths, true);
        s.table.rows.forEach((r) => row(r.map((v, i) => cell(s, v, i)), widths, false));
      }
      if (s.text) doc.font('Helvetica').fontSize(9).fillColor('#1e293b').text(s.text, left, doc.y, { width });
    });

    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0; // otherwise the footer would start a new page
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#94a3b8')
        .text(`Page ${i + 1} of ${pages.count}`, left, doc.page.height - 35, { width, align: 'center' });
    }
    doc.end();
  });
}
