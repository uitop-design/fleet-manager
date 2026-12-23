import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ChangeEvent, createContext, useContext, useState } from 'react';
import { api, type FuelFilters, type TripFilters } from './api';

/** The API's clock, so a frozen demo day looks the same in the browser. */
export const NowContext = createContext('');
export const useNow = () => useContext(NowContext);
export const useToday = () => useNow().slice(0, 10);

export const useVehicles = () => useQuery({ queryKey: ['vehicles'], queryFn: api.vehicles });
export const useDrivers = () => useQuery({ queryKey: ['drivers'], queryFn: api.drivers });
export const usePlans = () => useQuery({ queryKey: ['plans'], queryFn: api.plans });
export const useTrips = (filters: TripFilters) =>
  useQuery({
    queryKey: ['trips', filters],
    queryFn: () => api.trips(filters),
    placeholderData: keepPreviousData,
  });
export const useFuel = (filters: FuelFilters) =>
  useQuery({
    queryKey: ['fuel', filters],
    queryFn: () => api.fuel(filters),
    placeholderData: keepPreviousData,
  });

/** One entry moves mileage, service dates, costs and alerts at once, so every query is reloaded. */
export function useSave<T, V = void>(save: (input: V) => Promise<T>, onDone?: (result: T) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: async (result) => {
      await client.invalidateQueries();
      onDone?.(result);
    },
  });
}

/** Text state for a form; numbers and money are parsed when it is sent. */
export function useForm<K extends string>(initial: Record<K, string>) {
  const [values, setValues] = useState(initial);
  const set = (key: K, value: string) => setValues((current) => ({ ...current, [key]: value }));
  const bind = (key: K) => ({
    value: values[key],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      set(key, event.target.value),
  });
  return { values, set, bind };
}
