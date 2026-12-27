import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../db/db';
import { completeDays, getProfile, getSettings } from '../../db/repositories';
import { energyOn, type Energy, type EnergyData } from '../../domain/energy';

export function useEnergyData(): EnergyData | undefined {
  return useLiveQuery(async () => ({
    profile: await getProfile(), sex: (await getSettings()).sex, weights: await db.bodyweights.toArray(), days: await completeDays(),
  }));
}

/** `undefined`: in caricamento. `null`: mancano profilo, sesso o peso. */
export function useEnergy(date: string): Energy | null | undefined {
  const data = useEnergyData();
  return useMemo(() => data && energyOn(data, date), [data, date]);
}
