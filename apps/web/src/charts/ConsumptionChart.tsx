import { daysBetween, type VehicleDetail } from '@fleet-manager/shared';
import { formatDate, formatDay, formatKm } from '../lib/format';

const W = 820;
const H = 230;
const PAD = { top: 16, right: 64, bottom: 26, left: 40 };

/** Each dot is one tank, measured between two full fills. The dashed line is the average. */
export function ConsumptionChart({
  segments,
  average,
}: {
  segments: VehicleDetail['segments'];
  average: number;
}) {
  const first = segments[0]?.date ?? '';
  const last = segments.at(-1)?.date ?? '';
  const values = segments.map((segment) => segment.per100);
  const low = Math.floor(Math.min(...values) - 0.5);
  const high = Math.ceil(Math.max(...values) + 0.5);
  const span = Math.max(daysBetween(first, last), 1);
  const x = (date: string) =>
    PAD.left + (daysBetween(first, date) / span) * (W - PAD.left - PAD.right);
  const y = (value: number) =>
    PAD.top + (1 - (value - low) / (high - low)) * (H - PAD.top - PAD.bottom);
  const step = Math.max(1, Math.ceil((high - low) / 5));
  const ticks: number[] = [];
  for (let tick = low; tick <= high; tick += step) ticks.push(tick);
  const labels = [
    { date: first, anchor: 'start' },
    { date: segments[Math.floor(segments.length / 2)]?.date ?? first, anchor: 'middle' },
    { date: last, anchor: 'end' },
  ] as const;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full"
      role="img"
      aria-label="Fuel consumption per tank in litres per 100 kilometres"
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke="#e4e4e7" />
          <text
            x={PAD.left - 8}
            y={y(tick) + 4}
            textAnchor="end"
            className="fill-zinc-500 text-[11px]"
          >
            {tick}
          </text>
        </g>
      ))}
      <line
        x1={PAD.left}
        x2={W - PAD.right}
        y1={y(average)}
        y2={y(average)}
        stroke="#52525b"
        strokeDasharray="5 4"
      />
      <text
        x={W - PAD.right + 6}
        y={y(average) + 4}
        className="fill-zinc-700 text-[11px] font-semibold"
      >
        avg {average.toFixed(1)}
      </text>
      <polyline
        points={segments.map((segment) => `${x(segment.date)},${y(segment.per100)}`).join(' ')}
        fill="none"
        stroke="var(--color-fuel)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {segments.map((segment) => (
        <circle
          key={`${segment.date}-${segment.distance}`}
          cx={x(segment.date)}
          cy={y(segment.per100)}
          r={segment.high ? 5.5 : 3.5}
          fill={segment.high ? '#b91c1c' : 'var(--color-fuel)'}
          stroke="white"
          strokeWidth={1.5}
        >
          <title>
            {`${formatDate(segment.date)}: ${segment.per100.toFixed(1)} l/100 km over ${formatKm(segment.distance)}`}
          </title>
        </circle>
      ))}
      {labels.map(({ date, anchor }) => (
        <text
          key={anchor}
          x={x(date)}
          y={H - 8}
          textAnchor={anchor}
          className="fill-zinc-500 text-[11px]"
        >
          {formatDay(date)}
        </text>
      ))}
    </svg>
  );
}
