// 6.92 : l'onglet « Ciel » du Grimoire (module 5 de Quest and Dragon) : le ciel de ce soir, apprendre les
// constellations en reliant leurs étoiles du doigt (puis les réviser de mémoire, à intervalles espacés), les
// paliers, le guide de la Compagnie, et le Météograph, l'artefact légendaire qui s'éveille avec la maîtrise.
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  apprise,
  aretes,
  aReviser,
  ecrireCiel,
  fonctionsEveillees,
  lireCiel,
  noterTrace,
  palier,
  sommets,
  surChangementCiel,
  type EtatCiel,
} from '../domaine/apprentissageCiel';
import { calculerCiel, CONSTELLATIONS, courseDeLaLune, lieuDe, type IdConstellation } from '../domaine/cielReel';
import { listerHeros } from '../domaine/compagnie';
import type { Heros } from '../domaine/heros';
import { lireEtat } from '../domaine/jeu';
import { hasardDeLaDemiJournee, nomType, saisonReelle, tirerMeteo, type TypeMeteo } from '../domaine/meteo';
import { base } from '../donnees/base';
import { ETOILES } from '../donnees/ciel';
import { langue, t } from '../i18n';
import { Bouton } from './commun';
import { CarteDuCiel, nomPhase } from './carteDuCiel';
import { useReglages } from './reglages';

export function useCiel(): EtatCiel {
  const [e, setE] = useState(lireCiel());
  useEffect(() => surChangementCiel(() => setE({ ...lireCiel() })), []);
  return e;
}

const nomK = (id: IdConstellation) => t(`ciel.constellation.${id}` as 'ciel.constellation.chariot');
const heure = (d: Date) => d.toLocaleTimeString(langue(), { hour: '2-digit', minute: '2-digit' });

export function OngletCiel() {
  const e = useCiel();
  const reg = useReglages();
  const p = palier(e);
  const [carte, setCarte] = useState(false);
  const [trace, setTrace] = useState<{ id: IdConstellation; memoire: boolean }>();
  const [heros, setHeros] = useState<Heros[]>([]);
  useEffect(() => void listerHeros(base).then((h) => setHeros(h.filter((x) => x.actif))), []);
  const maj = (f: (x: EtatCiel) => EtatCiel) => ecrireCiel(f(lireCiel()));

  if (trace) return <TracerConstellation id={trace.id} memoire={trace.memoire} onFin={() => setTrace(undefined)} />;
  return (
    <section class="ecran onglet-ciel">
      <h1>✶ {t('ciel.onglet')}</h1>
      <p class="contexte">{t('ciel.ongletIntro')}</p>
      <Bouton onClick={() => setCarte(true)}>✶ {t('ciel.ceSoir')}</Bouton>
      {carte && <CarteDuCiel onFermer={() => setCarte(false)} />}

      <h2>{t('ciel.paliers')}</h2>
      <ol class="ciel-paliers">
        {[1, 2, 3, 4, 5].map((n) => (
          <li key={n} class={p >= n ? 'fait' : p + 1 === n ? 'encours' : ''}>
            <strong>{t(`ciel.palier.${n}` as 'ciel.palier.1')}</strong> {p >= n ? '✓' : ''}
            <span class="contexte"> · {t(`ciel.palierAide.${n}` as 'ciel.palierAide.1')}</span>
          </li>
        ))}
      </ol>

      <h2>{t('ciel.constellations')}</h2>
      <div class="ciel-cartes">
        {CONSTELLATIONS.map((k) => {
          const f = e.fiches[k.id];
          const ouverte = k.palier <= p + 1;
          const revoir = aReviser(e, k.id);
          return (
            <div key={k.id} class={ouverte ? 'carte ciel-fiche' : 'carte ciel-fiche verrou'}>
              <p class="meteo-titre">
                ✶ {nomK(k.id)} <span class="contexte">· {t('ciel.palierN', { n: k.palier })}</span>
              </p>
              {ouverte ? (
                <>
                  <p class="contexte">
                    {!apprise(e, k.id) ? t('ciel.aApprendre') : revoir ? t('ciel.aReviser') : t('ciel.apprise', { n: f!.boite, date: new Date(f!.prochaine).toLocaleDateString(langue()) })}
                  </p>
                  <div class="rangee">
                    <Bouton discret onClick={() => setTrace({ id: k.id, memoire: false })}>
                      ✍︎ {t('ciel.apprendre')}
                    </Bouton>
                    <Bouton onClick={() => setTrace({ id: k.id, memoire: true })}>🧠 {t('ciel.deMemoire')}</Bouton>
                  </div>
                </>
              ) : (
                <p class="contexte">🔒 {t('ciel.verrou', { n: k.palier - 1 })}</p>
              )}
            </div>
          );
        })}
      </div>

      {p >= 2 && !e.lune && <QuizLune onReussi={() => maj((x) => ({ ...x, lune: true }))} />}
      {p >= 3 && !e.horloge && <QuizHorloge onReussi={() => maj((x) => ({ ...x, horloge: true }))} />}

      <h2>{t('ciel.guide')}</h2>
      <p class="contexte">{t('ciel.guideAide')}</p>
      <div class="rangee">
        {heros.map((h) => (
          <button key={h.id} class={e.guide === h.id ? 'choix actif' : 'choix'} aria-pressed={e.guide === h.id} onClick={() => maj((x) => ({ ...x, guide: x.guide === h.id ? undefined : h.id }))}>
            🧭 {h.nom}
          </button>
        ))}
        {heros.length === 0 && <span class="contexte">{t('ciel.pasDeHeros')}</span>}
      </div>

      <h2>🔮 {t('ciel.meteograph')}</h2>
      <p class="contexte">{t('ciel.meteographAide')}</p>
      <label class="case">
        <input type="checkbox" checked={Boolean(e.meteograph)} onChange={(ev) => maj((x) => ({ ...x, meteograph: (ev.target as HTMLInputElement).checked }))} />
        {t('ciel.meteographObtenu')}
      </label>
      {e.meteograph && <Meteograph p={p} lieu={reg.cielLieu} />}
    </section>
  );
}

/** Le Météograph : il montre, il ne dit pas ; ses fonctions s'éveillent palier après palier. */
function Meteograph({ p, lieu }: { p: number; lieu: string }) {
  const f = fonctionsEveillees(p);
  const [actuelle, setActuelle] = useState<TypeMeteo>();
  useEffect(() => {
    void lireEtat(base).then((e) => setActuelle((e.etat === 'E0' ? undefined : e.journee?.meteo?.type) ?? tirerMeteo('tempere', saisonReelle(new Date()), undefined, hasardDeLaDemiJournee()).type));
  }, []);
  const maintenant = new Date();
  const c = useMemo(() => calculerCiel(maintenant, lieuDe(lieu)), [lieu]);
  const course = useMemo(() => courseDeLaLune(maintenant, lieuDe(lieu)), [lieu]);
  const dans12 = new Date(maintenant.getTime() + 12 * 3600000);
  const plus12 = tirerMeteo('tempere', saisonReelle(dans12), undefined, hasardDeLaDemiJournee(dans12)).type;
  return (
    <div class="carte meteograph">
      {f.length === 0 && <p class="contexte">{t('ciel.meteographEndormi')}</p>}
      {f.includes('etoiles') && <p>✶ {t('ciel.mgEtoiles')}</p>}
      {f.includes('lune') && (
        <p>
          🌙 {t('ciel.mgLune', { phase: nomPhase(c.phase), pc: Math.round(c.eclairee * 100) })}
          {course.lever ? ` · ${t('ciel.mgLever', { h: heure(course.lever) })}` : ''}
          {course.coucher ? ` · ${t('ciel.mgCoucher', { h: heure(course.coucher) })}` : ''}
        </p>
      )}
      {f.includes('prevision1') && actuelle && <p>⏱ {t('ciel.mgPrevision1', { meteo: nomType(actuelle) })}</p>}
      {f.includes('prevision12') && <p>⏳ {t('ciel.mgPrevision12', { meteo: nomType(plus12) })}</p>}
      {f.includes('maitre') && <p class="contexte">{t('ciel.mgMaitre')}</p>}
    </div>
  );
}

function QuizLune({ onReussi }: { onReussi: () => void }) {
  const reg = useReglages();
  const c = useMemo(() => calculerCiel(new Date(), lieuDe(reg.cielLieu)), []);
  const bonne = Math.round(c.phase * 8) % 8;
  const choix = useMemo(() => melanger([bonne, (bonne + 2) % 8, (bonne + 4) % 8, (bonne + 6) % 8]), [bonne]);
  return <Quiz titre={t('ciel.quizLune')} options={choix.map((i) => ({ texte: nomPhase(i / 8), juste: i === bonne }))} onReussi={onReussi} />;
}

function QuizHorloge({ onReussi }: { onReussi: () => void }) {
  const reg = useReglages();
  const lat = Math.round(lieuDe(reg.cielLieu).lat);
  const choix = useMemo(() => melanger([lat, Math.max(5, lat - 20), Math.min(85, 90 - lat === lat ? lat + 15 : 90 - lat), Math.min(88, lat + 25)]), [lat]);
  return <Quiz titre={t('ciel.quizHorloge')} options={[...new Set(choix)].map((v) => ({ texte: `${v}°`, juste: v === lat }))} onReussi={onReussi} />;
}

function Quiz({ titre, options, onReussi }: { titre: string; options: { texte: string; juste: boolean }[]; onReussi: () => void }) {
  const [rate, setRate] = useState<string>();
  return (
    <div class="carte ciel-quiz">
      <p class="meteo-titre">{titre}</p>
      <div class="rangee">
        {options.map((o) => (
          <button key={o.texte} class={rate === o.texte ? 'choix rate' : 'choix'} onClick={() => (o.juste ? onReussi() : setRate(o.texte))}>
            {o.texte}
          </button>
        ))}
      </div>
      {rate && <p class="contexte">{t('ciel.quizRate')}</p>}
    </div>
  );
}

function melanger<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

// ———————————————————————— le tracé du doigt

const T = 340;
/** Projection gnomonique autour d'un centre (ra0, dec0) : (x, y) dans le plan tangent, est à gauche, nord en haut. */
function projeter(ra: number, dec: number, ra0: number, dec0: number): [number, number] | undefined {
  const r = Math.PI / 180;
  const cosc = Math.sin(dec0 * r) * Math.sin(dec * r) + Math.cos(dec0 * r) * Math.cos(dec * r) * Math.cos((ra - ra0) * r);
  if (cosc <= 0.2) return undefined;
  const x = (Math.cos(dec * r) * Math.sin((ra - ra0) * r)) / cosc;
  const y = (Math.cos(dec0 * r) * Math.sin(dec * r) - Math.sin(dec0 * r) * Math.cos(dec * r) * Math.cos((ra - ra0) * r)) / cosc;
  return [-x, y];
}

export function TracerConstellation({ id, memoire, onFin }: { id: IdConstellation; memoire: boolean; onFin: () => void }) {
  const pts = sommets(id);
  const ar = useMemo(() => aretes(id), [id]);
  // Le centre de la figure, et l'échelle pour qu'elle remplisse le cadre.
  const geo = useMemo(() => {
    const c = pts.map((p) => [p[0]! / 100, p[1]! / 100] as const);
    // (Le centre en ascension droite, en tenant compte du passage 360° → 0°.)
    const sx = c.reduce((s, p) => s + Math.cos((p[0] * Math.PI) / 180), 0);
    const sy = c.reduce((s, p) => s + Math.sin((p[0] * Math.PI) / 180), 0);
    const ra0 = (Math.atan2(sy, sx) * 180) / Math.PI;
    const dec0 = Math.min(85, c.reduce((s, p) => s + p[1], 0) / c.length);
    const proj = c.map((p) => projeter(p[0], p[1], ra0, dec0)!);
    const ext = Math.max(...proj.map((q) => Math.max(Math.abs(q[0]), Math.abs(q[1])))) || 0.1;
    const k = (T / 2 - 34) / ext;
    const ecran = (q: [number, number]): [number, number] => [T / 2 + q[0] * k, T / 2 - q[1] * k];
    const etoiles = pts.map((p) => ecran(projeter(p[0]! / 100, p[1]! / 100, ra0, dec0)!));
    // Les étoiles voisines (des leurres), un peu plus faibles.
    const voisines: { x: number; y: number; m: number }[] = [];
    for (let i = 0; i < ETOILES.length; i += 4) {
      const m = ETOILES[i + 2]! / 100;
      if (m > 4.6) continue;
      const q = projeter(ETOILES[i]! / 100, ETOILES[i + 1]! / 100, ra0, dec0);
      if (!q) continue;
      const [x, y] = ecran(q);
      if (x < 8 || y < 8 || x > T - 8 || y > T - 8) continue;
      if (etoiles.some((s) => Math.hypot(s[0] - x, s[1] - y) < 9)) continue;
      voisines.push({ x, y, m });
    }
    return { etoiles, voisines };
  }, [id]);
  const [trouvees, setTrouvees] = useState<number[]>([]);
  const [choisie, setChoisie] = useState<number>();
  const [erreurs, setErreurs] = useState(0);
  const [faute, setFaute] = useState(0);
  const fini = trouvees.length === ar.length;
  useEffect(() => {
    if (!fini) return;
    const e = lireCiel();
    ecrireCiel({ ...e, fiches: { ...e.fiches, [id]: noterTrace(e.fiches[id], memoire, erreurs) } });
  }, [fini]);

  const toucher = (i: number) => {
    if (fini) return;
    if (choisie === undefined) return setChoisie(i);
    if (choisie === i) return setChoisie(undefined);
    const k = ar.findIndex(([a, b]) => (a === choisie && b === i) || (a === i && b === choisie));
    if (k >= 0 && !trouvees.includes(k)) {
      setTrouvees([...trouvees, k]);
      setChoisie(i);
    } else if (k < 0) {
      setErreurs(erreurs + 1);
      setFaute(Date.now());
      setChoisie(undefined);
    } else setChoisie(i);
  };
  const e = lireCiel();
  return (
    <section class="ecran onglet-ciel">
      <h1>✶ {nomK(id)}</h1>
      <p class="contexte">{memoire ? t('ciel.traceMemoire') : t('ciel.traceApprendre')}</p>
      <svg class={faute && Date.now() - faute < 400 ? 'ciel-trace faute' : 'ciel-trace'} viewBox={`0 0 ${T} ${T}`} role="img" aria-label={nomK(id)}>
        <rect width={T} height={T} rx="14" class="ciel-trace-fond" />
        {geo.voisines.map((v, i) => (
          <circle key={`v${i}`} cx={v.x} cy={v.y} r={Math.max(0.8, (5 - v.m) * 0.9)} class="ciel-leurre" />
        ))}
        {!memoire &&
          ar.map(([a, b], k) => (
            <line key={`m${k}`} x1={geo.etoiles[a]![0]} y1={geo.etoiles[a]![1]} x2={geo.etoiles[b]![0]} y2={geo.etoiles[b]![1]} class="ciel-modele" />
          ))}
        {trouvees.map((k) => {
          const [a, b] = ar[k]!;
          return <line key={`t${k}`} x1={geo.etoiles[a]![0]} y1={geo.etoiles[a]![1]} x2={geo.etoiles[b]![0]} y2={geo.etoiles[b]![1]} class="ciel-trouvee" />;
        })}
        {geo.etoiles.map(([x, y], i) => (
          <g key={`e${i}`} onClick={() => toucher(i)} class="ciel-etoile-cible">
            <circle cx={x} cy={y} r="16" class="ciel-zone" />
            <circle cx={x} cy={y} r={choisie === i ? 6 : 4} class={choisie === i ? 'ciel-etoile choisie' : 'ciel-etoile'} />
          </g>
        ))}
      </svg>
      <p class="contexte">{t('ciel.traceCompte', { n: trouvees.length, total: ar.length, e: erreurs })}</p>
      {fini && (
        <div class="carte">
          <p class="meteo-titre">✓ {memoire ? (erreurs <= 1 ? t('ciel.traceReussi') : t('ciel.traceAReprendre')) : t('ciel.traceVue')}</p>
          <p>{t(`ciel.legende.${id}` as 'ciel.legende.chariot')}</p>
          <p class="contexte">
            <em>{t(`ciel.repere.${id}` as 'ciel.repere.chariot')}</em>
          </p>
          {memoire && e.fiches[id] && <p class="contexte">{t('ciel.prochaineRevision', { date: new Date(e.fiches[id]!.prochaine).toLocaleDateString(langue()) })}</p>}
        </div>
      )}
      <Bouton discret icone="retour" onClick={onFin}>
        {t('ciel.retour')}
      </Bouton>
    </section>
  );
}
