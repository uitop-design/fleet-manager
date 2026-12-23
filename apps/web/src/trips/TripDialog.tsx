import type { TripView } from '@fleet-manager/shared';
import { type ReactNode, useState } from 'react';
import { Button, Dialog, Input, Plate, TripTag } from '../components/ui';
import { api } from '../lib/api';
import { formatKm, formatMoment, formatPeriod } from '../lib/format';
import { useNow, useSave } from '../lib/hooks';
import { CheckOutForm, ReturnForm } from './KeyForms';
import { TripForm } from './TripForm';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 py-1.5 text-sm">
      <dt className="w-32 shrink-0 text-zinc-500">{label}</dt>
      <dd className="text-zinc-900">{children}</dd>
    </div>
  );
}

/** Everything about one trip and whatever can be done with it in its current state. */
export function TripDialog({ trip, onClose }: { trip: TripView; onClose: () => void }) {
  const now = useNow();
  const [step, setStep] = useState<'view' | 'edit' | 'out' | 'return'>('view');
  const [endsAt, setEndsAt] = useState(trip.endsAt);
  const cancel = useSave(() => api.cancelTrip(trip.id), onClose);
  const extend = useSave(() => api.updateTrip(trip.id, { endsAt }), onClose);
  const error = cancel.error ?? extend.error;

  if (step === 'edit') return <TripForm trip={trip} onClose={onClose} />;
  if (step === 'out') return <CheckOutForm trip={trip} onClose={onClose} />;
  if (step === 'return') return <ReturnForm trip={trip} onClose={onClose} />;

  return (
    <Dialog
      title={
        <span className="flex items-center gap-3">
          {trip.destination} <TripTag status={trip.status} late={trip.late} />
        </span>
      }
      onClose={onClose}
    >
      <dl>
        <Row label="Vehicle">
          <Plate vehicle={trip.vehicle} /> <span className="ml-1">{trip.vehicle.name}</span>
        </Row>
        <Row label="Driver">{trip.driver.name}</Row>
        <Row label="Purpose">{trip.purpose}</Row>
        <Row label="Booked for">{formatPeriod(trip.startsAt, trip.endsAt)}</Row>
        {trip.status === 'BOOKED' && now < trip.opensAt && (
          <Row label="Keys">from {formatMoment(trip.opensAt, now)}</Row>
        )}
        {trip.checkedOutAt && (
          <Row label="Left">
            {formatMoment(trip.checkedOutAt, now)}, {formatKm(trip.startOdometer ?? 0)}
          </Row>
        )}
        {trip.returnedAt && (
          <Row label="Returned">
            {formatMoment(trip.returnedAt, now)}, {formatKm(trip.endOdometer ?? 0)}
          </Row>
        )}
        {trip.distance !== null && <Row label="Distance">{formatKm(trip.distance)}</Row>}
        {trip.note && <Row label="Note">{trip.note}</Row>}
      </dl>

      {trip.blockers.length > 0 && (
        <ul className="mt-3 list-inside list-disc bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {trip.blockers.map((blocker) => (
            <li key={blocker}>{blocker}</li>
          ))}
        </ul>
      )}
      {error && <p className="mt-3 bg-red-50 px-3 py-2 text-sm text-red-800">{error.message}</p>}

      {trip.status === 'BOOKED' && (
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="danger"
            className="mr-auto"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate()}
          >
            Cancel booking
          </Button>
          <Button onClick={() => setStep('edit')}>Change</Button>
          <Button
            variant="primary"
            disabled={trip.blockers.length > 0 || now < trip.opensAt}
            onClick={() => setStep('out')}
          >
            Hand over keys
          </Button>
        </div>
      )}
      {trip.status === 'OUT' && (
        <div className="mt-5 flex items-end justify-end gap-2">
          <div className="mr-auto flex items-end gap-2">
            <Input
              type="datetime-local"
              aria-label="New return time"
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
            />
            <Button
              disabled={endsAt === trip.endsAt || extend.isPending}
              onClick={() => extend.mutate()}
            >
              Move return
            </Button>
          </div>
          <Button variant="primary" onClick={() => setStep('return')}>
            Record return
          </Button>
        </div>
      )}
    </Dialog>
  );
}
