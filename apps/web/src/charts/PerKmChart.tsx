import type { VehicleCosts } from '@fleet-manager/shared';
import { formatPerKm } from '../lib/format';

const ROW = 26;
const W = 460;
const LEFT = 84;
const RIGHT = 60;

/** What one kilometre costs with each vehicle, against the fleet average. */
export function PerKmChart({ vehicles, average }: { vehicles: VehicleCosts[]; average: number }) {
  const rows = vehicles
    .flatMap((row) => (row.perKm === null ? [] : [{ ...row, perKm: row.perKm }]))
    .sort((a, b) => b.perKm - a.perKm);
  const max = Math.max(...rows.map((row) => row.perKm), average);
  const x = (value: number) => (value / max) * (W - LEFT - RIGHT);
  const height = rows.length * ROW + 22;

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      className="block h-auto w-full"
      role="img"
      aria-label="Cost per kilometre by vehicle"
    >
      {rows.map((row, index) => (
        <g key={row.vehicle.id} transform={`translate(0 ${index * ROW + 18})`}>
          <title>{`${row.vehicle.name}: ${formatPerKm(row.perKm)} per km`}</title>
          <text x={0} y={15} className="fill-zinc-700 font-display text-[12px] font-semibold">
            {row.vehicle.plate}
          </text>
          <rect x={LEFT} y={4} width={x(row.perKm)} height={15} fill="#3f3f46" />
          <text x={W} y={16} textAnchor="end" className="tabular fill-zinc-700 text-[12px]">
            {formatPerKm(row.perKm)}
          </text>
        </g>
      ))}
      <line
        x1={LEFT + x(average)}
        x2={LEFT + x(average)}
        y1={14}
        y2={height}
        stroke="var(--color-signal)"
        strokeWidth={2}
      />
      <text x={LEFT + x(average)} y={10} textAnchor="middle" className="fill-zinc-600 text-[11px]">
        {`fleet ${formatPerKm(average)}`}
      </text>
    </svg>
  );
}
