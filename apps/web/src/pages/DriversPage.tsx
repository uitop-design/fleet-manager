import type { DriverView } from '@fleet-manager/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  Button,
  ErrorState,
  LEVEL_TEXT,
  Loading,
  PageTitle,
  Panel,
  Plate,
  Tag,
  td,
  th,
} from '../components/ui';
import { DriverForm } from '../drivers/DriverForm';
import { cn } from '../lib/cn';
import { formatDate, formatKm } from '../lib/format';
import { useDrivers } from '../lib/hooks';

export function DriversPage() {
  const { data, error } = useDrivers();
  const [open, setOpen] = useState<DriverView | 'new' | null>(null);
  if (error) return <ErrorState error={error} />;
  if (!data) return <Loading />;
  const active = data.filter((driver) => driver.active).length;

  return (
    <>
      <PageTitle title="Drivers" detail={`${active} people can book a vehicle`}>
        <Button variant="primary" onClick={() => setOpen('new')}>
          <Plus className="h-4 w-4" /> Add a driver
        </Button>
      </PageTitle>
      <Panel>
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200">
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Contact</th>
              <th className={th}>Licence</th>
              <th className={th}>Valid until</th>
              <th className={cn(th, 'text-right')}>Trips</th>
              <th className={cn(th, 'text-right')}>Distance</th>
              <th className={th}>Now driving</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody className="tabular divide-y divide-zinc-100">
            {data.map((driver) => (
              <tr key={driver.id} className={cn(!driver.active && 'text-zinc-400')}>
                <td className={td}>
                  <span className={cn('font-medium', driver.active && 'text-zinc-900')}>
                    {driver.name}
                  </span>
                  <span className="block text-xs text-zinc-500">{driver.department}</span>
                </td>
                <td className={td}>
                  {driver.email}
                  <span className="block text-xs text-zinc-500">{driver.phone}</span>
                </td>
                <td className={td}>{driver.licenceNumber}</td>
                <td className={cn(td, driver.active && LEVEL_TEXT[driver.licenceLevel])}>
                  {formatDate(driver.licenceUntil)}
                </td>
                <td className={cn(td, 'text-right')}>
                  <Link to={`/trips?driver=${driver.id}`} className="hover:underline">
                    {driver.tripCount}
                  </Link>
                </td>
                <td className={cn(td, 'text-right')}>{formatKm(driver.distance)}</td>
                <td className={td}>
                  {driver.currentVehicle ? (
                    <Plate vehicle={driver.currentVehicle} />
                  ) : driver.active ? (
                    '–'
                  ) : (
                    <Tag>Inactive</Tag>
                  )}
                </td>
                <td className={cn(td, 'text-right')}>
                  <Button small onClick={() => setOpen(driver)}>
                    Edit
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      {open && (
        <DriverForm driver={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
