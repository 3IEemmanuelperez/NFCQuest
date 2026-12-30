// 6.118 : la météo locale : le temps qu'il fait vraiment là où l'on est (le lieu du ciel des Réglages), relevé chez
// Open-Meteo (libre, sans compte), au plus toutes les 5 minutes tant que l'app est ouverte, et à sa réouverture.
// Choisie dans les Réglages, elle remplace la météo de la quête dans les bandeaux et sur les routes du voyage.
import { useEffect, useState } from 'preact/hooks';
import { lireEtat } from '../domaine/jeu';
import { hasardDeLaDemiJournee, meteoReelle, saisonReelle, tirerMeteo, type Meteo } from '../domaine/meteo';
import { reglages } from '../domaine/reglages';
import { lieuDe } from '../domaine/cielReel';
import { base } from '../donnees/base';

export interface MeteoLocale {
  meteo: Meteo;
  /** La température (°C), le vent (km/h), et quand on l'a relevée (ms). */
  temperature: number;
  vent: number;
  quand: number;
  lieu: string;
}

const CLE = 'questaria.meteoLocale';
export const INTERVALLE_METEO = 5 * 60 * 1000;
let cache: MeteoLocale | undefined;
const abonnes = new Set<(m: MeteoLocale | undefined) => void>();

export function meteoLocale(): MeteoLocale | undefined {
  if (!cache)
    try {
      const v = localStorage.getItem(CLE);
      if (v) cache = JSON.parse(v) as MeteoLocale;
    } catch {
      /* rien */
    }
  return cache && cache.lieu === reglages().cielLieu ? cache : undefined;
}

let enCours: Promise<MeteoLocale | undefined> | undefined;
/** Relever la météo locale, si la dernière a plus de 5 minutes (ou si `force`). */
export function rafraichirMeteoLocale(force = false): Promise<MeteoLocale | undefined> {
  const m = meteoLocale();
  if (!force && m && Date.now() - m.quand < INTERVALLE_METEO) return Promise.resolve(m);
  if (enCours) return enCours;
  const lieu = reglages().cielLieu;
  const l = lieuDe(lieu);
  enCours = fetch(`https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}&current=temperature_2m,weather_code,wind_speed_10m`)
    .then((r) => (r.ok ? r.json() : undefined))
    .then((j: { current?: { temperature_2m: number; weather_code: number; wind_speed_10m: number } } | undefined) => {
      const c = j?.current;
      if (!c) return meteoLocale();
      cache = { meteo: meteoReelle(c.weather_code, c.temperature_2m, c.wind_speed_10m), temperature: Math.round(c.temperature_2m), vent: Math.round(c.wind_speed_10m), quand: Date.now(), lieu };
      try {
        localStorage.setItem(CLE, JSON.stringify(cache));
      } catch {
        /* rien */
      }
      for (const f of abonnes) f(cache);
      return cache;
    })
    .catch(() => meteoLocale())
    .finally(() => (enCours = undefined));
  return enCours;
}

/** À lancer une fois, au démarrage : toutes les 5 minutes (app ouverte), et à chaque retour dans l'app. */
export function veillerMeteoLocale(): () => void {
  const tic = () => {
    if (reglages().meteoLocale && !document.hidden) void rafraichirMeteoLocale();
  };
  tic();
  const id = setInterval(tic, INTERVALLE_METEO);
  document.addEventListener('visibilitychange', tic);
  return () => {
    clearInterval(id);
    document.removeEventListener('visibilitychange', tic);
  };
}

/** La météo locale, tenue à jour dans un composant. */
export function useMeteoLocale(): MeteoLocale | undefined {
  const [m, setM] = useState(meteoLocale());
  useEffect(() => {
    abonnes.add(setM);
    if (reglages().meteoLocale) void rafraichirMeteoLocale();
    return () => void abonnes.delete(setM);
  }, []);
  return m;
}

/**
 * La météo choisie dans les Réglages : la locale (relevée si besoin) ; ou celle de la journée de la quête (hors
 * quête, un temps de saison tiré pour la demi-journée). Au désert, la météo de quête prend son climat (aride).
 */
export async function meteoChoisie(desert = false): Promise<Meteo> {
  if (reglages().meteoLocale) {
    const m = await rafraichirMeteoLocale();
    if (m) return m.meteo;
  }
  const e = await lireEtat(base);
  if (!desert && e.etat !== 'E0' && e.journee?.meteo) return e.journee.meteo;
  return tirerMeteo(desert ? 'aride' : 'tempere', saisonReelle(new Date()), undefined, hasardDeLaDemiJournee());
}
