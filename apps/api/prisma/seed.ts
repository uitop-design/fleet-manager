import { randomUUID } from 'node:crypto';
import { addDays, addMonths, isoToDate, planDue } from '@fleet-manager/shared';
import { type FuelType, type Prisma, PrismaClient, type VehicleType } from '@prisma/client';

const prisma = new PrismaClient();

/** The demo fleet's log ends on this day; later dates are bookings only. */
const TODAY = '2026-12-23';
const FIRST_DAY = '2026-01-05';

// Deterministic PRNG so every seed run produces the same year.
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(20261223);
const between = (min: number, max: number) => min + random() * (max - min);
const whole = (min: number, max: number) => Math.round(between(min, max));
const chance = (probability: number) => random() < probability;

function pick<T>(items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error('pick() on an empty list');
  return item;
}

interface PlanSeed {
  name: string;
  km: number | null;
  months: number | null;
  /** Last done before the log starts. */
  lastDate: string;
  /** Kilometres driven since then when the log starts. */
  since: number;
  cost: [number, number];
  /** The workshop visit slips from this day on, so the plan ends up due or overdue. */
  neglectedFrom?: string;
}

interface VehicleSeed {
  key: string;
  plate: string;
  make: string;
  model: string;
  year: number;
  type: VehicleType;
  fuel: FuelType;
  tank: number;
  odometer: number;
  /** Litres per 100 km. */
  usage: number;
  /** Kilometres of a typical day trip. */
  daily: [number, number];
  /** Share of weekdays with a trip. */
  busy: number;
  insurance: { provider: string; cost: number; renews: string };
  inspection: { last: string; validMonths: number; cost: number };
  plans: PlanSeed[];
  lastDay?: string;
}

const oil = (lastDate: string, since: number, km = 15000, neglectedFrom?: string): PlanSeed => ({
  name: 'Oil and filters',
  km,
  months: 12,
  lastDate,
  since,
  cost: [16500, 28900],
  neglectedFrom,
});
const brakes = (lastDate: string, since: number, neglectedFrom?: string): PlanSeed => ({
  name: 'Brake check',
  km: 30000,
  months: 24,
  lastDate,
  since,
  cost: [9500, 42000],
  neglectedFrom,
});
const tyres = (lastDate: string, neglectedFrom?: string): PlanSeed => ({
  name: 'Winter tyres',
  km: null,
  months: 12,
  lastDate,
  since: 0,
  cost: [7200, 9800],
  neglectedFrom,
});
const belt = (lastDate: string, since: number): PlanSeed => ({
  name: 'Timing belt',
  km: 120000,
  months: 72,
  lastDate,
  since,
  cost: [64000, 88000],
});

const VEHICLES: VehicleSeed[] = [
  {
    key: 'linea1',
    plate: 'LK 204 AE',
    make: 'Albero',
    model: 'Linea 1.5',
    year: 2023,
    type: 'CAR',
    fuel: 'PETROL',
    tank: 50,
    odometer: 41280,
    usage: 6.3,
    daily: [60, 170],
    busy: 0.55,
    insurance: { provider: 'Harbourline Mutual', cost: 61200, renews: '2026-04-14' },
    inspection: { last: '2025-05-20', validMonths: 24, cost: 5400 },
    plans: [oil('2025-08-12', 6100), brakes('2025-02-10', 12800), tyres('2025-11-06')],
  },
  {
    key: 'linea2',
    plate: 'LK 219 AE',
    make: 'Albero',
    model: 'Linea 1.5',
    year: 2023,
    type: 'CAR',
    fuel: 'PETROL',
    tank: 50,
    odometer: 38740,
    usage: 6.5,
    daily: [50, 160],
    busy: 0.5,
    insurance: { provider: 'Harbourline Mutual', cost: 61200, renews: '2026-04-14' },
    inspection: { last: '2025-01-11', validMonths: 24, cost: 5400 },
    plans: [oil('2026-01-02', 200), brakes('2025-03-18', 9900), tyres('2025-11-12')],
  },
  {
    key: 'aster',
    plate: 'LK 331 BC',
    make: 'Kestria',
    model: 'Aster Hybrid',
    year: 2024,
    type: 'CAR',
    fuel: 'HYBRID',
    tank: 43,
    odometer: 22150,
    usage: 4.7,
    daily: [70, 210],
    busy: 0.6,
    insurance: { provider: 'Harbourline Mutual', cost: 68900, renews: '2026-09-02' },
    inspection: { last: '2026-02-17', validMonths: 24, cost: 5400 },
    plans: [oil('2025-09-23', 5200), brakes('2024-12-02', 21000), tyres('2025-10-29')],
  },
  {
    key: 'corvin',
    plate: 'LK 077 AB',
    make: 'Halvorsen',
    model: 'Corvin Estate',
    year: 2021,
    type: 'CAR',
    fuel: 'DIESEL',
    tank: 60,
    odometer: 97420,
    usage: 5.8,
    daily: [110, 290],
    busy: 0.55,
    insurance: { provider: 'Tidewell Insurance', cost: 72400, renews: '2026-01-08' },
    inspection: { last: '2026-03-10', validMonths: 12, cost: 6100 },
    plans: [
      oil('2025-10-02', 7400),
      brakes('2025-06-16', 15200),
      belt('2021-03-01', 97420),
      tyres('2025-11-03'),
    ],
  },
  {
    key: 'cargoS1',
    plate: 'LK 412 VN',
    make: 'Norvik',
    model: 'Cargo S',
    year: 2022,
    type: 'VAN',
    fuel: 'DIESEL',
    tank: 70,
    odometer: 68310,
    usage: 8.4,
    daily: [80, 190],
    busy: 0.7,
    insurance: { provider: 'Tidewell Insurance', cost: 88300, renews: '2026-06-21' },
    inspection: { last: '2026-06-09', validMonths: 12, cost: 7200 },
    plans: [
      oil('2025-07-21', 9000, 20000),
      brakes('2025-04-08', 17000, '2026-08-01'),
      tyres('2025-11-10'),
    ],
  },
  {
    key: 'cargoS2',
    plate: 'LK 418 VN',
    make: 'Norvik',
    model: 'Cargo S',
    year: 2022,
    type: 'VAN',
    fuel: 'DIESEL',
    tank: 70,
    odometer: 71960,
    usage: 8.6,
    daily: [80, 200],
    busy: 0.65,
    insurance: { provider: 'Tidewell Insurance', cost: 88300, renews: '2026-06-21' },
    inspection: { last: '2026-06-11', validMonths: 12, cost: 7200 },
    plans: [
      oil('2025-10-15', 4300, 20000),
      brakes('2025-08-19', 8000),
      tyres('2025-12-04', '2026-10-01'),
    ],
  },
  {
    key: 'cargoL',
    plate: 'LK 530 VN',
    make: 'Norvik',
    model: 'Cargo L',
    year: 2020,
    type: 'VAN',
    fuel: 'DIESEL',
    tank: 80,
    odometer: 134800,
    usage: 9.9,
    daily: [90, 220],
    busy: 0.65,
    insurance: { provider: 'Tidewell Insurance', cost: 94100, renews: '2026-01-05' },
    inspection: { last: '2025-12-18', validMonths: 12, cost: 7200 },
    plans: [oil('2025-06-30', 11800, 20000), brakes('2025-09-01', 9000), tyres('2025-11-14')],
    lastDay: '2026-12-17',
  },
  {
    key: 'porter1',
    plate: 'LK 602 VN',
    make: 'Tessaro',
    model: 'Porter 28',
    year: 2024,
    type: 'VAN',
    fuel: 'DIESEL',
    tank: 75,
    odometer: 29400,
    usage: 9.1,
    daily: [100, 230],
    busy: 0.7,
    insurance: { provider: 'Harbourline Mutual', cost: 91700, renews: '2026-08-28' },
    inspection: { last: '2026-09-15', validMonths: 24, cost: 7200 },
    plans: [
      oil('2025-11-25', 2400, 20000, '2026-10-20'),
      brakes('2024-09-02', 23000),
      tyres('2025-11-18'),
    ],
  },
  {
    key: 'porter2',
    plate: 'LK 615 VN',
    make: 'Tessaro',
    model: 'Porter 28',
    year: 2024,
    type: 'VAN',
    fuel: 'DIESEL',
    tank: 75,
    odometer: 26750,
    usage: 9.0,
    daily: [90, 210],
    busy: 0.65,
    insurance: { provider: 'Harbourline Mutual', cost: 91700, renews: '2026-08-28' },
    inspection: { last: '2026-09-17', validMonths: 24, cost: 7200 },
    plans: [oil('2025-09-09', 6900, 20000), brakes('2024-10-14', 19500), tyres('2025-11-20')],
  },
  {
    key: 'hauler1',
    plate: 'LK 801 TR',
    make: 'Brandal',
    model: 'Hauler 75',
    year: 2021,
    type: 'TRUCK',
    fuel: 'DIESEL',
    tank: 180,
    odometer: 158200,
    usage: 17.8,
    daily: [150, 340],
    busy: 0.6,
    insurance: { provider: 'Tidewell Insurance', cost: 186500, renews: '2026-03-12' },
    inspection: { last: '2026-07-06', validMonths: 6, cost: 14800 },
    plans: [
      { ...oil('2025-10-28', 7800, 30000), cost: [38000, 52000] },
      { ...brakes('2025-09-22', 10500), cost: [31000, 78000] },
      { ...tyres('2025-11-24'), cost: [14500, 18900] },
    ],
  },
  {
    key: 'hauler2',
    plate: 'LK 806 TR',
    make: 'Brandal',
    model: 'Hauler 75',
    year: 2022,
    type: 'TRUCK',
    fuel: 'DIESEL',
    tank: 180,
    odometer: 121600,
    usage: 18.4,
    daily: [140, 320],
    busy: 0.55,
    insurance: { provider: 'Tidewell Insurance', cost: 186500, renews: '2026-03-12' },
    inspection: { last: '2026-08-04', validMonths: 6, cost: 14800 },
    plans: [
      { ...oil('2025-12-09', 2100, 30000), cost: [38000, 52000] },
      { ...brakes('2025-05-13', 16700), cost: [31000, 78000] },
      { ...tyres('2025-11-27'), cost: [14500, 18900] },
    ],
  },
  {
    key: 'cargoOld',
    plate: 'LK 118 VN',
    make: 'Norvik',
    model: 'Cargo S',
    year: 2015,
    type: 'VAN',
    fuel: 'DIESEL',
    tank: 70,
    odometer: 246900,
    usage: 10.4,
    daily: [50, 130],
    busy: 0.45,
    insurance: { provider: 'Tidewell Insurance', cost: 79800, renews: '2025-09-30' },
    inspection: { last: '2025-09-24', validMonths: 12, cost: 7200 },
    plans: [oil('2025-09-24', 4600, 20000), brakes('2025-04-29', 11000)],
    lastDay: '2026-08-28',
  },
];

const DRIVERS = [
  { key: 'odile', name: 'Odile Farrant', department: 'Sales', licence: '2031-05-14' },
  { key: 'bram', name: 'Bram Okonjo-Leigh', department: 'Deliveries', licence: '2029-02-27' },
  { key: 'sanna', name: 'Sanna Velkamp', department: 'Deliveries', licence: '2030-11-08' },
  { key: 'tomasz', name: 'Tomasz Wrenfield', department: 'Deliveries', licence: '2027-01-12' },
  { key: 'ilse', name: 'Ilse Corbray', department: 'Installations', licence: '2032-07-30' },
  { key: 'rafe', name: 'Rafe Lindqvale', department: 'Installations', licence: '2028-09-19' },
  { key: 'mina', name: 'Mina Astbury', department: 'Installations', licence: '2030-03-03' },
  { key: 'dorian', name: 'Dorian Pell', department: 'Haulage', licence: '2028-04-22' },
  { key: 'yara', name: 'Yara Hollins', department: 'Haulage', licence: '2029-12-16' },
  { key: 'edvin', name: 'Edvin Marlowe', department: 'Sales', licence: '2033-01-25' },
  { key: 'nell', name: 'Nell Garrick', department: 'Office', licence: '2031-10-11' },
  { key: 'cassia', name: 'Cassia Thorne', department: 'Service desk', licence: '2030-06-05' },
  {
    key: 'piers',
    name: 'Piers Dunmore',
    department: 'Deliveries',
    licence: '2026-10-31',
    left: true,
  },
];

const CREW: Record<VehicleType, string[]> = {
  CAR: ['odile', 'edvin', 'nell', 'cassia', 'ilse', 'mina'],
  VAN: ['bram', 'sanna', 'tomasz', 'ilse', 'rafe', 'mina', 'cassia', 'piers'],
  TRUCK: ['dorian', 'yara', 'bram'],
};

const PURPOSES: Record<VehicleType, string[]> = {
  CAR: ['Client meeting', 'Site survey', 'Supplier visit', 'Trade fair', 'Contract signing'],
  VAN: ['Parts delivery', 'Kitchen installation', 'Warranty repair', 'Morning delivery round'],
  TRUCK: ['Pallet run', 'Warehouse transfer', 'Bulk delivery', 'Timber pick-up'],
};
const TOWNS = [
  'Aldermoor',
  'Brinsford',
  'Castlewick',
  'Dunhaven',
  'Eastmere',
  'Fenbury',
  'Greyholt',
  'Marlow Cross',
  'Northwold Bay',
  'Osterfield',
  'Ravensby',
  'Stonebeck',
];
const STATIONS = ['Fuelway Ringroad', 'Petrona Aldermoor', 'Fuelway Harbour', 'Greenline Eastmere'];
const WORKSHOPS = ['Pitstop Aldermoor', 'Carrow & Sons Garage', 'Truckworks Dunhaven'];

const day = (iso: string) => isoToDate(iso);
const clockTime = (date: string, minutes: number) => {
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  return `${date}T${hh}:${String(minutes % 60).padStart(2, '0')}`;
};
const isWeekday = (iso: string) => ![0, 6].includes(day(iso).getUTCDay());
const isWinter = (iso: string) => ['12', '01', '02'].includes(iso.slice(5, 7));

/** Cents per litre, drifting through the year. */
function fuelPrice(fuel: FuelType, date: string): number {
  const month = Number(date.slice(5, 7));
  const base = fuel === 'DIESEL' ? 159 : 168;
  return base + Math.sin((month / 12) * Math.PI * 2) * 7 + between(-3, 3);
}

interface VehicleState {
  seed: VehicleSeed;
  id: string;
  odometer: number;
  /** Litres missing from a full tank. */
  used: number;
  refuelAt: number;
  freeFrom: string;
  plans: (PlanSeed & { id: string; doneDate: string; doneOdometer: number })[];
}

async function main() {
  await prisma.$transaction([
    prisma.odometerReading.deleteMany(),
    prisma.trip.deleteMany(),
    prisma.fueling.deleteMany(),
    prisma.serviceRecord.deleteMany(),
    prisma.servicePlan.deleteMany(),
    prisma.vehicleDocument.deleteMany(),
    prisma.vehicle.deleteMany(),
    prisma.driver.deleteMany(),
  ]);

  const driverIds = new Map(DRIVERS.map((driver) => [driver.key, randomUUID()]));
  const driverId = (key: string) => {
    const id = driverIds.get(key);
    if (!id) throw new Error(`Unknown driver ${key}`);
    return id;
  };
  await prisma.driver.createMany({
    data: DRIVERS.map((driver, index) => ({
      id: driverId(driver.key),
      name: driver.name,
      department: driver.department,
      email: `${driver.name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
      phone: `+00 555 01${String(20 + index * 6).padStart(2, '0')}`,
      licenceNumber: `DL-${String(480213 + index * 7919)}`,
      licenceUntil: day(driver.licence),
      active: !driver.left,
    })),
  });

  const readings: Prisma.OdometerReadingCreateManyInput[] = [];
  const trips: Prisma.TripCreateManyInput[] = [];
  const fuelings: Prisma.FuelingCreateManyInput[] = [];
  const services: Prisma.ServiceRecordUncheckedCreateInput[] = [];
  const documents: Prisma.VehicleDocumentCreateManyInput[] = [];

  const fleet: VehicleState[] = VEHICLES.map((seed) => ({
    seed,
    id: randomUUID(),
    odometer: seed.odometer,
    used: 0,
    refuelAt: between(0.55, 0.8),
    freeFrom: FIRST_DAY,
    plans: seed.plans.map((plan) => ({
      ...plan,
      id: randomUUID(),
      doneDate: plan.lastDate,
      doneOdometer: seed.odometer - plan.since,
    })),
  }));

  const drive = (state: VehicleState, date: string, km: number) => {
    state.odometer += km;
    const rate = state.seed.usage * between(0.93, 1.07) * (isWinter(date) ? 1.06 : 1);
    // A sticking brake caliper: one van drinks noticeably more since the middle of December.
    const fault = state.seed.key === 'cargoS1' && date >= '2026-12-10' ? 1.42 : 1;
    state.used += (km / 100) * rate * fault;
  };

  const refuel = (state: VehicleState, date: string, driver: string) => {
    if (state.used < state.seed.tank * state.refuelAt) return;
    const full = !chance(0.14);
    const litres = full ? state.used : state.used * between(0.4, 0.6);
    const millilitres = Math.round(Math.min(litres, state.seed.tank) * 100) * 10;
    const id = randomUUID();
    fuelings.push({
      id,
      vehicleId: state.id,
      driverId: driverId(driver),
      date: day(date),
      odometer: state.odometer,
      millilitres,
      cost: Math.round((millilitres / 1000) * fuelPrice(state.seed.fuel, date)),
      full,
      station: pick(STATIONS),
    });
    readings.push({
      vehicleId: state.id,
      date: day(date),
      value: state.odometer,
      source: 'FUEL',
      fuelingId: id,
    });
    state.used = full ? 0 : state.used - litres;
    state.refuelAt = between(0.55, 0.8);
  };

  /** Books a workshop day when something is nearly due. */
  const maintain = (state: VehicleState, date: string) => {
    const due = state.plans.filter((plan) => {
      if (plan.neglectedFrom && date >= plan.neglectedFrom) return false;
      const { kmLeft, daysLeft } = planDue(
        {
          intervalKm: plan.km,
          intervalMonths: plan.months,
          lastDate: plan.doneDate,
          lastOdometer: plan.doneOdometer,
        },
        { odometer: state.odometer, today: date, kmPerDay: 0 },
      );
      return (kmLeft !== null && kmLeft < 400) || (daysLeft !== null && daysLeft < 8);
    });
    if (due.length === 0) return;
    const id = randomUUID();
    services.push({
      id,
      vehicleId: state.id,
      date: day(date),
      odometer: state.odometer,
      workshop: state.seed.type === 'TRUCK' ? 'Truckworks Dunhaven' : pick(WORKSHOPS.slice(0, 2)),
      description: due.map((plan) => plan.name).join(', '),
      cost: due.reduce((sum, plan) => sum + whole(...plan.cost), 0),
      plans: { connect: due.map((plan) => ({ id: plan.id })) },
    });
    readings.push({
      vehicleId: state.id,
      date: day(date),
      value: state.odometer,
      source: 'SERVICE',
      serviceId: id,
    });
    for (const plan of due) {
      plan.doneDate = date;
      plan.doneOdometer = state.odometer;
    }
    state.freeFrom = addDays(date, 1);
  };

  const driverFreeFrom = new Map<string, string>();
  const freeDriver = (type: VehicleType, date: string) => {
    const free = CREW[type].filter(
      (key) =>
        (driverFreeFrom.get(key) ?? FIRST_DAY) <= date && !(key === 'piers' && date > '2026-09-30'),
    );
    return free.length > 0 ? pick(free) : null;
  };

  const logTrip = (
    state: VehicleState,
    trip: {
      driver: string;
      from: string;
      to: string;
      startMinutes: number;
      endMinutes: number;
      km: number | null;
      purpose?: string;
      destination?: string;
      returnedMinutes?: number;
      note?: string;
    },
  ) => {
    const id = randomUUID();
    const { type } = state.seed;
    const startOdometer = state.odometer;
    const checkedOutAt = clockTime(trip.from, trip.startMinutes + whole(0, 9));
    readings.push({
      vehicleId: state.id,
      date: day(trip.from),
      value: startOdometer,
      source: 'CHECK_OUT',
      tripId: id,
    });
    const row = {
      id,
      vehicleId: state.id,
      driverId: driverId(trip.driver),
      purpose: trip.purpose ?? pick(PURPOSES[type]),
      destination: trip.destination ?? pick(TOWNS),
      startsAt: isoToDate(clockTime(trip.from, trip.startMinutes)),
      endsAt: isoToDate(clockTime(trip.to, trip.endMinutes)),
      checkedOutAt: isoToDate(checkedOutAt),
      startOdometer,
    };
    if (trip.km === null) {
      trips.push({ ...row, status: 'OUT' });
      return;
    }
    drive(state, trip.to, trip.km);
    trips.push({
      ...row,
      status: 'RETURNED',
      returnedAt: isoToDate(clockTime(trip.to, trip.returnedMinutes ?? trip.endMinutes)),
      endOdometer: state.odometer,
      note: trip.note ?? '',
    });
    readings.push({
      vehicleId: state.id,
      date: day(trip.to),
      value: state.odometer,
      source: 'RETURN',
      tripId: id,
    });
    refuel(state, trip.to, trip.driver);
  };

  const cancelled = (state: VehicleState, date: string, driver: string) =>
    trips.push({
      vehicleId: state.id,
      driverId: driverId(driver),
      purpose: pick(PURPOSES[state.seed.type]),
      destination: pick(TOWNS),
      status: 'CANCELLED',
      startsAt: isoToDate(clockTime(date, 540)),
      endsAt: isoToDate(clockTime(date, 900)),
    });

  const NOTES = ['Small scratch on the rear bumper', 'Screen wash refilled', 'Left tyre looks low'];

  for (let date = FIRST_DAY; date < TODAY; date = addDays(date, 1)) {
    if (!isWeekday(date)) continue;
    for (const state of fleet) {
      const { seed } = state;
      if (state.freeFrom > date || (seed.lastDay && date > seed.lastDay)) continue;
      maintain(state, date);
      if (state.freeFrom > date || !chance(seed.busy)) continue;
      const driver = freeDriver(seed.type, date);
      if (!driver) continue;
      if (chance(0.03)) {
        cancelled(state, date, driver);
        continue;
      }
      const nights = chance(0.07) && isWeekday(addDays(date, 2)) ? whole(1, 2) : 0;
      const to = addDays(date, nights);
      if (to >= TODAY || (seed.lastDay && to > seed.lastDay)) continue;
      const startMinutes = whole(28, 40) * 15;
      const endMinutes = nights > 0 ? whole(60, 72) * 15 : startMinutes + whole(12, 34) * 15;
      logTrip(state, {
        driver,
        from: date,
        to,
        startMinutes,
        endMinutes,
        returnedMinutes: endMinutes + whole(-45, 25),
        km: whole(...seed.daily) * (nights + 1),
        note: chance(0.03) ? pick(NOTES) : '',
      });
      state.freeFrom = addDays(to, 1);
      driverFreeFrom.set(driver, state.freeFrom);
    }
  }

  const vehicle = (key: string) => {
    const state = fleet.find((item) => item.seed.key === key);
    if (!state) throw new Error(`Unknown vehicle ${key}`);
    return state;
  };

  // Out right now. The hauler should have been back yesterday evening.
  const open = [
    ['hauler1', 'dorian', '2026-12-22', 420, TODAY, 510, 'Warehouse transfer', 'Northwold Bay'],
    ['cargoS2', 'sanna', TODAY, 450, TODAY, 840, 'Morning delivery round', 'Eastmere'],
    ['porter1', 'rafe', TODAY, 480, TODAY, 1020, 'Kitchen installation', 'Castlewick'],
    ['aster', 'odile', TODAY, 510, TODAY, 960, 'Client meeting', 'Ravensby'],
  ] as const;
  for (const [key, driver, from, startMinutes, to, endMinutes, purpose, destination] of open) {
    logTrip(vehicle(key), {
      driver,
      from,
      to,
      startMinutes,
      endMinutes,
      km: null,
      purpose,
      destination,
    });
  }

  const booked = [
    ['linea1', 'edvin', TODAY, 660, TODAY, 990, 'Contract signing', 'Brinsford'],
    ['cargoS1', 'bram', TODAY, 660, TODAY, 1005, 'Parts delivery', 'Fenbury'],
    ['corvin', 'nell', TODAY, 780, TODAY, 1050, 'Supplier visit', 'Osterfield'],
    ['cargoL', 'cassia', TODAY, 810, TODAY, 960, 'Warranty repair', 'Aldermoor'],
    ['hauler1', 'yara', TODAY, 840, TODAY, 1110, 'Pallet run', 'Stonebeck'],
    [
      'cargoS1',
      'sanna',
      '2026-12-24',
      450,
      '2026-12-24',
      780,
      'Morning delivery round',
      'Eastmere',
    ],
    ['cargoS2', 'bram', '2026-12-24', 480, '2026-12-24', 810, 'Parts delivery', 'Greyholt'],
    ['porter2', 'ilse', '2026-12-24', 480, '2026-12-24', 840, 'Warranty repair', 'Dunhaven'],
    ['hauler2', 'yara', '2026-12-24', 420, '2026-12-24', 900, 'Bulk delivery', 'Marlow Cross'],
    ['aster', 'edvin', '2026-12-28', 540, '2026-12-29', 1020, 'Site survey', 'Northwold Bay'],
    [
      'cargoS1',
      'tomasz',
      '2026-12-28',
      450,
      '2026-12-28',
      900,
      'Morning delivery round',
      'Fenbury',
    ],
    ['porter1', 'mina', '2026-12-28', 480, '2026-12-30', 960, 'Kitchen installation', 'Ravensby'],
    [
      'hauler1',
      'dorian',
      '2026-12-29',
      420,
      '2026-12-30',
      1020,
      'Warehouse transfer',
      'Osterfield',
    ],
    ['linea2', 'nell', '2026-12-30', 570, '2026-12-30', 840, 'Supplier visit', 'Brinsford'],
    ['corvin', 'odile', '2027-01-05', 480, '2027-01-07', 1020, 'Trade fair', 'Castlewick'],
  ] as const;
  for (const [key, driver, from, startMinutes, to, endMinutes, purpose, destination] of booked) {
    trips.push({
      vehicleId: vehicle(key).id,
      driverId: driverId(driver),
      purpose,
      destination,
      startsAt: isoToDate(clockTime(from, startMinutes)),
      endsAt: isoToDate(clockTime(to, endMinutes)),
    });
  }

  for (const { seed, id } of fleet) {
    // Paid on the renewal day, plus the year before it.
    for (const renews of [addMonths(seed.insurance.renews, -12), seed.insurance.renews]) {
      documents.push({
        vehicleId: id,
        kind: 'INSURANCE',
        issuedOn: day(renews),
        validUntil: day(addDays(addMonths(renews, 12), -1)),
        provider: seed.insurance.provider,
        cost: seed.insurance.cost,
      });
    }
    const { last, validMonths, cost } = seed.inspection;
    for (const issued of [addMonths(last, -validMonths), last]) {
      documents.push({
        vehicleId: id,
        kind: 'INSPECTION',
        issuedOn: day(issued),
        validUntil: day(addDays(addMonths(issued, validMonths), -1)),
        provider: 'Aldermoor Test Centre',
        cost,
      });
    }
  }

  await prisma.vehicle.createMany({
    data: fleet.map(({ seed, id, odometer }) => ({
      id,
      plate: seed.plate,
      make: seed.make,
      model: seed.model,
      year: seed.year,
      type: seed.type,
      fuel: seed.fuel,
      tankLitres: seed.tank,
      status: seed.key === 'cargoL' ? 'IN_SERVICE' : seed.key === 'cargoOld' ? 'RETIRED' : 'ACTIVE',
      odometer,
    })),
  });
  await prisma.servicePlan.createMany({
    data: fleet.flatMap(({ id, seed, plans }) =>
      plans.map((plan) => ({
        id: plan.id,
        vehicleId: id,
        name: plan.name,
        intervalKm: plan.km,
        intervalMonths: plan.months,
        lastDate: day(plan.lastDate),
        lastOdometer: seed.odometer - plan.since,
      })),
    ),
  });
  await prisma.trip.createMany({ data: trips });
  await prisma.fueling.createMany({ data: fuelings });
  for (const data of services) await prisma.serviceRecord.create({ data });
  await prisma.vehicleDocument.createMany({ data: documents });
  await prisma.odometerReading.createMany({
    data: [
      ...fleet.map(({ id, seed }) => ({
        vehicleId: id,
        date: day(addDays(FIRST_DAY, -1)),
        value: seed.odometer,
        source: 'INITIAL' as const,
      })),
      ...readings,
    ],
  });

  console.log('Seeded', {
    vehicles: fleet.length,
    drivers: DRIVERS.length,
    trips: trips.length,
    fuelings: fuelings.length,
    services: services.length,
    plans: fleet.reduce((sum, state) => sum + state.plans.length, 0),
    documents: documents.length,
    readings: readings.length + fleet.length,
  });
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
