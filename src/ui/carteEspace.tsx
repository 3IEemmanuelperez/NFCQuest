// 6.103 : l'espace infini d'un donjon Espace : la fenêtre du saut (sa durée, en temps réel), la carte de l'espace
// (les systèmes visités, reliés par nos sauts ; toucher un système montre ses planètes), le choix du vaisseau.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { t } from '../i18n';
import { base } from '../donnees/base';
import type { EtatEspace, SystemeCarte } from '../domaine/espace';
import { DUREES_SAUT_INFINI, etatPlanete, systemeCourant, systemeInfini } from '../domaine/espaceInfini';
import type { AspectPlanete, MondePlanete } from '../domaine/lieux';
import { Bouton } from './commun';
import { nomSorte } from './espace';
import { chargerVaisseauxPerso, type VaisseauPerso } from './vaisseauxPerso';

type FabriqueMonde = (h: () => number, base: AspectPlanete) => MondePlanete;

/** Le saut : vers un système nouveau (ou celui de la carte qu'on a choisi), pour 3, 7, 20 ou 30 minutes réelles. */
export function SautInfini({ nom, auBord, onSauter, onRester }: { nom: string; auBord: boolean; onSauter: (minutes: number) => void; onRester: () => void }) {
  const [minutes, setMinutes] = useState<number>(DUREES_SAUT_INFINI[1]);
  return (
    <div class="carte hyper-saut">
      <p class="meteo-titre">🌀 {nom ? t('infini.questionRetour', { nom }) : auBord ? t('infini.questionBord') : t('infini.question')}</p>
      <p class="contexte">{t('infini.combien')}</p>
      <div class="univers-filtre">
        {DUREES_SAUT_INFINI.map((m) => (
          <button key={m} class={m === minutes ? 'puce actif' : 'puce'} onClick={() => setMinutes(m)}>
            {t('infini.minutes', { n: m })}
          </button>
        ))}
      </div>
      <div class="rangee">
        <Bouton onClick={() => onSauter(minutes)}>🌀 {t('infini.sauter')}</Bouton>
        <Bouton discret onClick={onRester}>
          {t('infini.rester')}
        </Bouton>
      </div>
    </div>
  );
}

/** Les vaisseaux qu'on peut prendre : ceux d'origine, puis les siens (du Garage, avec un modèle 3D). */
export const VAISSEAUX_ORIGINE = ['questerprise', 'etoiles', 'ombres'] as const;
const NOM_ORIGINE = { questerprise: 'zep.versionQuesterprise', etoiles: 'zep.versionEtoiles', ombres: 'zep.versionOmbres' } as const;
export const nomVaisseauOrigine = (s: string) => t(NOM_ORIGINE[(s in NOM_ORIGINE ? s : 'questerprise') as keyof typeof NOM_ORIGINE]);

/** Choisir un vaisseau (à la création d'un donjon Espace, ou à quai). La valeur : le style d'origine, ou l'id du sien. */
export function ListeVaisseaux({ actuel, onChoisir }: { actuel: string; onChoisir: (style: string, perso?: string) => void }) {
  const [persos, setPersos] = useState<VaisseauPerso[]>([]);
  useEffect(() => {
    void chargerVaisseauxPerso(base).then(setPersos);
  }, []);
  return (
    <div class="univers-filtre">
      {VAISSEAUX_ORIGINE.map((s) => (
        <button key={s} class={actuel === s ? 'puce actif' : 'puce'} onClick={() => onChoisir(s)}>
          🚀 {nomVaisseauOrigine(s)}
        </button>
      ))}
      {persos.map((p) => (
        <button key={p.id} class={actuel === p.id ? 'puce actif' : 'puce'} onClick={() => onChoisir('questerprise', p.id)}>
          🛸 {p.nom}
        </button>
      ))}
    </div>
  );
}

export function ChoixVaisseauEspace({ actuel, onChoisir, onFermer }: { actuel: string; onChoisir: (style: string, perso?: string) => void; onFermer: () => void }) {
  return (
    <div class="carte">
      <p class="meteo-titre">🚀 {t('infini.changerVaisseau')}</p>
      <ListeVaisseaux actuel={actuel} onChoisir={onChoisir} />
      <Bouton discret onClick={onFermer}>
        {t('espace.plusTard')}
      </Bouton>
    </div>
  );
}

/** La carte de l'espace : les systèmes, nos sauts entre eux ; un système touché montre ses planètes. */
export function CarteEspace({ etat, monde, onRetour, onFermer }: { etat: EtatEspace; monde: FabriqueMonde; onRetour: (s: SystemeCarte) => void; onFermer: () => void }) {
  const inf = etat.infini!;
  const ici = systemeCourant(inf);
  const [choisi, setChoisi] = useState<SystemeCarte>(ici);
  const sys = useMemo(() => systemeInfini(choisi, monde), [choisi.id]);
  // Le cadre : tous les systèmes, avec une marge.
  const xs = inf.systemes.map((s) => s.x);
  const ys = inf.systemes.map((s) => s.y);
  const x0 = Math.min(...xs) - 0.8;
  const x1 = Math.max(...xs) + 0.8;
  const y0 = Math.min(...ys) - 0.8;
  const y1 = Math.max(...ys) + 0.8;
  const W = 340;
  const k = Math.min(W / (x1 - x0), 260 / (y1 - y0), 90);
  const Hc = Math.max(160, (y1 - y0) * k);
  const X = (x: number) => (x - x0) * k + (W - (x1 - x0) * k) / 2;
  const Y = (y: number) => (y - y0) * k + (Hc - (y1 - y0) * k) / 2;
  const planetes = sys.corps.filter((c) => !c.parent);
  return (
    <div class="carte carte-espace">
      <p class="meteo-titre">🗺 {t('infini.carte')}</p>
      <svg viewBox={`0 0 ${W} ${Hc}`} class="carte-espace-svg" role="img" aria-label={t('infini.carteAria', { n: inf.systemes.length })}>
        <rect x="0" y="0" width={W} height={Hc} fill="#05060f" rx="8" />
        {inf.systemes.map((s) => {
          const d = s.depuis ? inf.systemes.find((x) => x.id === s.depuis) : undefined;
          return d ? <line key={`l${s.id}`} x1={X(d.x)} y1={Y(d.y)} x2={X(s.x)} y2={Y(s.y)} stroke="#4a5a8a" stroke-width="1.2" stroke-dasharray="3 3" /> : null;
        })}
        {inf.systemes.map((s) => (
          <g key={s.id} onClick={() => setChoisi(s)} style="cursor:pointer">
            <circle cx={X(s.x)} cy={Y(s.y)} r={14} fill="transparent" />
            <circle cx={X(s.x)} cy={Y(s.y)} r={s.id === choisi.id ? 6 : 4.5} fill={`rgb(${s.etoile.join(',')})`} />
            {s.id === ici.id && <circle cx={X(s.x)} cy={Y(s.y)} r={9} fill="none" stroke="#9fe" stroke-width="1.3" />}
            <text x={X(s.x)} y={Y(s.y) + 17} fill="#cfd6ee" font-size="10" text-anchor="middle">
              {s.nom}
            </text>
          </g>
        ))}
      </svg>
      <p class="meteo-titre">
        ✦ {t('infini.systeme', { nom: choisi.nom })}
        {choisi.id === ici.id ? ` · ${t('infini.ici')}` : ''}
      </p>
      <ul class="regles">
        {planetes.map((c) => {
          const e = etatPlanete(etat, c.id);
          return (
            <li key={c.id}>
              {e === 'inconnue' ? `❔ ${t('infini.inconnue')}` : `${c.sorte === 'gazeuse' ? '🪐' : '🌍'} ${c.nom} · ${nomSorte(c)}${e === 'posee' ? ` · 🛬 ${t('infini.posee')}` : ''}`}
            </li>
          );
        })}
      </ul>
      <div class="rangee">
        {choisi.id !== ici.id && <Bouton onClick={() => onRetour(choisi)}>🌀 {t('infini.yRetourner')}</Bouton>}
        <Bouton discret onClick={onFermer}>
          {t('infini.fermer')}
        </Bouton>
      </div>
    </div>
  );
}
