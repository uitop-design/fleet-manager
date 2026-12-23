import { addDays, addMonths, formatMoney, monthsInRange } from '@fleet-manager/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  Empty,
  ErrorState,
  Figure,
  Loading,
  Pager,
  PageTitle,
  Panel,
  Select,
} from '../components/ui';
import { FuelForm } from '../fuel/FuelForm';
import { FuelTable } from '../fuel/FuelTable';
import { api } from '../lib/api';
import { formatDate, formatLitres, formatMonthLong } from '../lib/format';
import { useFuel, useSave, useToday, useVehicles } from '../lib/hooks';

export function FuelPage() {
  const today = useToday();
  const vehicles = useVehicles();
  const [vehicleId, setVehicleId] = useState('');
  const [month, setMonth] = useState('');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const range = month
    ? { from: `${month}-01`, to: addDays(addMonths(`${month}-01`, 1), -1) }
    : undefined;
  const { data, error } = useFuel({ vehicleId: vehicleId || undefined, ...range, page });
  const remove = useSave(api.deleteFuel);
  const months = monthsInRange(addMonths(today, -11), today).reverse();

  return (
    <>
      <PageTitle title="Fuel" detail="Consumption is measured from one full tank to the next">
        <Select
          aria-label="Vehicle"
          className="w-56"
          value={vehicleId}
          onChange={(event) => {
            setVehicleId(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All vehicles</option>
          {vehicles.data?.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicle.plate} · {vehicle.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Month"
          className="w-44"
          value={month}
          onChange={(event) => {
            setMonth(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All months</option>
          {months.map((value) => (
            <option key={value} value={value}>
              {formatMonthLong(value)}
            </option>
          ))}
        </Select>
        <Button variant="primary" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Log a fuel stop
        </Button>
      </PageTitle>
      {error || remove.error ? <ErrorState error={(error ?? remove.error) as Error} /> : null}
      {!data && !error && <Loading />}
      {data && (
        <>
          <Panel className="mb-5 grid grid-cols-4">
            <Figure label="Fuel stops" value={data.total} />
            <Figure label="Fuel" value={formatLitres(data.totals.millilitres)} />
            <Figure label="Spent" value={formatMoney(data.totals.cost)} />
            <Figure
              label="Average price"
              value={
                data.totals.millilitres > 0
                  ? formatMoney(Math.round((data.totals.cost * 1000) / data.totals.millilitres))
                  : '–'
              }
              hint="per litre"
            />
          </Panel>
          <Panel>
            {data.items.length === 0 ? (
              <Empty>No fuel stops here.</Empty>
            ) : (
              <>
                <FuelTable
                  entries={data.items}
                  onDelete={(entry) =>
                    window.confirm(
                      `Delete the fuel stop of ${entry.vehicle.plate} on ${formatDate(entry.date)}?`,
                    ) && remove.mutate(entry.id)
                  }
                />
                <Pager {...data} onChange={setPage} />
              </>
            )}
          </Panel>
        </>
      )}
      {adding && <FuelForm vehicleId={vehicleId} onClose={() => setAdding(false)} />}
    </>
  );
}
