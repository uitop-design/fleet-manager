import type { Availability, DueLevel, TripStatus } from '@fleet-manager/shared';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type {
  ButtonHTMLAttributes,
  FormEvent,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import { Link } from 'react-router';
import { cn } from '../lib/cn';

const VARIANTS = {
  primary:
    'bg-signal text-zinc-900 hover:bg-yellow-300 disabled:bg-zinc-200 disabled:text-zinc-400',
  secondary:
    'border border-zinc-300 bg-white text-zinc-700 hover:border-zinc-500 disabled:text-zinc-400 disabled:hover:border-zinc-300',
  quiet: 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900',
  danger: 'text-red-700 hover:bg-red-50',
};

export function Button({
  variant = 'secondary',
  small,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANTS;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed',
        small ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-sm',
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

export function PageTitle({
  title,
  detail,
  children,
}: {
  title: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold text-zinc-900">{title}</h1>
        {detail && <p className="mt-1 text-sm text-zinc-500">{detail}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}

export function Panel({
  title,
  aside,
  className,
  children,
}: {
  title?: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('rounded-sm border border-zinc-300 bg-white', className)}>
      {title && (
        <div className="flex min-h-11 items-center justify-between gap-4 border-b border-zinc-200 px-4 py-2">
          <h2 className="font-display text-sm font-semibold tracking-wider text-zinc-900 uppercase">
            {title}
          </h2>
          {aside && <div className="text-xs text-zinc-500">{aside}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

const TONES = {
  neutral: 'bg-zinc-100 text-zinc-600',
  green: 'bg-emerald-100 text-emerald-800',
  blue: 'bg-blue-100 text-blue-800',
  amber: 'bg-amber-100 text-amber-900',
  red: 'bg-red-100 text-red-800',
};
export type Tone = keyof typeof TONES;

export function Tag({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

const AVAILABILITY: Record<Availability, [string, Tone]> = {
  AVAILABLE: ['Ready', 'green'],
  OUT: ['On the road', 'blue'],
  IN_SERVICE: ['In the workshop', 'amber'],
  RETIRED: ['Retired', 'neutral'],
};
export function AvailabilityTag({ value }: { value: Availability }) {
  const [label, tone] = AVAILABILITY[value];
  return <Tag tone={tone}>{label}</Tag>;
}

const TRIP: Record<TripStatus, [string, Tone]> = {
  BOOKED: ['Booked', 'amber'],
  OUT: ['On the road', 'blue'],
  RETURNED: ['Returned', 'green'],
  CANCELLED: ['Cancelled', 'neutral'],
};
export function TripTag({ status, late }: { status: TripStatus; late: boolean }) {
  if (late) return <Tag tone="red">Late</Tag>;
  const [label, tone] = TRIP[status];
  return <Tag tone={tone}>{label}</Tag>;
}

const LEVEL: Record<DueLevel, [string, Tone]> = {
  OVERDUE: ['Overdue', 'red'],
  SOON: ['Due soon', 'amber'],
  OK: ['OK', 'green'],
};
export function LevelTag({ level }: { level: DueLevel }) {
  const [label, tone] = LEVEL[level];
  return <Tag tone={tone}>{label}</Tag>;
}

export const LEVEL_TEXT: Record<DueLevel, string> = {
  OVERDUE: 'font-semibold text-red-700',
  SOON: 'font-semibold text-amber-700',
  OK: 'text-zinc-600',
};

/** The number plate is how everyone in the yard names a vehicle. */
export function Plate({
  vehicle,
  large,
}: {
  vehicle: { id: string; plate: string };
  large?: boolean;
}) {
  return (
    <Link
      to={`/vehicles/${vehicle.id}`}
      className={cn(
        'inline-flex shrink-0 items-stretch overflow-hidden align-middle rounded-[3px] border border-zinc-800 bg-white font-display font-semibold whitespace-nowrap text-zinc-900 hover:bg-yellow-50',
        large ? 'text-3xl' : 'text-sm',
      )}
    >
      <span className={cn('bg-blue-800', large ? 'w-4' : 'w-1.5')} />
      <span className={large ? 'px-3 py-1' : 'px-1.5 py-0.5'}>{vehicle.plate}</span>
    </Link>
  );
}

export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is passed in as children
    <label className={cn('block', className)}>
      <span className="mb-1 block text-xs font-semibold text-zinc-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

const control =
  'block rounded-sm border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none disabled:bg-zinc-100';

/** Full width and normal height unless the caller asks for something else. */
const controlClass = (className = '') =>
  cn(control, !/\bw-/.test(className) && 'w-full', !/\bpy-/.test(className) && 'py-2', className);

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={controlClass(className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={controlClass(className)} {...props} />;
}

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-zinc-900/50 p-4 pt-20">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl rounded-sm border-t-4 border-signal bg-white shadow-xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-zinc-200 px-5 py-3">
          <h2 className="font-display text-lg font-semibold text-zinc-900">{title}</h2>
          <Button variant="quiet" small onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

/** A dialog that is a form: two-column fields, the server's error and the buttons. */
export function FormDialog({
  title,
  submit,
  busy,
  disabled,
  error,
  onSubmit,
  onClose,
  children,
}: {
  title: ReactNode;
  submit: string;
  busy: boolean;
  disabled?: boolean;
  error: Error | null;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const send = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={send}>
        <div className="grid grid-cols-2 gap-4">{children}</div>
        {error && (
          <p role="alert" className="mt-4 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error.message}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={onClose}>Close</Button>
          <Button type="submit" variant="primary" disabled={busy || disabled}>
            {submit}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function Pager({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="tabular flex items-center justify-between border-t border-zinc-200 px-4 py-2 text-xs text-zinc-500">
      <span>{total} entries</span>
      <span className="flex items-center gap-2">
        <Button
          small
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        {page} / {pages}
        <Button
          small
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </span>
    </div>
  );
}

export function Figure({
  label,
  value,
  hint,
  alert,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  alert?: boolean;
}) {
  return (
    <div className="border-l border-zinc-200 px-5 py-4 first:border-l-0">
      <div className="text-xs font-semibold text-zinc-500">{label}</div>
      <div
        className={cn(
          'tabular mt-1 font-display text-3xl font-semibold',
          alert ? 'text-red-700' : 'text-zinc-900',
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-zinc-500">{hint}</div>}
    </div>
  );
}

export const th = 'px-4 py-2 text-left text-xs font-semibold text-zinc-500 whitespace-nowrap';
export const td = 'px-4 py-2.5 align-middle';

export const Loading = () => (
  <div className="py-16 text-center text-sm text-zinc-500">Loading…</div>
);

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="px-4 py-8 text-center text-sm text-zinc-500">{children}</div>
);

export const ErrorState = ({ error }: { error: Error }) => (
  <div role="alert" className="bg-red-50 px-4 py-3 text-sm text-red-800">
    {error.message}
  </div>
);
