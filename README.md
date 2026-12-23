# Fleet Manager

Fleet management for a company with a pool of cars, vans and trucks. Drivers book a vehicle, the
front desk hands over the keys and takes the vehicle back with an odometer reading, fuel stops
give the real consumption per tank, and services fall due by mileage or by date. Insurance,
inspections and driving licences are watched for expiry, and every euro ends up in a cost per
kilometre.

## Features

- Vehicles with number plate, type, fuel and tank size; status in the pool, in the workshop or
  retired, and live availability from the trip that is open right now
- One odometer per vehicle fed by trips, fuel stops and services; a reading that does not fit
  between the ones before and after it is refused
- Bookings without overlaps for the vehicle or the driver, checked in the API and enforced by
  Postgres exclusion constraints
- Key handover and return with mileage, late returns, moving the return time, notes for the next
  driver; the handover is blocked while the vehicle is in the workshop or a document has expired
- Week board with one lane per vehicle and a trip log with status, vehicle and driver filters
- Fuel stops with litres and cost, consumption in l/100 km from full tank to full tank, partial
  fills included, tanks far above the vehicle's average flagged
- Service plans by kilometres, months or both, with an expected date from the recent pace;
  workshop visits restart the plans they complete
- Insurance and inspection history per vehicle, driving licences per driver, and one list of
  everything overdue or due soon
- Cost report for any period: fuel, service and documents by month and by vehicle, cost per
  kilometre against the fleet average; all charts are plain SVG
- Seed data: 12 vehicles, 13 drivers, 1,719 trips, 431 fuel stops, 30 workshop visits and 36
  service plans from January to 23 December 2026, all fictional

## Screenshots

<img width="1440" alt="Dispatch with vehicles on the road, next departures and overdue items" src="docs/screenshots/dispatch.png" />

<img width="1440" alt="Week board with trips per vehicle and the trip log" src="docs/screenshots/trips.png" />

<img width="1440" alt="Vehicle page with consumption per tank, service plan and documents" src="docs/screenshots/vehicle.png" />

<img width="1440" alt="Cost report by month and vehicle" src="docs/screenshots/costs.png" />

## Stack

- npm workspaces monorepo, Biome for lint and format, TypeScript everywhere
- `apps/api`: NestJS 11, Prisma 6, PostgreSQL 17, Zod 4
- `apps/web`: React 19, Vite 7, Tailwind CSS 4, React Router 7, TanStack Query 5, lucide icons
- `packages/shared`: date and money helpers, consumption, service and expiry rules, Zod schemas and
  the API response types used by both apps

## Setup

```bash
cp .env.example .env
docker compose up -d
npm install              # also builds packages/shared and generates the Prisma client
npm run db:deploy
npm run db:seed
npm run dev              # API on http://localhost:3000, web on http://localhost:5173
```

Production build: `npm run build`, then `npm run start -w @fleet-manager/api` and serve
`apps/web/dist` behind the same origin as `/api`.

## Environment

| Variable        | Default                                                       | Description                                                  |
| --------------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| `POSTGRES_PORT` | `5432`                                                        | Host port published by docker compose                        |
| `DATABASE_URL`  | `postgresql://fleet:fleet@localhost:5432/fleet?schema=public` | Prisma connection string                                     |
| `API_PORT`      | `3000`                                                        | NestJS API port                                              |
| `WEB_PORT`      | `5173`                                                        | Vite dev server port                                         |
| `API_URL`       | `http://localhost:3000`                                       | Where the Vite dev server proxies `/api`                     |
| `FLEET_NOW`     | `2026-12-23T10:40`                                            | Freezes the clock on the seeded day; remove it for real time |

A single `.env` at the repo root is read by the API, Prisma and Vite.

## How it works

**Units.** Money is integer cents, fuel integer millilitres, distances whole kilometres. Trip times
are wall-clock strings without a time zone (`2026-12-23T10:40`), so a trip at 08:00 stays at 08:00.

**Odometer.** Every reading, whatever screen it came from, is a row in `OdometerReading`. A reading
has to be at least as high as all readings from earlier days and at most as high as those from later
days. The vehicle row is locked while a reading is stored, and the vehicle's mileage is the highest
reading. Mileage cannot be edited by hand; deleting a fuel stop or a workshop visit removes its
reading.

**Trips.**

| Status      | Can move to        | Rules                                                                      |
| ----------- | ------------------ | -------------------------------------------------------------------------- |
| `BOOKED`    | `OUT`, `CANCELLED` | no overlap, at most 30 days, licence valid until the return                |
| `OUT`       | `RETURNED`         | only the return time can change; past it the trip is _late_                |
| `RETURNED`  |                    | end mileage at or above the last reading, at most 1,500 km per started day |
| `CANCELLED` |                    | frees the slot                                                             |

Keys are handed over from 30 minutes before the start until the booked time is over. The vehicle has
to be in the pool with valid insurance and inspection, neither the vehicle nor the driver may still
be out on another trip, and the start mileage cannot be below the last known one. A late vehicle
also blocks new bookings that start right now.

**Consumption.** `litres / km × 100` between two full tanks; the litres of partial fills in between
are added to that tank. The average is weighted by distance. A tank is flagged _high_ when it is more
than 20% above the vehicle's average and there are at least three tanks to compare.

**Services.** A plan counts from its last completed visit, or from its starting point before the
first one. It is _overdue_ once the mileage or the date has passed and _due soon_ within 1,000 km or
30 days. The expected date is the earlier of the date limit and the day the mileage limit is reached
at the average pace of the last 90 days. Deleting a visit moves its plans back to the one before.

**Documents.** The insurance and the inspection with the latest end date count. They are good through
their last day and _due soon_ for 30 days before it; driving licences follow the same rule.

**Costs.** Fuel counts on the day of the stop, services on the day of the visit, documents on the day
they were issued. The distance of a period is the last reading in it minus the last one before it, or
minus the first known reading for a vehicle that joined later.

## API

All routes are prefixed with `/api`.

| Method | Path                   | Body / query                                                                      |
| ------ | ---------------------- | --------------------------------------------------------------------------------- |
| GET    | `/health`              |                                                                                   |
| GET    | `/clock`               |                                                                                   |
| GET    | `/dashboard`           |                                                                                   |
| GET    | `/alerts`              |                                                                                   |
| GET    | `/vehicles`            |                                                                                   |
| GET    | `/vehicles/:id`        |                                                                                   |
| POST   | `/vehicles`            | `{ plate, make, model, year, type, fuel, tankLitres, odometer }`                  |
| PATCH  | `/vehicles/:id`        | any of the above except `odometer`, `status`                                      |
| POST   | `/documents`           | `{ vehicleId, kind, issuedOn, validUntil, provider, cost }`                       |
| DELETE | `/documents/:id`       |                                                                                   |
| GET    | `/trips`               | `status, vehicleId, driverId, from, to, page, pageSize`                           |
| GET    | `/trips/:id`           |                                                                                   |
| POST   | `/trips`               | `{ vehicleId, driverId, purpose, destination, startsAt, endsAt }`                 |
| PATCH  | `/trips/:id`           | any of the above; only `endsAt` while the vehicle is out                          |
| POST   | `/trips/:id/check-out` | `{ odometer }`                                                                    |
| POST   | `/trips/:id/return`    | `{ odometer, note }`                                                              |
| POST   | `/trips/:id/cancel`    |                                                                                   |
| GET    | `/fuel`                | `vehicleId, from, to, page, pageSize`                                             |
| POST   | `/fuel`                | `{ vehicleId, driverId, date, odometer, millilitres, cost, full, station }`       |
| DELETE | `/fuel/:id`            |                                                                                   |
| GET    | `/plans`               | most urgent first                                                                 |
| POST   | `/plans`               | `{ vehicleId, name, intervalKm, intervalMonths, lastDate, lastOdometer }`         |
| DELETE | `/plans/:id`           |                                                                                   |
| GET    | `/services`            | latest 50 visits                                                                  |
| POST   | `/services`            | `{ vehicleId, date, odometer, workshop, description, cost, planIds, backInPool }` |
| DELETE | `/services/:id`        |                                                                                   |
| GET    | `/drivers`             |                                                                                   |
| POST   | `/drivers`             | `{ name, department, email, phone, licenceNumber, licenceUntil }`                 |
| PATCH  | `/drivers/:id`         | any of the above, `active`                                                        |
| GET    | `/reports/costs`       | `from, to`                                                                        |

Errors are `{ error, message }`: `400` for input that cannot be right (`validation_failed` with
`issues[]`, `odometer_backwards`, `odometer_ahead`, `odometer_jump`, `over_capacity`), `404
not_found`, and `409` for conflicts with the current state (`vehicle_overlap`, `driver_overlap`,
`still_out`, `too_early`, `check_out_blocked`, `licence_expired`, `vehicle_out`).

## Project structure

```
apps/
  api/
    prisma/            schema, migration with exclusion constraints, seed
    src/
      trips/ odometer/                 bookings, handover, mileage
      fuel/ maintenance/ documents/    fuel stops, services, insurance and inspection
      vehicles/ drivers/
      dashboard/ reports/              alerts, cost report
      clock/ common/ health/ prisma/
  web/
    src/
      pages/           one per screen
      trips/ vehicles/ fuel/ maintenance/ drivers/   forms and tables
      charts/ components/ lib/
packages/
  shared/              dates, money, consumption, service and expiry rules, schemas, API types
docs/
  screenshots/
```
