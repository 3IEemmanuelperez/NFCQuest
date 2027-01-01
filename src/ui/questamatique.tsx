// 6.9 : le Questamatique. Le combat se joue tout seul, une action par écran : le d20 qui roule, le
// détail du jet contre la CA, les dés de dégâts, les PV qui tombent. Lecture (lente, normale, rapide),
// pause, pas à pas ; tu reprends la main sur un héros quand tu veux ; pause quand un héros tombe.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Camp } from '../domaine/arene';
import { campDe } from '../domaine/arene';
import type { Bestiaire } from '../domaine/bestiaire';
import { calculer, type Heros } from '../domaine/heros';
import type { Lancer } from '../domaine/des';
import {
  attaquesDeCreature,
  attaquesDeHeros,
  caDeCreature,
  debout,
  horsCombat,
  jouerTour,
  nouvelEtat,
  passerLaMain,
  pvDe,
  pvMaxDe,
  soinsDeHeros,
  type Acteur,
  type EtatAuto,
  type Evenement,
} from '../domaine/questamatique';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { Bouton } from './commun';
import { signalerHeros } from './compagnie';
import { bruitDeDes, Face, useDes } from './des';
import { Ico } from './icones';
import { combatActuel, ecrirePvCombat, ecrireTour, type Combattant } from './melee';
import { noter, roundChronique } from '../domaine/chronique';
import {
  completerTemps,
  demanderVivant,
  enregistrerCombatVivant,
  illustrer,
  nombreActions,
  noterTemps,
  nouveauCombatVivant,
  retirerPlan,
  vivantDemande,
  type CombatVivant,
} from '../domaine/combatVivant';
import { ChoixMedias, PanneauVivant } from './combatVivant';
import { useReglages } from './reglages';

type Vitesse = 'lent' | 'normal' | 'rapide';
const DELAIS: Record<Vitesse, number> = { lent: 3600, normal: 2200, rapide: 1100 };
const VITESSES: Vitesse[] = ['lent', 'normal', 'rapide'];

/** Les combattants du suivi deviennent des acteurs : leurs attaques, leur CA, leurs PV de l'instant. */
function acteursDu(cs: Combattant[], b: Bestiaire, fiches: Map<string, Heros>, manuels: Set<string>): Acteur[] {
  return cs.flatMap((c): Acteur[] => {
    const camp = campDe(c);
    const h = c.herosId ? fiches.get(c.herosId) : undefined;
    if (c.herosId) {
      if (!h) return [];
      const { attaques, parTour } = attaquesDeHeros(h);
      return [{
        cle: c.cle, nom: c.nom, camp, ca: calculer(h).ca, initiative: c.initiative ?? 0, fiche: h, pv: 0, pvMax: 0,
        attaques, parTour, soins: soinsDeHeros(h), auto: !manuels.has(c.cle), compagnie: c.sorte === 'heros' && camp === 'nous',
      }];
    }
    const cr = c.creatureId ? b.parId.get(c.creatureId) : undefined;
    if (!cr) return [];
    const { attaques, parTour } = attaquesDeCreature(cr);
    return [{
      cle: c.cle, nom: c.nom, camp, ca: caDeCreature(cr), initiative: c.initiative ?? 0, pv: c.pv, pvMax: c.pvMax,
      attaques, parTour, soins: [], auto: !manuels.has(c.cle), compagnie: false,
    }];
  });
}

/** Ce que le Questamatique a changé part sur les fiches et dans le combat, coup après coup. */
async function ecrire(avant: EtatAuto, apres: EtatAuto) {
  const pv: Record<string, number> = {};
  let fiches = false;
  for (const a of apres.acteurs) {
    const v = avant.acteurs.find((x) => x.cle === a.cle);
    if (a.fiche && v?.fiche !== a.fiche) {
      await base.heros.put(a.fiche);
      fiches = true;
    } else if (!a.fiche && v && v.pv !== a.pv) pv[a.cle] = a.pv;
  }
  ecrirePvCombat(pv);
  if (fiches) signalerHeros();
}

/** 6.28 : ce que le Questamatique a joué entre dans la chronique du combat (les Statistiques). */
function chroniquer(evts: Evenement[], e: EtatAuto) {
  const qui = (cle: string) => e.acteurs.find((a) => a.cle === cle);
  for (const ev of evts) {
    if (ev.type === 'round') roundChronique(ev.round);
    else if (ev.type === 'attaque') {
      const a = qui(ev.acteur);
      const c = qui(ev.cible);
      const nat = ev.d20.des.find((d) => d.garde)?.valeur ?? ev.d20.des[0]?.valeur;
      if (nat) noter({ s: 'd20', nat, total: ev.d20.total, touche: ev.touche, ...(a ? { auteur: a.nom } : {}) });
      if (ev.touche && c && ev.pvAvant > ev.pvApres) {
        const bonus = (ev.degats ?? []).reduce((s, l) => s + l.mod, 0);
        noter({
          s: 'coup',
          cible: c.nom,
          campCible: c.camp,
          herosCible: c.compagnie,
          degats: ev.pvAvant - ev.pvApres,
          pvApres: ev.pvApres,
          ...(a ? { auteur: a.nom } : {}),
          ...(bonus ? { bonus } : {}),
          ...(ev.critique ? { critique: true } : {}),
        });
      }
    } else if (ev.type === 'soin' && ev.pvApres > ev.pvAvant) {
      const a = qui(ev.acteur);
      const c = qui(ev.cible);
      if (c) noter({ s: 'soin', cible: c.nom, campCible: c.camp, herosCible: c.compagnie, montant: ev.pvApres - ev.pvAvant, ...(a ? { auteur: a.nom } : {}) });
    }
  }
}

const signe = (n: number) => (n >= 0 ? `+ ${n}` : `− ${-n}`);

/** Le nom d'une arme ou d'un sort tel qu'on le lit (le coup à mains nues, les soins). */
const nomAction = (n: string) => (n === 'mainsNues' ? t('auto.mainsNues') : n === 'soins' ? t('auto.sort.soins') : n === 'mot-de-guerison' ? t('auto.sort.motDeGuerison') : n);

/** 6.9.1 : l'annonce de la fin. En combat libre, pas de Compagnie : le camp gagnant, et qui tient debout. */
export function texteFin(v: Camp | 'personne', libre: boolean, debouts: string[]): string {
  if (v === 'personne') return t('auto.personne');
  if (!libre) return v === 'nous' ? t('auto.victoire') : t('auto.defaite');
  return t('auto.campGagne', { camp: v === 'nous' ? '◆' : '◇', noms: debouts.join(', ') });
}

function Recit({ ev, nom, cle, fin }: { ev: Evenement; nom: (cle: string) => string; cle: number; fin: (v: Camp | 'personne') => string }) {
  const de = (l: Lancer, nat?: number): Lancer => ({ ...l, total: nat ?? l.total, le: cle });
  switch (ev.type) {
    case 'attaque':
      return (
        <div class={`auto-scene ${ev.touche ? (ev.critique ? 'critique' : 'touche') : 'rate'}`}>
          <p class="auto-titre">{t('auto.attaque', { qui: nom(ev.acteur), cible: nom(ev.cible), arme: nomAction(ev.arme) })}</p>
          <div class="auto-des">
            <Face l={de(ev.d20, ev.d20.des[0]!.valeur)} />
          </div>
          <p class="auto-calcul">
            {t('auto.calcul', { de: ev.d20.des[0]!.valeur, mod: signe(ev.d20.mod), total: ev.d20.total, ca: ev.ca })}
            {ev.bonus ? <span class="auto-bonus"> {t('auto.dontBonus', { b: signe(ev.bonus) })}</span> : null}
          </p>
          <p class="auto-verdict">{ev.critique ? t('auto.critique') : ev.touche ? t('auto.touche') : ev.d20.des[0]!.valeur === 1 ? t('auto.unNaturel') : t('auto.rate')}</p>
          {ev.degats && (
            <div class="auto-degats">
              {ev.degats.map((l, i) => (
                <p key={i}>
                  <span class="auto-formule">{l.formule}</span>
                  {l.des.length ? ` : ${l.des.map((d) => `[${d.valeur}]`).join(' ')}${l.mod ? ` ${signe(l.mod)}` : ''}` : ''} = <strong>{l.total}</strong> {l.libelle}
                </p>
              ))}
              <p class="auto-pv">{t('auto.pv', { cible: nom(ev.cible), avant: ev.pvAvant, apres: ev.pvApres, max: ev.pvMax })}</p>
              <div class="barre">
                <div class="barre-pleine pv-barre" style={{ width: `${ev.pvMax ? Math.max(0, (ev.pvApres / ev.pvMax) * 100) : 0}%` }} />
              </div>
            </div>
          )}
        </div>
      );
    case 'soin':
      return (
        <div class="auto-scene soin">
          <p class="auto-titre">{t('auto.soin', { qui: nom(ev.acteur), cible: nom(ev.cible), sort: nomAction(ev.sort) })}</p>
          <p class="auto-degats">
            <span class="auto-formule">{ev.lancer.formule}</span> : {ev.lancer.des.map((d) => `[${d.valeur}]`).join(' ')}
            {ev.lancer.mod ? ` ${signe(ev.lancer.mod)}` : ''} = <strong>{ev.lancer.total}</strong>
          </p>
          <p class="auto-pv">{t('auto.pv', { cible: nom(ev.cible), avant: ev.pvAvant, apres: ev.pvApres, max: ev.pvMax })}</p>
        </div>
      );
    case 'mort':
      return (
        <div class="auto-scene mort">
          <p class="auto-titre">{t('auto.jetMort', { qui: nom(ev.acteur) })}</p>
          <div class="auto-des">
            <Face l={de(ev.d20, ev.d20.des[0]!.valeur)} />
          </div>
          <p class="auto-verdict">
            {ev.issue === 'releve' ? t('auto.releve') : ev.issue === 'stabilise' ? t('auto.stabilise') : ev.issue === 'mort' ? t('auto.meurt') : t('auto.agonie', { s: ev.succes, e: ev.echecs })}
          </p>
        </div>
      );
    case 'tombe':
      return (
        <div class="auto-scene tombe">
          <p class="auto-titre">{ev.mort ? t('auto.tueSurLeCoup', { qui: nom(ev.acteur) }) : ev.compagnie ? t('auto.aTerre', { qui: nom(ev.acteur) }) : t('auto.horsCombat', { qui: nom(ev.acteur) })}</p>
        </div>
      );
    case 'round':
      return (
        <div class="auto-scene round">
          <p class="auto-round">{t('auto.round', { n: ev.round })}</p>
        </div>
      );
    case 'rien':
      return (
        <div class="auto-scene">
          <p class="auto-titre">{t('auto.rien', { qui: nom(ev.acteur) })}</p>
        </div>
      );
    case 'main':
      return (
        <div class="auto-scene main">
          <p class="auto-titre">{t('auto.aToi', { qui: nom(ev.acteur) })}</p>
          <p class="contexte">{t('auto.aToiAide')}</p>
        </div>
      );
    case 'fin':
      return (
        <div class={`auto-scene fin ${ev.vainqueur}`}>
          <p class="auto-round">{fin(ev.vainqueur)}</p>
        </div>
      );
  }
}

/** Une ligne du journal du combat automatique. */
function ligneJournal(ev: Evenement, nom: (cle: string) => string, fin: (v: Camp | 'personne') => string): string | undefined {
  switch (ev.type) {
    case 'attaque':
      return ev.touche
        ? t('auto.j.touche', { qui: nom(ev.acteur), cible: nom(ev.cible), arme: nomAction(ev.arme), total: ev.d20.total, ca: ev.ca, degats: ev.total, crit: ev.critique ? t('auto.j.crit') : '' })
        : t('auto.j.rate', { qui: nom(ev.acteur), cible: nom(ev.cible), arme: nomAction(ev.arme), total: ev.d20.total, ca: ev.ca });
    case 'soin':
      return t('auto.j.soin', { qui: nom(ev.acteur), cible: nom(ev.cible), n: ev.lancer.total });
    case 'mort':
      return t('auto.j.mort', { qui: nom(ev.acteur), de: ev.d20.des[0]!.valeur, s: ev.succes, e: ev.echecs });
    case 'tombe':
      return ev.compagnie ? t('auto.aTerre', { qui: nom(ev.acteur) }) : t('auto.horsCombat', { qui: nom(ev.acteur) });
    case 'round':
      return t('auto.round', { n: ev.round });
    case 'fin':
      return fin(ev.vainqueur);
    default:
      return undefined;
  }
}

export function Questamatique({
  cs,
  b,
  fiches,
  libre = false,
  onFermer,
  onTerminer,
}: {
  cs: Combattant[];
  b: Bestiaire;
  fiches: Map<string, Heros>;
  /** 6.9.1 : un combat libre (camp ◆ contre camp ◇) : pas de Compagnie, rien n'est noté. */
  libre?: boolean;
  onFermer: () => void;
  onTerminer: (noter: boolean) => void;
}) {
  const des = useDes();
  const [manuels, setManuels] = useState<Set<string>>(new Set());
  const [bonus, setBonus] = useState<Record<Camp, number>>({ nous: 0, eux: 0 });
  const [vitesse, setVitesse] = useState<Vitesse>('normal');
  const [etat, setEtat] = useState<EtatAuto>();
  const [scene, setScene] = useState<{ ev: Evenement; n: number }>();
  const [file, setFile] = useState<Evenement[]>([]);
  const [journal, setJournal] = useState<string[]>([]);
  const [lecture, setLecture] = useState(true);
  /** Une pause demandée par le combat : un héros à terre, ton tour, la fin ; 6.53 : une action à illustrer. */
  const [arret, setArret] = useState<'tombe' | 'main' | 'fin' | 'media'>();
  /** 6.53 : le combat vivant (la case), ce qu'il a gardé, et s'il finit seul (sans plus s'arrêter). */
  const [vivantCoche, setVivant] = useState(vivantDemande);
  // 6.56 : le combat vivant est en Bêta : sans elle, ni la case, ni le combat vivant.
  const beta = useReglages().beta;
  const vivant = beta && vivantCoche;
  const cv = useRef<CombatVivant | undefined>(undefined);
  const [, setRevCv] = useState(0);
  const [sansPause, setSansPause] = useState(false);
  const [choix, setChoix] = useState(false);
  const majCv = (f: (c: CombatVivant) => CombatVivant) => {
    if (!cv.current) return;
    cv.current = f(cv.current);
    setRevCv((r) => r + 1);
    // Gardé à chaque pas : rien ne se perd si l'app se ferme en plein combat.
    if (nombreActions(cv.current)) void enregistrerCombatVivant(base, cv.current);
  };
  const compteur = useRef(0);
  const noms = useRef(new Map<string, string>());

  const nom = (cle: string) => noms.current.get(cle) ?? '…';
  const fin = (v: Camp | 'personne') =>
    texteFin(v, libre, (etat?.acteurs ?? []).filter((a) => a.camp === v && debout(a)).map((a) => a.nom));

  const lancer = () => {
    // L'initiative : celle du suivi, sinon on la lance ici.
    const avecInit = cs.map((c) => {
      if (c.initiative !== undefined) return c;
      const h = c.herosId ? fiches.get(c.herosId) : undefined;
      const mod = h ? calculer(h).initiative : (b.parId.get(c.creatureId ?? '')?.initiative.mod ?? 0);
      return { ...c, initiative: 1 + Math.floor(Math.random() * 20) + mod };
    });
    const acteurs = acteursDu(avecInit, b, fiches, manuels);
    for (const a of acteurs) noms.current.set(a.cle, a.nom);
    const e = nouvelEtat(acteurs, bonus);
    if (vivant) {
      const d = new Date();
      cv.current = nouveauCombatVivant(t('vivant.nom', { date: `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` }), d);
      demanderVivant(false);
    }
    setEtat(e);
    setFile([{ type: 'round', round: 1 }]);
    setJournal([]);
    setLecture(true);
  };

  /** Relire les PV de l'instant (ce que tu as joué toi-même entre deux tours). */
  const relire = async (e: EtatAuto): Promise<EtatAuto> => {
    const parCle = new Map(combatActuel().map((c) => [c.cle, c]));
    const acteurs = await Promise.all(
      e.acteurs.map(async (a) => {
        if (a.fiche) {
          const f = await base.heros.get(a.fiche.id);
          return f ? { ...a, fiche: f } : a;
        }
        const c = parCle.get(a.cle);
        return c ? { ...a, pv: c.pv } : a;
      }),
    );
    return { ...e, acteurs };
  };

  /** Faire avancer le combat d'un événement : la file d'abord, sinon le tour suivant. */
  const avancer = async () => {
    if (!etat || (etat.fin && !file.length)) return;
    let f = file;
    let e = etat;
    // Ceux qui ne jouent plus passent sans rien dire : on joue jusqu'à ce qu'il se passe quelque chose.
    for (let garde = 0; !f.length && !e.fin && garde <= e.acteurs.length; garde++) {
      const r = jouerTour(e, Math.random);
      chroniquer(r.evts, r.etat);
      await ecrire(e, r.etat);
      e = r.etat;
      f = r.evts;
    }
    if (e !== etat) {
      setEtat(e);
      // Le suivi garde le tour : si tu arrêtes, tu reprends là.
      const qui = e.acteurs[e.i];
      if (qui && !e.fin) ecrireTour(e.round, qui.cle);
    }
    const [ev, ...reste] = f;
    setFile(reste);
    if (!ev) return;
    compteur.current++;
    setScene({ ev, n: compteur.current });
    const ligne = ligneJournal(ev, nom, (v) => texteFin(v, libre, e.acteurs.filter((a) => a.camp === v && debout(a)).map((a) => a.nom)));
    if (ligne) setJournal((j) => [ligne, ...j].slice(0, 80));
    // 6.53 : le combat vivant garde chaque temps ; après une action (et sa chute s'il y en a une), il s'arrête.
    let pauseVivante = false;
    if (cv.current) {
      if (ev.type === 'attaque' || ev.type === 'soin' || ev.type === 'mort' || ev.type === 'rien') majCv((c) => noterTemps(c, 'action', ligne ?? t('auto.rien', { qui: nom(ev.acteur) })));
      else if (ev.type === 'tombe' && ligne) majCv((c) => completerTemps(c, ligne));
      else if ((ev.type === 'round' || ev.type === 'fin') && ligne) majCv((c) => noterTemps(c, ev.type === 'round' ? 'round' : 'fin', ligne));
      pauseVivante = !sansPause && ['attaque', 'soin', 'mort', 'rien', 'tombe'].includes(ev.type) && reste[0]?.type !== 'tombe';
    }
    if ((ev.type === 'attaque' || ev.type === 'mort') && des.son) bruitDeDes(ev.type === 'attaque' && ev.degats ? 1 + ev.degats.reduce((s, l) => s + l.des.length, 0) : 1);
    // 6.126.1 : « Que fait la Compagnie ? » seulement s'il reste quelqu'un debout de notre côté : un héros seul
    // qui tombe ne laisse personne à qui demander (le combat suit son cours, jusqu'à sa fin).
    const groupe = ev.type === 'tombe' && ev.compagnie && e.acteurs.some((a) => a.camp === 'nous' && debout(a) && !horsCombat(a));
    if (groupe) setArret('tombe');
    if (ev.type === 'main') setArret('main');
    if (ev.type === 'fin') setArret('fin');
    if (pauseVivante && !groupe) setArret('media');
  };

  // La lecture : un événement après l'autre, au rythme choisi ; elle s'arrête aux pauses.
  useEffect(() => {
    if (!etat || !lecture || arret) return;
    const d = scene?.ev.type === 'round' ? DELAIS[vitesse] * 0.5 : DELAIS[vitesse];
    const id = setTimeout(() => void avancer(), scene ? d : 300);
    return () => clearTimeout(id);
  }, [etat, lecture, arret, scene?.n, vitesse, file.length]);

  const continuer = async () => {
    if (!etat) return;
    if (arret === 'main') {
      const e = await relire(etat);
      const r = passerLaMain(e);
      chroniquer(r.evts, r.etat);
      setEtat(r.etat);
      setFile(r.evts);
    } else if (arret === 'tombe') setEtat(await relire(etat));
    setArret(undefined);
  };

  // ---------------------------------------------------------------- avant le combat
  if (!etat) {
    const vivants = cs.filter((c) => (c.herosId ? fiches.has(c.herosId) : c.pv > 0));
    // Il faut quelqu'un de chaque côté : en combat libre, « ⇄ » passe un combattant dans l'autre camp.
    const deuxCamps = vivants.some((c) => campDe(c) === 'nous') && vivants.some((c) => campDe(c) === 'eux');
    return (
      <div class="questamatique" role="dialog" aria-modal="true" aria-label={t('auto.titre')}>
        <div class="auto-cadre">
          <h1>
            <Ico n="combat" /> {t('auto.titre')}
          </h1>
          <p class="contexte">{t(libre ? 'auto.introLibre' : 'auto.intro')}</p>
          <p class="champ-titre">{t('auto.quiJoue')}</p>
          {vivants.map((c) => {
            const auto = !manuels.has(c.cle);
            return (
              <label key={c.cle} class="case">
                <input
                  type="checkbox"
                  checked={auto}
                  onChange={() => {
                    const m = new Set(manuels);
                    if (auto) m.add(c.cle);
                    else m.delete(c.cle);
                    setManuels(m);
                  }}
                />
                {c.nom} {campDe(c) === 'nous' ? '◆' : '◇'} — {auto ? t('auto.joueSeul') : t('auto.tuLeJoues')}
              </label>
            );
          })}
          <p class="champ-titre">{t('auto.bonus')}</p>
          {(['nous', 'eux'] as Camp[]).map((camp) => (
            <div key={camp} class="auto-bonus-ligne">
              <span class="auto-bonus-camp">{libre ? t('auto.campLibre', { camp: camp === 'nous' ? '◆' : '◇' }) : camp === 'nous' ? t('auto.campNous') : t('auto.campEux')}</span>
              <button class="choix" onClick={() => setBonus({ ...bonus, [camp]: Math.max(-5, bonus[camp] - 1) })} aria-label={t('auto.moins')}>
                −
              </button>
              <strong>{signe(bonus[camp])}</strong>
              <button class="choix" onClick={() => setBonus({ ...bonus, [camp]: Math.min(5, bonus[camp] + 1) })} aria-label={t('auto.plus')}>
                +
              </button>
            </div>
          ))}
          <p class="champ-titre">{t('auto.vitesse')}</p>
          <div class="rangee">
            {VITESSES.map((v) => (
              <button key={v} class={vitesse === v ? 'puce actif' : 'puce'} onClick={() => setVitesse(v)}>
                {t(`auto.vitesse.${v}`)}
              </button>
            ))}
          </div>
          {beta && (
            <label class="case cv-case">
              <input
                type="checkbox"
                checked={vivant}
                onChange={() => {
                  demanderVivant(!vivant);
                  setVivant(!vivant);
                }}
              />
              {t('vivant.case')}
            </label>
          )}
          {!deuxCamps && <p class="carte info">{t('auto.unSeulCamp')}</p>}
          <div class="rangee">
            <Bouton icone="combat" onClick={lancer} desactive={!deuxCamps}>
              {t('auto.lancer')}
            </Bouton>
            <Bouton discret icone="retour" onClick={onFermer}>
              {t('auto.retour')}
            </Bouton>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- le combat
  return (
    <div class="questamatique" role="dialog" aria-modal="true" aria-label={t('auto.titre')}>
      <div class="auto-cadre">
        <p class="auto-entete">
          <span>{t('auto.round', { n: etat.round })}</span>
          {(bonus.nous || bonus.eux) ? <span class="auto-bonus">◆ {signe(bonus.nous)} · ◇ {signe(bonus.eux)}</span> : null}
        </p>
        <div class="auto-ecran" aria-live="polite">
          {scene ? <Recit ev={scene.ev} nom={nom} cle={scene.n} fin={fin} /> : <p class="contexte">…</p>}
        </div>

        {cv.current && (arret === 'media' || arret === 'tombe' || arret === 'fin') && (
          <PanneauVivant cv={cv.current} onPoser={() => setChoix(true)} onRetirer={(tid, pid) => majCv((c) => retirerPlan(c, tid, pid))} onMaj={majCv} />
        )}
        {arret === 'media' && (
          <div class="rangee cv-suite">
            <Bouton icone="suivant" onClick={() => setArret(undefined)}>
              {t('vivant.continuer')}
            </Bouton>
            <Bouton
              discret
              onClick={() => {
                setSansPause(true);
                setArret(undefined);
              }}
            >
              {t('vivant.finirSeul')}
            </Bouton>
          </div>
        )}
        {arret === 'fin' && cv.current && nombreActions(cv.current) > 0 && <p class="contexte cv-garde">{t('vivant.garde')}</p>}
        {arret === 'tombe' && (
          <div class="carte info">
            <p>{t('auto.pauseTombe')}</p>
            <div class="rangee">
              <Bouton onClick={() => void continuer()}>{t('auto.continuer')}</Bouton>
              <Bouton discret onClick={onFermer}>{t('auto.reprendre')}</Bouton>
              <Bouton discret onClick={() => onTerminer(false)}>{t('auto.fuir')}</Bouton>
            </div>
          </div>
        )}
        {arret === 'main' && (
          <div class="carte info">
            <div class="rangee">
              <Bouton onClick={() => void continuer()}>{t('auto.jaiJoue')}</Bouton>
              <Bouton discret onClick={onFermer}>{t('auto.allerJouer')}</Bouton>
            </div>
          </div>
        )}
        {arret === 'fin' && (
          <div class="rangee">
            <Bouton icone="valider" onClick={() => onTerminer(true)}>{libre ? t('auto.terminerLibre') : t('auto.noter')}</Bouton>
            <Bouton discret onClick={onFermer}>{t('auto.fermer')}</Bouton>
          </div>
        )}
        {!arret && (
          <>
            <div class="auto-commandes">
              <Bouton discret icone={lecture ? 'pause' : 'reprendre'} onClick={() => setLecture(!lecture)}>
                {lecture ? t('auto.pause') : t('auto.lecture')}
              </Bouton>
              <Bouton discret icone="suivant" onClick={() => void avancer()}>
                {t('auto.suivant')}
              </Bouton>
            </div>
            <div class="rangee auto-vitesses" role="group" aria-label={t('auto.vitesse')}>
              {VITESSES.map((v) => (
                <button key={v} class={vitesse === v ? 'puce actif' : 'puce'} onClick={() => setVitesse(v)}>
                  {t(`auto.vitesse.${v}`)}
                </button>
              ))}
            </div>
          </>
        )}

        <div class="auto-equipes">
          {[...etat.acteurs.filter((a) => a.camp === 'nous'), ...etat.acteurs.filter((a) => a.camp === 'eux')].map((a) => {
            const pv = pvDe(a);
            const max = pvMaxDe(a);
            return (
              <div key={a.cle} class={`auto-combattant ${a.camp} ${horsCombat(a) ? 'ko' : !debout(a) ? 'a-terre' : ''} ${etat.acteurs[etat.i]?.cle === a.cle && !etat.fin ? 'a-son-tour' : ''}`}>
                <span class="auto-nom">
                  {a.camp === 'nous' ? '◆' : '◇'} {a.nom}
                  {!a.auto && <span class="auto-main"> {t('auto.main')}</span>}
                </span>
                <span class="auto-pvs">{pv}/{max}</span>
                <div class="barre">
                  <div class="barre-pleine pv-barre" style={{ width: `${max ? Math.max(0, (pv / max) * 100) : 0}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {!arret && (
          <button class="lien-discret" onClick={onFermer}>
            {t('auto.reprendre')}
          </button>
        )}
        {choix && (
          <ChoixMedias
            fiches={new Set(cs.flatMap((c) => [...(c.herosId ? [`heros:${c.herosId}`] : []), ...(c.creatureId ? [`creature:${c.creatureId}`] : [])]))}
            onFini={(l) => {
              majCv((c) => illustrer(c, l));
              setChoix(false);
            }}
          />
        )}
        {journal.length > 0 && (
          <details class="auto-journal">
            <summary>{t('auto.journal')}</summary>
            <ol>
              {journal.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ol>
          </details>
        )}
      </div>
    </div>
  );
}
