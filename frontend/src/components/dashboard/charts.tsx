'use client';

import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, Empty } from '@/components/ui';
import { number } from '@/lib/utils';

export interface Series {
  key: string;
  label: string;
}

const tick = { fill: 'var(--muted)', fontSize: 11 };
const colors = ['var(--series-1)', 'var(--series-2)'];

/** Bar chart with at most two series, a hover tooltip and a table alternative. */
export function BarCard({
  title,
  data,
  category,
  series,
  horizontal,
  unit = '',
}: {
  title: string;
  data: object[] | null;
  category: string;
  series: Series[];
  horizontal?: boolean;
  unit?: string;
}) {
  if (!data) return null;
  const compact = (v: number) => new Intl.NumberFormat('en-US', { notation: 'compact' }).format(v);
  return (
    <Card title={title}>
      {!data.length ? (
        <Empty>No data yet</Empty>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={Math.max(230, horizontal ? data.length * 32 + 40 : 230)}>
            <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} barGap={2} margin={{ right: horizontal ? 40 : 8 }}>
              <CartesianGrid stroke="var(--border)" vertical={!!horizontal} horizontal={!horizontal} />
              {horizontal ? (
                <>
                  <XAxis type="number" allowDecimals={false} domain={unit === '%' ? [0, (max: number) => Math.max(100, max)] : undefined} tick={tick} tickLine={false} axisLine={false} tickFormatter={compact} />
                  <YAxis type="category" dataKey={category} tick={tick} width={110} tickLine={false} />
                </>
              ) : (
                <>
                  <XAxis dataKey={category} tick={tick} tickLine={false} />
                  <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} tickFormatter={compact} width={45} />
                </>
              )}
              <Tooltip
                cursor={{ fill: 'var(--hover)' }}
                formatter={(value) => number(Number(value), unit)}
                contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                itemStyle={{ color: 'var(--text)' }}
              />
              {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span style={{ color: 'var(--text)' }}>{v}</span>} />}
              {series.map((s, i) => (
                <Bar key={s.key} dataKey={s.key} name={s.label} fill={colors[i]} maxBarSize={24} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} isAnimationActive={false}>
                  {horizontal && series.length === 1 && (
                    <LabelList dataKey={s.key} position="right" formatter={(v) => `${v}${unit}`} style={{ fill: 'var(--muted)', fontSize: 11 }} />
                  )}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
          <details className="mt-2 text-xs text-muted">
            <summary className="cursor-pointer">View as table</summary>
            <table className="mt-1 w-full">
              <thead>
                <tr>
                  <th className="text-left font-medium">{title}</th>
                  {series.map((s) => (
                    <th key={s.key} className="text-right font-medium">
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(data as Record<string, string | number>[]).map((row) => (
                  <tr key={row[category]}>
                    <td>{row[category]}</td>
                    {series.map((s) => (
                      <td key={s.key} className="text-right tabular-nums">
                        {number(Number(row[s.key]), unit)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </Card>
  );
}
