import { type CostMonth, formatMoney, formatMoneyShort } from '@fleet-manager/shared';
import { formatKm, formatMonth, formatMonthLong } from '../lib/format';

export const COST_KINDS = [
  { key: 'fuel', label: 'Fuel', color: 'var(--color-fuel)' },
  { key: 'service', label: 'Service', color: 'var(--color-service)' },
  { key: 'documents', label: 'Insurance and inspection', color: 'var(--color-documents)' },
] as const;

const PAD = { top: 22, right: 4, bottom: 26, left: 52 };

/** Rounds the axis up to 1, 2, 2.5 or 5 times a power of ten per step. */
function axis(max: number, steps = 4): number[] {
  const rough = Math.max(max, 1) / steps;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((factor) => factor * power >= rough) ?? 10) * power;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step);
}

export function CostLegend() {
  return (
    <span className="flex gap-4">
      {COST_KINDS.map(({ key, label, color }) => (
        <span key={key} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5" style={{ background: color }} />
          {label}
        </span>
      ))}
    </span>
  );
}

/** Monthly costs stacked by kind, with the total on top of each bar. */
export function CostChart({
  months,
  width = 820,
  height = 260,
}: {
  months: CostMonth[];
  width?: number;
  height?: number;
}) {
  const ticks = axis(Math.max(...months.map((month) => month.total)));
  const top = ticks.at(-1) || 1;
  const plot = height - PAD.top - PAD.bottom;
  const y = (value: number) => PAD.top + plot * (1 - value / top);
  const slot = (width - PAD.left - PAD.right) / months.length;
  const bar = Math.min(slot * 0.56, 46);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block h-auto w-full"
      role="img"
      aria-label="Costs per month"
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="#e4e4e7" />
          <text
            x={PAD.left - 8}
            y={y(tick) + 4}
            textAnchor="end"
            className="fill-zinc-500 text-[11px]"
          >
            {formatMoneyShort(tick)}
          </text>
        </g>
      ))}
      {months.map((month, index) => {
        const x = PAD.left + slot * index + (slot - bar) / 2;
        let base = 0;
        return (
          <g key={month.month}>
            <title>
              {[
                formatMonthLong(month.month),
                ...COST_KINDS.map(({ key, label }) => `${label}: ${formatMoney(month[key])}`),
                `Distance: ${formatKm(month.distance)}`,
              ].join('\n')}
            </title>
            {COST_KINDS.map(({ key, color }) => {
              const value = month[key];
              if (value === 0) return null;
              const bottom = y(base);
              base += value;
              // One pixel of air keeps neighbouring segments apart.
              const size = Math.max(bottom - y(base) - 1, 1);
              return (
                <rect key={key} x={x} y={bottom - size} width={bar} height={size} fill={color} />
              );
            })}
            <text
              x={x + bar / 2}
              y={y(month.total) - 6}
              textAnchor="middle"
              className="tabular fill-zinc-700 text-[11px] font-semibold"
            >
              {month.total > 0 ? formatMoneyShort(month.total) : ''}
            </text>
            <text
              x={x + bar / 2}
              y={height - 8}
              textAnchor="middle"
              className="fill-zinc-500 text-[11px]"
            >
              {formatMonth(month.month)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
