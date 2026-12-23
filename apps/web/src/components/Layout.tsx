import { useQuery } from '@tanstack/react-query';
import { Milestone } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { formatWeekday, timeOf } from '../lib/format';
import { NowContext } from '../lib/hooks';
import { ErrorState, Loading } from './ui';

const NAV = [
  { to: '/', label: 'Dispatch' },
  { to: '/trips', label: 'Trips' },
  { to: '/vehicles', label: 'Vehicles' },
  { to: '/fuel', label: 'Fuel' },
  { to: '/maintenance', label: 'Maintenance' },
  { to: '/drivers', label: 'Drivers' },
  { to: '/reports', label: 'Costs' },
];

export function Layout() {
  const clock = useQuery({ queryKey: ['clock'], queryFn: api.clock, refetchInterval: 60_000 });
  const now = clock.data?.now;
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-asphalt text-zinc-300">
        <div className="mx-auto flex h-14 max-w-[1360px] items-stretch gap-10 px-6">
          <div className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-wide text-white uppercase">
            <Milestone className="h-5 w-5 text-signal" />
            Larkfield Fleet
          </div>
          <nav className="flex flex-1 items-stretch gap-1">
            {NAV.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center px-3 text-sm font-medium transition-colors',
                    isActive ? 'bg-zinc-700/60 text-signal' : 'hover:text-white',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          {now && (
            <div className="tabular flex items-center gap-2 text-sm">
              <span className="text-zinc-400">{formatWeekday(now)}</span>
              <span className="font-display text-base font-semibold text-white">{timeOf(now)}</span>
            </div>
          )}
        </div>
        <div className="lane" />
      </header>
      <main className="mx-auto max-w-[1360px] px-6 pt-7 pb-12">
        {clock.error ? (
          <ErrorState error={clock.error} />
        ) : now ? (
          <NowContext value={now}>
            <Outlet />
          </NowContext>
        ) : (
          <Loading />
        )}
      </main>
    </div>
  );
}
