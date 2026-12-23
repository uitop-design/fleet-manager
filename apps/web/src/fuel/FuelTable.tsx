import { type FuelView, formatMoney } from '@fleet-manager/shared';
import { Trash2 } from 'lucide-react';
import { Button, Plate, Tag, td, th } from '../components/ui';
import { cn } from '../lib/cn';
import { formatDate, formatKm, formatLitres } from '../lib/format';

function Consumption({ entry }: { entry: FuelView }) {
  if (!entry.consumption) {
    return <span className="text-xs text-zinc-400">{entry.full ? 'first tank' : 'part fill'}</span>;
  }
  const { per100, high, distance } = entry.consumption;
  return (
    <span title={`Measured over ${formatKm(distance)}`} className="inline-flex items-center gap-2">
      {high && <Tag tone="red">High</Tag>}
      <span className={cn('font-semibold', high && 'text-red-700')}>{per100.toFixed(1)}</span>
    </span>
  );
}

export function FuelTable({
  entries,
  onDelete,
}: {
  entries: FuelView[];
  /** Leaving it out gives the short version for the vehicle page. */
  onDelete?: (entry: FuelView) => void;
}) {
  return (
    <table className="w-full text-sm">
      <thead className="border-b border-zinc-200">
        <tr>
          <th className={th}>Date</th>
          {onDelete && <th className={th}>Vehicle</th>}
          {onDelete && <th className={th}>Station</th>}
          {onDelete && <th className={th}>Driver</th>}
          <th className={cn(th, 'text-right')}>Odometer</th>
          <th className={cn(th, 'text-right')}>Fuel</th>
          <th className={cn(th, 'text-right')}>Total</th>
          <th className={cn(th, 'text-right')}>l/100 km</th>
          {onDelete && <th className={th} />}
        </tr>
      </thead>
      <tbody className="tabular divide-y divide-zinc-100">
        {entries.map((entry) => (
          <tr key={entry.id}>
            <td className={cn(td, 'whitespace-nowrap')}>{formatDate(entry.date)}</td>
            {onDelete && (
              <td className={td}>
                <Plate vehicle={entry.vehicle} />
              </td>
            )}
            {onDelete && <td className={td}>{entry.station}</td>}
            {onDelete && <td className={td}>{entry.driver?.name ?? '–'}</td>}
            <td className={cn(td, 'text-right whitespace-nowrap')}>{formatKm(entry.odometer)}</td>
            <td className={cn(td, 'text-right whitespace-nowrap')}>
              {formatLitres(entry.millilitres)}
            </td>
            <td className={cn(td, 'text-right')}>{formatMoney(entry.cost)}</td>
            <td className={cn(td, 'text-right whitespace-nowrap')}>
              <Consumption entry={entry} />
            </td>
            {onDelete && (
              <td className={cn(td, 'text-right')}>
                <Button
                  variant="danger"
                  small
                  aria-label="Delete fuel stop"
                  onClick={() => onDelete(entry)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
