import type {
  CheckOutInput,
  CostReport,
  CreateDocumentInput,
  CreateDriverInput,
  CreateFuelInput,
  CreatePlanInput,
  CreateServiceInput,
  CreateTripInput,
  CreateVehicleInput,
  DashboardView,
  DriverView,
  FuelView,
  Page,
  PlanView,
  ReturnTripInput,
  ServiceView,
  TripStatus,
  TripView,
  UpdateDriverInput,
  UpdateTripInput,
  UpdateVehicleInput,
  VehicleDetail,
  VehicleView,
} from '@fleet-manager/shared';

export interface TripFilters {
  status?: TripStatus;
  vehicleId?: string;
  driverId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface FuelFilters {
  vehicleId?: string;
  from?: string;
  to?: string;
  page?: number;
}

export type FuelPageData = Page<FuelView> & { totals: { cost: number; millilitres: number } };

interface ErrorBody {
  error?: string;
  message?: string;
  issues?: { path: string; message: string }[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ErrorBody,
  ) {
    const issue = body.issues?.[0];
    super(
      (issue && `${issue.path}: ${issue.message}`) ??
        body.message ??
        body.error ??
        `Request failed (${status})`,
    );
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    throw new ApiError(response.status, (await response.json().catch(() => ({}))) as ErrorBody);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

function query(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  return search.size > 0 ? `?${search}` : '';
}

type Created = { id: string };

export const api = {
  clock: () => request<{ now: string }>('GET', '/clock'),
  dashboard: () => request<DashboardView>('GET', '/dashboard'),

  vehicles: () => request<VehicleView[]>('GET', '/vehicles'),
  vehicle: (id: string) => request<VehicleDetail>('GET', `/vehicles/${id}`),
  createVehicle: (input: CreateVehicleInput) => request<Created>('POST', '/vehicles', input),
  updateVehicle: (id: string, input: UpdateVehicleInput) =>
    request<Created>('PATCH', `/vehicles/${id}`, input),
  createDocument: (input: CreateDocumentInput) => request<Created>('POST', '/documents', input),
  deleteDocument: (id: string) => request<void>('DELETE', `/documents/${id}`),

  trips: (filters: TripFilters) => request<Page<TripView>>('GET', `/trips${query(filters)}`),
  createTrip: (input: CreateTripInput) => request<TripView>('POST', '/trips', input),
  updateTrip: (id: string, input: UpdateTripInput) =>
    request<TripView>('PATCH', `/trips/${id}`, input),
  checkOut: (id: string, input: CheckOutInput) =>
    request<TripView>('POST', `/trips/${id}/check-out`, input),
  returnTrip: (id: string, input: ReturnTripInput) =>
    request<TripView>('POST', `/trips/${id}/return`, input),
  cancelTrip: (id: string) => request<TripView>('POST', `/trips/${id}/cancel`),

  fuel: (filters: FuelFilters) => request<FuelPageData>('GET', `/fuel${query(filters)}`),
  createFuel: (input: CreateFuelInput) => request<Created>('POST', '/fuel', input),
  deleteFuel: (id: string) => request<void>('DELETE', `/fuel/${id}`),

  plans: () => request<PlanView[]>('GET', '/plans'),
  createPlan: (input: CreatePlanInput) => request<PlanView>('POST', '/plans', input),
  deletePlan: (id: string) => request<void>('DELETE', `/plans/${id}`),
  services: () => request<ServiceView[]>('GET', '/services'),
  createService: (input: CreateServiceInput) => request<Created>('POST', '/services', input),
  deleteService: (id: string) => request<void>('DELETE', `/services/${id}`),

  drivers: () => request<DriverView[]>('GET', '/drivers'),
  createDriver: (input: CreateDriverInput) => request<Created>('POST', '/drivers', input),
  updateDriver: (id: string, input: UpdateDriverInput) =>
    request<Created>('PATCH', `/drivers/${id}`, input),

  costs: (from: string, to: string) =>
    request<CostReport>('GET', `/reports/costs${query({ from, to })}`),
};
