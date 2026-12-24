// Le plateau de dés : chaque jet roule à l'écran, les critiques brillent, l'historique reste à portée.
import { useEffect, useState } from 'preact/hooks';
import { tirer4d6 } from '../domaine/heros';
import {
  ajouterDe,
  changerNombre,
  formuleComposition,
  lancerComposition,
  lancerD20,
  lancerDegats,
  lancerFormule,
  type Lancer,
  type LigneDes,
  type ModeD20,
} from '../domaine/des';
import { OngletSonge } from './songe';
import { abonnerReglages, changerReglage, reglages } from '../domaine/reglages';
import { Oracle } from './oracle';
import { classeCouleur, DessinDe } from './dessinDe';
import { t } from '../i18n';
import { defilerA } from './grimoireOuvert';
import { useNavigation } from './navigation';
import { auteurCourant, chroniqueOuverte, noter } from '../domaine/chronique';
import { OngletStats } from './statistiques';

// ---------------------------------------------------------------- petit magasin partagé

interface EtatDes {
  historique: Lancer[]; // le plus récent en premier
  mode: ModeD20;
  ouvert: boolean;
  son: boolean;
  /** Dégâts à relancer en critique, proposés après un 20 naturel au toucher. */
  critiquePossible?: { libelle: string; formules: string[] };
  /** Après l'attaque d'un héros : ses dégâts, à un toucher (doublés si le toucher est critique). */
  suite?: { libelle: string; lignes: { formule: string; type: string }[]; critique: boolean };
  /** L'attaque d'un monstre contre la Compagnie (5.1.1) : qui est touché, ou personne. */
  verdict?: { touche: boolean; texte: string };
  /** Les dés libres, ligne par ligne ; la composition reste après le jet. */
  compo: LigneDes[];
  /** Le bonus (ou malus) ajouté au total des dés libres : la règle d'or. */
  bonus: number;
}

const CLE_COMPO = 'nfcquest.des.compo';

function lireCompo(): { compo: LigneDes[]; bonus: number } {
  try {
    const d = JSON.parse(localStorage.getItem(CLE_COMPO) ?? 'null') as { compo?: unknown; bonus?: unknown } | null;
    const compo = Array.isArray(d?.compo)
      ? (d.compo as LigneDes[]).filter((l) => FACES_LIBRES.includes(l?.faces) && Number.isInteger(l?.nombre) && l.nombre > 0 && l.nombre < 100)
      : [];
    const bonus = typeof d?.bonus === 'number' && Number.isInteger(d.bonus) ? Math.max(-99, Math.min(99, d.bonus)) : 0;
    return { compo, bonus };
  } catch {
    return { compo: [], bonus: 0 };
  }
}

function changerCompo(compo: LigneDes[], bonus: number) {
  publier({ compo, bonus });
  try {
    localStorage.setItem(CLE_COMPO, JSON.stringify({ compo, bonus }));
  } catch {
    /* stockage indisponible : la composition vit le temps de la page */
  }
}

const FACES_LIBRES = [4, 6, 8, 10, 12, 20, 100];

let etat: EtatDes = { historique: [], mode: 'normal', ouvert: false, son: lireSon(), ...lireCompo() };
const abonnes = new Set<(e: EtatDes) => void>();

function lireSon(): boolean {
  return reglages().son;
}

// Le bruit se règle ici ou dans la page Réglages : les deux restent d'accord.
abonnerReglages((r) => {
  if (r.son !== etat.son) publier({ son: r.son });
});

function publier(modif: Partial<EtatDes>) {
  etat = { ...etat, ...modif };
  for (const f of abonnes) f(etat);
}

export function useDes(): EtatDes {
  const [e, setE] = useState(etat);
  useEffect(() => {
    abonnes.add(setE);
    return () => {
      abonnes.delete(setE);
    };
  }, []);
  return e;
}

export function choisirMode(mode: ModeD20) {
  publier({ mode });
}

function jouer(l: Lancer, critiquePossible?: EtatDes['critiquePossible'], suite?: EtatDes['suite'], verdict?: EtatDes['verdict']) {
  publier({
    historique: [l, ...etat.historique].slice(0, 20),
    ouvert: true,
    critiquePossible,
    suite,
    verdict,
  });
  if (etat.son) bruitDeDes(l.des.length);
  if (l.critique) navigator.vibrate?.(l.critique === 'reussite' ? [40, 60, 40] : 120);
  // 6.28 : pendant un combat, chaque d20 gardé entre dans la chronique (les Statistiques).
  const d20 = l.des.find((d) => d.faces === 20 && d.garde);
  if (d20 && chroniqueOuverte()) {
    const auteur = auteurCourant(l.libelle);
    noter({ s: 'd20', nat: d20.valeur, total: l.total, ...(auteur ? { auteur } : {}) });
  }
}

/** Un jet de d20 (attaque, test, sauvegarde, initiative) avec le mode Avantage/Désavantage choisi. */
export function jeterD20(libelle: string, mod: number, degatsAssocies: string[] = []): Lancer {
  const l = lancerD20(libelle, mod, etat.mode, Math.random);
  jouer(l, l.critique === 'reussite' && degatsAssocies.length ? { libelle, formules: degatsAssocies } : undefined);
  if (etat.mode !== 'normal') publier({ mode: 'normal' }); // l'Avantage ne vaut que pour un jet
  return l;
}

export function jeterFormule(libelle: string, formule: string, critique = false): Lancer {
  const l = lancerFormule(libelle, formule, Math.random, critique);
  jouer(l);
  return l;
}

/** Une cible possible d'une attaque : un héros et sa CA. */
export interface Cible {
  nom: string;
  ca: number;
}

/**
 * Qui une attaque touche (5.1.1) : chaque cible dont la CA est atteinte. Un 20 naturel touche
 * tout le monde, un 1 naturel personne.
 */
export function touches(l: Lancer, cibles: Cible[]): Cible[] {
  if (l.critique === 'reussite') return cibles;
  if (l.critique === 'echec') return [];
  return cibles.filter((c) => l.total >= c.ca);
}

/**
 * L'attaque d'un héros ou d'un monstre : le d20, puis ses dégâts proposés juste dessous.
 * Avec des cibles (les héros d'un combat), les dégâts ne viennent que si l'une d'elles est touchée,
 * et le plateau dit lesquelles : au joueur de savoir qui est engagé avec le monstre.
 */
export function jeterAttaque(libelle: string, mod: number, lignes: { formule: string; type: string }[], cibles?: Cible[]) {
  const l = lancerD20(t('jet.attaque', { libelle }), mod, etat.mode, Math.random);
  let verdict: EtatDes['verdict'];
  let proposer = lignes.length > 0;
  if (cibles?.length) {
    const tc = touches(l, cibles);
    const liste = (cs: Cible[]) => cs.map((c) => t('jet.cible', { nom: c.nom, ca: c.ca })).join(', ');
    verdict = tc.length
      ? {
          touche: true,
          texte:
            t('jet.touche', { cibles: liste(tc) }) +
            (tc.length < cibles.length ? t('jet.pas', { cibles: liste(cibles.filter((c) => !tc.includes(c))) }) : ''),
        }
      : {
          touche: false,
          texte: t('jet.manque', {
            raison: l.critique === 'echec' ? t('jet.unNaturel') : t('jet.natteintPas', { total: l.total, cibles: liste(cibles) }),
          }),
        };
    proposer = proposer && tc.length > 0;
  }
  jouer(l, undefined, proposer ? { libelle, lignes, critique: l.critique === 'reussite' } : undefined, verdict);
  if (etat.mode !== 'normal') publier({ mode: 'normal' });
}

/** Des dégâts de plusieurs types d'un coup (sans passer par l'attaque). */
export function jeterDegats(libelle: string, lignes: { formule: string; type: string }[], critique = false, soins = false) {
  // 6.18 : un sort de soin se dit « Soins », pas « Dégâts ».
  const l = lancerDegats(soins ? t('jet.soins', { libelle }) : t('jet.degats', { libelle }), lignes, Math.random, critique);
  jouer({ ...l, aAppliquer: true, ...(soins ? { soins: true } : {}) });
}

/** Une caractéristique tirée à l'ancienne : 4d6, le plus faible est écarté. Renvoie le total. */
export function jeter4d6(libelle: string): number {
  const q = tirer4d6(Math.random);
  jouer({
    libelle: t('jet.quatreD6', { libelle }),
    formule: t('jet.quatreD6Formule'),
    des: q.des.map((valeur, i) => ({ faces: 6, valeur, garde: i !== q.ecarte })),
    mod: 0,
    total: q.total,
    le: Date.now(),
    aAppliquer: false,
  });
  return q.total;
}

/** Ouvre le plateau sans lancer : les dés libres. */
export function ouvrirPlateau() {
  publier({ ouvert: true });
}

function jeterCompo(enLigne: boolean) {
  const ouvert = etat.ouvert;
  if (!etat.compo.length) return;
  jouer(lancerComposition(etat.compo, etat.bonus, etat.mode, Math.random));
  if (etat.mode !== 'normal') publier({ mode: 'normal' }); // l'Avantage ne vaut que pour un jet
  // Depuis l'onglet Dés, le plateau flottant reste comme il était.
  if (enLigne) publier({ ouvert });
}

export function jeterRecharge(libelle: string, min: number) {
  const l = lancerFormule(t('jet.recharge', { libelle, min }), '1d6', Math.random);
  jouer({ ...l, ...(l.total >= min ? { critique: 'reussite' as const } : {}) });
}

// ---------------------------------------------------------------- un peu de bruit (Web Audio, sans fichier)

let audio: AudioContext | undefined;
export function bruitDeDes(n: number) {
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    const coups = Math.min(3 + n * 2, 10);
    for (let i = 0; i < coups; i++) {
      const t = t0 + i * 0.07 + Math.random() * 0.03;
      const duree = 0.03;
      const tampon = audio.createBuffer(1, Math.floor(audio.sampleRate * duree), audio.sampleRate);
      const data = tampon.getChannelData(0);
      for (let k = 0; k < data.length; k++) data[k] = (Math.random() * 2 - 1) * (1 - k / data.length) ** 3;
      const src = audio.createBufferSource();
      src.buffer = tampon;
      const filtre = audio.createBiquadFilter();
      filtre.type = 'bandpass';
      filtre.frequency.value = 1800 + Math.random() * 1500;
      const gain = audio.createGain();
      gain.gain.value = 0.35 * (1 - i / coups);
      src.connect(filtre).connect(gain).connect(audio.destination);
      src.start(t);
    }
  } catch {
    /* pas de son : tant pis */
  }
}

// ---------------------------------------------------------------- le plateau

export function Face({ l }: { l: Lancer }) {
  const [roule, setRoule] = useState(true);
  const [affiche, setAffiche] = useState<number>(l.total);
  useEffect(() => {
    setRoule(true);
    const max = l.des[0]?.faces ?? 20;
    const it = setInterval(() => setAffiche(1 + Math.floor(Math.random() * max)), 55);
    const fin = setTimeout(() => {
      clearInterval(it);
      setAffiche(l.total);
      setRoule(false);
    }, 650);
    return () => {
      clearInterval(it);
      clearTimeout(fin);
    };
  }, [l.le]);
  const faces = l.des[0]?.faces ?? 20;
  const classe = ['de-face', classeCouleur(faces), roule ? 'roule' : 'pose', !roule && l.critique ? `crit-${l.critique}` : '']
    .filter(Boolean)
    .join(' ');
  return (
    <div class={classe} aria-live="polite" aria-label={String(affiche)}>
      <DessinDe faces={faces} valeur={affiche} />
    </div>
  );
}

/** Les dés libres : une ligne par sorte de dé (nombre et dé), un bonus, et on lance le tout. */
function DesLibres({ e, enLigne = false }: { e: EtatDes; enLigne?: boolean }) {
  const { compo, bonus } = e;
  const formule = formuleComposition(compo, bonus);
  return (
    <div class="des-libres">
      {compo.length ? (
        <ul class="compo-lignes">
          {compo.map((l, i) => (
            <li key={l.faces} class="compo-ligne">
              <span class={`compo-de de-face ${classeCouleur(l.faces)}`} aria-hidden="true">
                <DessinDe faces={l.faces} valeur={l.faces} />
              </span>
              <span class="compo-nom">d{l.faces}</span>
              <span class="compteur">
                <button class="choix" onClick={() => changerCompo(changerNombre(compo, i, -1), bonus)} aria-label={t('des.moins', { f: l.faces })}>
                  −
                </button>
                <strong aria-label={`${l.nombre} d${l.faces}`}>{l.nombre}</strong>
                <button class="choix" onClick={() => changerCompo(changerNombre(compo, i, 1), bonus)} aria-label={t('des.plus', { f: l.faces })}>
                  +
                </button>
              </span>
              <button class="compo-x" onClick={() => changerCompo(compo.filter((_, j) => j !== i), bonus)} aria-label={t('des.retirer', { f: l.faces })}>
                ×
              </button>
            </li>
          ))}
          <li class="compo-ligne compo-bonus">
            <span class="compo-nom">{t('des.bonus')}</span>
            <span class="compteur">
              <button class="choix" onClick={() => changerCompo(compo, Math.max(-99, bonus - 1))} aria-label={t('des.bonusMoins')}>
                −
              </button>
              <strong>{bonus > 0 ? `+${bonus}` : bonus < 0 ? `−${-bonus}` : '0'}</strong>
              <button class="choix" onClick={() => changerCompo(compo, Math.min(99, bonus + 1))} aria-label={t('des.bonusPlus')}>
                +
              </button>
            </span>
            <span class="compo-x-place" />
          </li>
        </ul>
      ) : (
        <p class="compo-vide">{t('des.vide')}</p>
      )}
      <div class="des-ajout">
        {FACES_LIBRES.map((f) => (
          <button key={f} class="choix de-libre" onClick={() => changerCompo(ajouterDe(compo, f), bonus)} aria-label={t('des.ajouter', { f })}>
            d{f}
          </button>
        ))}
      </div>
      {compo.length > 0 && (
        <div class="compo-actions">
          <button class="choix actif compo-lancer" onClick={() => jeterCompo(enLigne)}>
            {t('des.lancer', { formule })}
          </button>
          <button class="choix compo-vider" onClick={() => changerCompo([], 0)} aria-label={t('des.vider')}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}

/** L'historique : un sablier discret, et la liste par-dessus quand on le touche. */
function Historique({ e }: { e: EtatDes }) {
  const [ouvert, setOuvert] = useState(false);
  if (e.historique.length < 2) return null;
  return (
    <>
      <button class="sablier" onClick={() => setOuvert(true)} aria-label={t('des.historique')} title={t('des.historique')}>
        ⧗
      </button>
      {ouvert && (
        <div class="historique-voile" onClick={() => setOuvert(false)}>
          <div class="historique-panneau" role="dialog" aria-label={t('des.historique')} onClick={(ev) => ev.stopPropagation()}>
            <div class="plateau-tete">
              <span class="plateau-libelle">⧗</span>
              <button class="plateau-x" onClick={() => setOuvert(false)} aria-label={t('des.fermerHistorique')}>
                ×
              </button>
            </div>
            <ul class="plateau-historique">
              {e.historique.map((l) => (
                <li key={l.le}>
                  <span>{l.libelle === t('jet.libres') ? `${l.libelle} · ${l.formule}` : l.libelle}</span>
                  <strong class={l.critique ? `crit-${l.critique}` : ''}>{l.total}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

/** Les dés d'un lancer : ligne par ligne pour les dés libres, sinon en rang. */
function DetailDes({ l }: { l: Lancer }) {
  if (l.parLigne && l.parLigne.length > 1) {
    return (
      <ul class="plateau-lignes">
        {l.parLigne.map((p, i) => (
          <li key={i}>
            <span class="plateau-formule">{p.formule}</span> {p.valeurs.join(' + ')}
            {p.valeurs.length > 1 && <strong> = {p.somme}</strong>}
          </li>
        ))}
        {l.mod ? <li class="plateau-mod">{l.mod > 0 ? `+${l.mod}` : `−${-l.mod}`}</li> : null}
      </ul>
    );
  }
  return (
    <p class="plateau-des">
      {l.des.map((d, i) => (
        <span key={i} class={d.garde ? 'de-mini' : 'de-mini ecarte'}>
          {d.valeur}
        </span>
      ))}
      {l.mod ? <span class="plateau-mod">{l.mod > 0 ? `+${l.mod}` : `−${-l.mod}`}</span> : null}
    </p>
  );
}

function Modes({ mode }: { mode: ModeD20 }) {
  return (
    <div class="plateau-actions">
      {(['desavantage', 'normal', 'avantage'] as const).map((m) => (
        <button key={m} class={mode === m ? 'choix actif' : 'choix'} onClick={() => choisirMode(m)}>
          {t(`des.${m}`)}
        </button>
      ))}
    </div>
  );
}

/** L'onglet Dés : le plateau posé dans la page, toujours ouvert. */
export function OngletDes({
  children,
  suites = false,
  carte,
  carteId,
}: {
  children?: preact.ComponentChildren;
  suites?: boolean;
  /** 6.21 : en mode grimoire, la battlemap du combat, dans un quatrième onglet. */
  carte?: preact.ComponentChildren;
  /** Elle change (choisie, créée) : l'onglet Carte s'ouvre de lui-même. */
  carteId?: string;
}) {
  const e = useDes();
  const dernier = e.historique[0];
  const [vue, setVue] = useState<'des' | 'oracle' | 'songe' | 'carte' | 'stats'>('des');
  const [caches, setCaches] = useState(reglages().modulesCaches);
  useEffect(() => abonnerReglages((r) => setCaches(r.modulesCaches)), []);
  // 6.50 : un bâtiment de la ville ouvre le Songe (des photos), ou son banc de montage (un film).
  const nav = useNavigation();
  useEffect(() => {
    if (!nav.desVue) return;
    setVue(nav.desVue);
    if (nav.banc) setTimeout(() => document.querySelector('.banc-montage')?.scrollIntoView({ block: 'start' }), 400);
  }, [nav.jeton]);
  useEffect(() => {
    if (carte && carteId) setVue('carte');
    else if (!carte && vue === 'carte') setVue('des');
  }, [carteId, Boolean(carte)]);
  // 6.12 : en mode grimoire, un jet lancé d'une fiche s'affiche ici : on revient aux dés, en haut.
  const idJet = dernier?.le;
  useEffect(() => {
    if (!suites || idJet === undefined) return;
    setVue('des');
    defilerA('des', 0);
  }, [idJet]);
  const choixVue = (
    <div class="onglets-haut des-oracle" role="tablist">
      <button role="tab" aria-selected={vue === 'des'} class={vue === 'des' ? 'choix actif' : 'choix'} onClick={() => setVue('des')}>
        {t('des.ongletDes')}
      </button>
      <button role="tab" aria-selected={vue === 'oracle'} class={vue === 'oracle' ? 'choix actif' : 'choix'} onClick={() => setVue('oracle')}>
        {t('des.ongletOracle')}
      </button>
      {/* 6.67 : le Songe (et son banc de montage) se cache en interface épurée, sauf quand on y est. */}
      {(vue === 'songe' || !caches.includes('songe')) && (
        <button role="tab" aria-selected={vue === 'songe'} class={vue === 'songe' ? 'choix actif' : 'choix'} onClick={() => setVue('songe')}>
          {t('des.ongletSonge')}
        </button>
      )}
      <button role="tab" aria-selected={vue === 'stats'} class={vue === 'stats' ? 'choix actif' : 'choix'} onClick={() => setVue('stats')}>
        {t('des.ongletStats')}
      </button>
      {carte && (
        <button role="tab" aria-selected={vue === 'carte'} class={vue === 'carte' ? 'choix actif' : 'choix'} onClick={() => setVue('carte')}>
          {t('des.ongletCarte')}
        </button>
      )}
    </div>
  );
  if (vue === 'carte' && carte) {
    return (
      <section class="ecran ecran-carte">
        {choixVue}
        {carte}
      </section>
    );
  }
  if (vue === 'stats') {
    return (
      <section class="ecran">
        {choixVue}
        <OngletStats />
      </section>
    );
  }
  if (vue === 'songe') {
    return (
      <section class="ecran">
        {choixVue}
        <OngletSonge />
      </section>
    );
  }
  if (vue === 'oracle') {
    return (
      <section class="ecran">
        {choixVue}
        <h1>{t('des.oracle')}</h1>
        <Oracle />
      </section>
    );
  }
  return (
    <section class="ecran">
      {choixVue}
      <h1>{t('des.titre')}</h1>
      <p class="contexte">{t('des.intro')}</p>
      <div class="plateau en-ligne">
        {dernier && <Resultat e={e} dernier={dernier} />}
        {/* 6.12 : en mode grimoire, plus de plateau par-dessus : la suite du jet se joue ici. */}
        {suites && dernier ? <SuitesDuJet e={e}>{children}</SuitesDuJet> : null}
        <DesLibres e={e} enLigne />
        <Modes mode={e.mode} />
        {!(suites && dernier) && children}
        <label class="case petite">
        <input
          type="checkbox"
          checked={e.son}
          onChange={(ev) => {
            changerReglage('son', (ev.target as HTMLInputElement).checked);
          }}
        />
        {t('des.bruit')}
      </label>
      </div>
    </section>
  );
}

function Resultat({ e, dernier }: { e: EtatDes; dernier: Lancer }) {
  return (
    <>
      <div class="plateau-tete">
        <p class="plateau-libelle">{dernier.libelle}</p>
        <Historique e={e} />
      </div>
      <div class="plateau-centre">
        <Face l={dernier} />
        <div class="plateau-detail">
          <p class="plateau-formule">{dernier.formule}</p>
          <DetailDes l={dernier} />
          {dernier.detail && <p class="plateau-formule">{dernier.detail}</p>}
          {dernier.critique === 'reussite' && dernier.des[0]?.faces === 20 && <p class="crit-texte reussite">{t('des.coupCritique')}</p>}
          {dernier.critique === 'echec' && <p class="crit-texte echec">{t('des.echecCritique')}</p>}
        </div>
      </div>
    </>
  );
}

export function PlateauDes({ children }: { children?: preact.ComponentChildren }) {
  const e = useDes();
  const dernier = e.historique[0];
  if (e.ouvert && !dernier) {
    return (
      <div class="plateau" role="dialog" aria-label={t('des.plateau')}>
        <div class="plateau-tete">
          <span class="plateau-libelle">{t('jet.libres')}</span>
          <button class="plateau-x" onClick={() => publier({ ouvert: false })} aria-label={t('des.fermerPlateau')}>
            ×
          </button>
        </div>
        <DesLibres e={e} />
        <Modes mode={e.mode} />
      </div>
    );
  }
  // Plateau refermé : le dernier résultat reste lisible sur l'onglet Dés, en bas.
  if (!e.ouvert || !dernier) return null;
  return (
    <div class="plateau" role="dialog" aria-label={t('des.plateau')}>
      <div class="plateau-tete">
        <span class="plateau-libelle">{dernier.libelle}</span>
        <span class="plateau-tete-droite">
          <Historique e={e} />
          <button class="plateau-x" onClick={() => publier({ ouvert: false })} aria-label={t('des.fermerPlateau')}>
            ×
          </button>
        </span>
      </div>
      <div class="plateau-centre">
        <Face l={dernier} />
        <div class="plateau-detail">
          <p class="plateau-formule">{dernier.formule}</p>
          <DetailDes l={dernier} />
          {dernier.detail && <p class="plateau-formule">{dernier.detail}</p>}
          {dernier.critique === 'reussite' && dernier.des[0]?.faces === 20 && <p class="crit-texte reussite">{t('des.coupCritique')}</p>}
          {dernier.critique === 'echec' && <p class="crit-texte echec">{t('des.echecCritique')}</p>}
          {dernier.critique === 'reussite' && dernier.des[0]?.faces === 6 && <p class="crit-texte reussite">{t('des.recharge')}</p>}
        </div>
      </div>
      <SuitesDuJet e={e}>{children}</SuitesDuJet>
      <Modes mode={e.mode} />
    </div>
  );
}

/** Après un jet : les dégâts critiques possibles, le verdict d'une attaque et ses dégâts à lancer. */
function SuitesDuJet({ e, children }: { e: EtatDes; children?: preact.ComponentChildren }) {
  return (
    <>
      {e.critiquePossible && (
        <div class="plateau-actions">
          {e.critiquePossible.formules.map((f) => (
            <button key={f} class="choix crit" onClick={() => jeterFormule(t('jet.degats', { libelle: e.critiquePossible!.libelle }), f, true)}>
              {t('des.degatsCritiques', { f })}
            </button>
          ))}
        </div>
      )}
      {children}
      {e.verdict && <p class={e.verdict.touche ? 'plateau-verdict touche' : 'plateau-verdict manque'}>{e.verdict.texte}</p>}
      {e.suite && (
        <div class="plateau-actions">
          <button
            class={e.suite.critique ? 'choix crit' : 'choix actif'}
            onClick={() => jeterDegats(e.suite!.libelle, e.suite!.lignes, e.suite!.critique)}
          >
            {e.suite.critique ? t('des.degatsCritiquesSeuls') : t('des.degats')}
          </button>
        </div>
      )}
    </>
  );
}

/** Un nombre qu'on touche pour le lancer. */
export function Jet({
  children,
  onJet,
  titre,
}: {
  children: preact.ComponentChildren;
  onJet: () => void;
  titre: string;
}) {
  return (
    <button class="jet" onClick={onJet} aria-label={titre} title={titre}>
      {children}
    </button>
  );
}
