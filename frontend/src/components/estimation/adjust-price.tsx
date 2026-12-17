'use client';

import { useState } from 'react';
import { Button, Card, Input, Select } from '@/components/ui';
import { useAction } from '@/hooks';
import { cn, money } from '@/lib/utils';
import { api } from '@/services/api';
import type { Project } from '@/types';

type Method = 'PERCENT' | 'AMOUNT' | 'TARGET';

/** Raise or lower the client price: by a percentage, by an amount, or by typing the price you want. */
export function AdjustPrice({ project, before, currency }: { project: Project; before: number; currency: string }) {
  const { act, pending } = useAction();
  const saved = project.priceAdjustmentValue ?? 0;
  const [direction, setDirection] = useState<'up' | 'down'>(saved < 0 ? 'down' : 'up');
  const [method, setMethod] = useState<Method>(project.priceAdjustmentMode === 'PERCENT' ? 'PERCENT' : 'AMOUNT');
  const [value, setValue] = useState(saved ? String(Math.abs(saved)) : '');

  const typed = Number(value);
  const valid = value.trim() !== '' && Number.isFinite(typed) && typed >= 0;
  // The signed change that will be applied, in the project currency.
  const change = !valid ? 0 : method === 'TARGET' ? typed - before : (direction === 'up' ? 1 : -1) * (method === 'PERCENT' ? (before * typed) / 100 : typed);
  const after = Math.max(0, before + change);
  const tooLow = valid && method === 'PERCENT' && direction === 'down' && typed > 100;

  const save = (mode: 'PERCENT' | 'AMOUNT' | null, v: number | null, done: string) =>
    act(() => api.patch(`/projects/${project.id}`, { priceAdjustmentMode: mode, priceAdjustmentValue: v }), done);
  const apply = () => {
    if (!valid || tooLow) return;
    if (method === 'TARGET') return save('AMOUNT', Math.round((typed - before) * 100) / 100, 'Price adjusted');
    save(method, (direction === 'up' ? 1 : -1) * typed, 'Price adjusted');
  };

  return (
    <Card title="Adjust price">
      <p className="mb-3 text-sm text-muted">
        Calculated price: <b className="text-text">{money(before, currency)}</b>. Raise it, give a discount, or type the price you want to quote.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div role="group" aria-label="Direction" className={cn('flex gap-1', method === 'TARGET' && 'hidden')}>
          {(['up', 'down'] as const).map((d) => (
            <Button key={d} variant={direction === d ? 'primary' : 'outline'} aria-pressed={direction === d} onClick={() => setDirection(d)}>
              {d === 'up' ? 'Increase' : 'Decrease'}
            </Button>
          ))}
        </div>
        <label className="text-sm">
          <span className="mb-1 block font-medium">By</span>
          <Select aria-label="Adjust by" className="w-44" value={method} onChange={(e) => setMethod(e.target.value as Method)}>
            <option value="PERCENT">Percent (%)</option>
            <option value="AMOUNT">Amount ({project.currency})</option>
            <option value="TARGET">Set the final price</option>
          </Select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{method === 'PERCENT' ? 'Percent' : method === 'AMOUNT' ? 'Amount' : 'Final price'}</span>
          <Input aria-label="Adjustment value" className="w-40" type="number" min={0} step="any" value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
        <Button loading={pending} disabled={!valid || tooLow} onClick={apply}>Apply</Button>
        {project.priceAdjustmentMode && (
          <Button variant="outline" loading={pending} onClick={() => { setValue(''); save(null, null, 'Adjustment removed'); }}>Remove adjustment</Button>
        )}
      </div>
      {valid && !tooLow && (
        <p className="mt-3 text-sm">
          New price: <b>{money(after, currency)}</b>{' '}
          <span className={cn('text-xs', change < 0 ? 'text-red-600 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300')}>
            ({change >= 0 ? '+' : '−'}{money(Math.abs(change), currency)})
          </span>
        </p>
      )}
      {tooLow && <p className="mt-3 text-sm text-danger">A discount cannot be more than 100%.</p>}
      <p className="mt-3 text-xs text-muted">After adjusting, click “Save as estimate version” so the quotation PDF uses the new price.</p>
    </Card>
  );
}
