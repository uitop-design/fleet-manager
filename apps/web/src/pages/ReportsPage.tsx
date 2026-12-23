import { addDays, addMonths, formatMoney, formatMoneyShort } from '@fleet-manager/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { CostChart, CostLegend } from '../charts/CostChart';
import { PerKmChart } from '../charts/PerKmChart';
import {
  Button,
  Empty,
  ErrorState,
  Figure,
  Input,
  Loading,
  PageTitle,
  Panel,
  Plate,
  td,
  th,
} from '../components/ui';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { formatDate, formatKm, formatPer100, formatPerKm } from '../lib/format';
import { useToday } from '../lib/hooks';

const share = (part: number, total: number) =>
  total > 0 ? `${Math.round((part / total) * 100)}% of all costs` : undefined;

export function ReportsPage() {
  const today = useToday();
  const presets = [
    { label: 'This year', from: `${today.slice(0, 4)}-01-01` },
    { label: '6 months', from: addDays(addMonths(today, -6), 1) },
    { label: '3 months', from: addDays(addMonths(today, -3), 1) },
  ];
  const [range, setRange] = useState({ from: presets[0]?.from ?? today, to: today });
  const { data, error } = useQuery({
    queryKey: ['costs', range],
    queryFn: () => api.costs(range.from, range.to),
    enabled: range.from !== '' && range.to !== '',
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageTitle
        title="Costs"
        detail={data && `${formatDate(data.from)} – ${formatDate(data.to)}, by payment date`}
      >
        {presets.map(({ label, from }) => (
          <Button
            key={label}
            className={cn(
              range.from === from && range.to === today && 'border-zinc-900 text-zinc-900',
            )}
            onClick={() => setRange({ from, to: today })}
          >
            {label}
          </Button>
        ))}
        <Input
          type="date"
          aria-label="From"
          className="w-36"
          value={range.from}
          max={range.to}
          onChange={(event) => setRange({ ...range, from: event.target.value })}
        />
        <Input
          type="date"
          aria-label="To"
          className="w-36"
          value={range.to}
          min={range.from}
          onChange={(event) => setRange({ ...range, to: event.target.value })}
        />
      </PageTitle>
      {error && <ErrorState error={error} />}
      {!data && !error && <Loading />}
      {data && (
        <>
          <Panel className="mb-5 grid grid-cols-5">
            <Figure
              label="Total"
              value={formatMoneyShort(data.totals.total)}
              hint={formatKm(data.totals.distance)}
            />
            <Figure
              label="Cost per kilometre"
              value={formatPerKm(data.totals.perKm)}
              hint={`${formatPer100(data.totals.consumption)} l/100 km`}
            />
            <Figure
              label="Fuel"
              value={formatMoneyShort(data.totals.fuel)}
              hint={share(data.totals.fuel, data.totals.total)}
            />
            <Figure
              label="Service"
              value={formatMoneyShort(data.totals.service)}
              hint={share(data.totals.service, data.totals.total)}
            />
            <Figure
              label="Insurance and inspection"
              value={formatMoneyShort(data.totals.documents)}
              hint={share(data.totals.documents, data.totals.total)}
            />
          </Panel>
          {data.vehicles.length === 0 ? (
            <Panel>
              <Empty>No costs or kilometres in this period.</Empty>
            </Panel>
          ) : (
            <>
              <div className="mb-5 grid grid-cols-3 items-stretch gap-5">
                <Panel title="Costs by month" aside={<CostLegend />} className="col-span-2">
                  <div className="p-4">
                    <CostChart months={data.months} height={320} />
                  </div>
                </Panel>
                <Panel title="Cost per kilometre">
                  <div className="p-4">
                    <PerKmChart vehicles={data.vehicles} average={data.totals.perKm ?? 0} />
                  </div>
                </Panel>
              </div>
              <Panel title="By vehicle">
                <table className="w-full text-sm">
                  <thead className="border-b border-zinc-200">
                    <tr>
                      <th className={th}>Vehicle</th>
                      <th className={cn(th, 'text-right')}>Distance</th>
                      <th className={cn(th, 'text-right')}>l/100 km</th>
                      <th className={cn(th, 'text-right')}>Fuel</th>
                      <th className={cn(th, 'text-right')}>Service</th>
                      <th className={cn(th, 'text-right')}>Documents</th>
                      <th className={cn(th, 'text-right')}>Total</th>
                      <th className={cn(th, 'text-right')}>Per km</th>
                    </tr>
                  </thead>
                  <tbody className="tabular divide-y divide-zinc-100">
                    {data.vehicles.map((row) => (
                      <tr key={row.vehicle.id}>
                        <td className={td}>
                          <span className="flex items-center gap-3">
                            <Plate vehicle={row.vehicle} /> {row.vehicle.name}
                          </span>
                        </td>
                        <td className={cn(td, 'text-right')}>{formatKm(row.distance)}</td>
                        <td className={cn(td, 'text-right')}>{formatPer100(row.consumption)}</td>
                        <td className={cn(td, 'text-right')}>{formatMoney(row.fuel)}</td>
                        <td className={cn(td, 'text-right')}>{formatMoney(row.service)}</td>
                        <td className={cn(td, 'text-right')}>{formatMoney(row.documents)}</td>
                        <td className={cn(td, 'text-right font-semibold text-zinc-900')}>
                          {formatMoney(row.total)}
                        </td>
                        <td className={cn(td, 'text-right font-semibold')}>
                          {formatPerKm(row.perKm)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            </>
          )}
        </>
      )}
    </>
  );
}
