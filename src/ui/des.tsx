// Le plateau de dés : chaque jet roule à l'écran, les critiques brillent, l'historique reste à portée.
import { useEffect, useState } from 'preact/hooks';
import { tirer4d6 } from '../domaine/heros';
import { lancerD20, lancerDegats, lancerFormule, lancerPoignee, type Lancer, type ModeD20 } from '../domaine/des';
import { OngletSonge } from './songe';
import { abonnerReglages, changerReglage, reglages } from '../domaine/reglages';
import { Oracle } from './oracle';
import { classeCouleur, DessinDe } from './dessinDe';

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
  /** Nombre de dés de la poignée libre. */
  poignee: number;
}

let etat: EtatDes = { historique: [], mode: 'normal', ouvert: false, son: lireSon(), poignee: 1 };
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

function jouer(l: Lancer, critiquePossible?: EtatDes['critiquePossible'], suite?: EtatDes['suite']) {
  publier({
    historique: [l, ...etat.historique].slice(0, 20),
    ouvert: true,
    critiquePossible,
    suite,
  });
  if (etat.son) bruitDeDes(l.des.length);
  if (l.critique) navigator.vibrate?.(l.critique === 'reussite' ? [40, 60, 40] : 120);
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

/** L'attaque d'un héros : le d20, puis ses dégâts proposés juste dessous. */
export function jeterAttaque(libelle: string, mod: number, lignes: { formule: string; type: string }[]) {
  const l = lancerD20(`${libelle} : attaque`, mod, etat.mode, Math.random);
  jouer(l, undefined, lignes.length ? { libelle, lignes, critique: l.critique === 'reussite' } : undefined);
  if (etat.mode !== 'normal') publier({ mode: 'normal' });
}

/** Des dégâts de plusieurs types d'un coup (sans passer par l'attaque). */
export function jeterDegats(libelle: string, lignes: { formule: string; type: string }[], critique = false) {
  jouer(lancerDegats(`${libelle} : dégâts`, lignes, Math.random, critique));
}

/** Une caractéristique tirée à l'ancienne : 4d6, le plus faible est écarté. Renvoie le total. */
export function jeter4d6(libelle: string): number {
  const t = tirer4d6(Math.random);
  jouer({
    libelle: `${libelle} : 4d6, on garde les 3 meilleurs`,
    formule: '4d6 (3 meilleurs)',
    des: t.des.map((valeur, i) => ({ faces: 6, valeur, garde: i !== t.ecarte })),
    mod: 0,
    total: t.total,
    le: Date.now(),
  });
  return t.total;
}

/** Ouvre le plateau sans lancer : les dés libres. */
export function ouvrirPlateau() {
  publier({ ouvert: true });
}

function jeterLibre(faces: number, enLigne: boolean) {
  const ouvert = etat.ouvert;
  if (faces === 20 && etat.poignee === 1) {
    jouer(lancerD20('d20', 0, etat.mode, Math.random));
    if (etat.mode !== 'normal') publier({ mode: 'normal' });
  } else {
    jouer(lancerPoignee(etat.poignee, faces, Math.random));
  }
  // La poignée se vide après chaque lancer ; depuis l'onglet Dés, le plateau flottant reste comme il était.
  publier({ poignee: 1, ...(enLigne ? { ouvert } : {}) });
}

const FACES_LIBRES = [4, 6, 8, 10, 12, 20, 100];

export function jeterRecharge(libelle: string, min: number) {
  const l = lancerFormule(`${libelle} : recharge ${min}–6`, '1d6', Math.random);
  jouer({ ...l, ...(l.total >= min ? { critique: 'reussite' as const } : {}) });
}

// ---------------------------------------------------------------- un peu de bruit (Web Audio, sans fichier)

let audio: AudioContext | undefined;
function bruitDeDes(n: number) {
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

function Face({ l }: { l: Lancer }) {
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

function DesLibres({ poignee, enLigne = false }: { poignee: number; enLigne?: boolean }) {
  return (
    <div class="des-libres">
      <button
        class="choix poignee"
        onClick={() => publier({ poignee: poignee >= 8 ? 1 : poignee + 1 })}
        aria-label={`Nombre de dés : ${poignee}. Toucher pour en ajouter.`}
      >
        ×{poignee}
      </button>
      {FACES_LIBRES.map((f) => (
        <button key={f} class="choix de-libre" onClick={() => jeterLibre(f, enLigne)} aria-label={`Lancer ${poignee}d${f}`}>
          d{f}
        </button>
      ))}
    </div>
  );
}

function Modes({ mode }: { mode: ModeD20 }) {
  return (
    <div class="plateau-actions">
      {(['desavantage', 'normal', 'avantage'] as const).map((m) => (
        <button key={m} class={mode === m ? 'choix actif' : 'choix'} onClick={() => choisirMode(m)}>
          {{ desavantage: 'Désavantage', normal: 'Normal', avantage: 'Avantage' }[m]}
        </button>
      ))}
    </div>
  );
}

/** L'onglet Dés : le plateau posé dans la page, toujours ouvert. */
export function OngletDes({ children }: { children?: preact.ComponentChildren }) {
  const e = useDes();
  const dernier = e.historique[0];
  const [vue, setVue] = useState<'des' | 'oracle' | 'songe'>('des');
  const choixVue = (
    <div class="onglets-haut des-oracle" role="tablist">
      <button role="tab" aria-selected={vue === 'des'} class={vue === 'des' ? 'choix actif' : 'choix'} onClick={() => setVue('des')}>
        ⚄︎ Dés
      </button>
      <button role="tab" aria-selected={vue === 'oracle'} class={vue === 'oracle' ? 'choix actif' : 'choix'} onClick={() => setVue('oracle')}>
        ☉ Oracle
      </button>
      <button role="tab" aria-selected={vue === 'songe'} class={vue === 'songe' ? 'choix actif' : 'choix'} onClick={() => setVue('songe')}>
        ✦ Songe
      </button>
    </div>
  );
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
        <h1>Oracle</h1>
        <Oracle />
      </section>
    );
  }
  return (
    <section class="ecran">
      {choixVue}
      <h1>Dés</h1>
      <p class="contexte">Choisis combien de dés (×1, ×2…), puis le dé. Le d20 seul suit le mode Avantage ou Désavantage.</p>
      <div class="plateau en-ligne">
        <DesLibres poignee={e.poignee} enLigne />
        <Modes mode={e.mode} />
        {dernier && <Resultat e={e} dernier={dernier} />}
        {children}
        <label class="case petite">
        <input
          type="checkbox"
          checked={e.son}
          onChange={(ev) => {
            changerReglage('son', (ev.target as HTMLInputElement).checked);
          }}
        />
        Bruit des dés
      </label>
      </div>
    </section>
  );
}

function Resultat({ e, dernier }: { e: EtatDes; dernier: Lancer }) {
  return (
    <>
      <p class="plateau-libelle">{dernier.libelle}</p>
      <div class="plateau-centre">
        <Face l={dernier} />
        <div class="plateau-detail">
          <p class="plateau-formule">{dernier.formule}</p>
          <p class="plateau-des">
            {dernier.des.map((d, i) => (
              <span key={i} class={d.garde ? 'de-mini' : 'de-mini ecarte'}>
                {d.valeur}
              </span>
            ))}
            {dernier.mod ? <span class="plateau-mod">{dernier.mod > 0 ? `+${dernier.mod}` : `−${-dernier.mod}`}</span> : null}
          </p>
          {dernier.detail && <p class="plateau-formule">{dernier.detail}</p>}
          {dernier.critique === 'reussite' && dernier.des[0]?.faces === 20 && <p class="crit-texte reussite">Coup critique !</p>}
          {dernier.critique === 'echec' && <p class="crit-texte echec">Échec critique…</p>}
        </div>
      </div>
      {e.historique.length > 1 && (
        <ul class="plateau-historique">
          {e.historique.slice(1, 8).map((l) => (
            <li key={l.le}>
              <span>{l.libelle}</span>
              <strong class={l.critique ? `crit-${l.critique}` : ''}>{l.total}</strong>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function PlateauDes({ children }: { children?: preact.ComponentChildren }) {
  const e = useDes();
  const dernier = e.historique[0];
  if (e.ouvert && !dernier) {
    return (
      <div class="plateau" role="dialog" aria-label="Plateau de dés">
        <div class="plateau-tete">
          <span class="plateau-libelle">Dés libres · choisis le nombre, puis le dé</span>
          <button class="plateau-x" onClick={() => publier({ ouvert: false })} aria-label="Fermer le plateau">
            ×
          </button>
        </div>
        <DesLibres poignee={e.poignee} />
        <Modes mode={e.mode} />
      </div>
    );
  }
  // Plateau refermé : le dernier résultat reste lisible sur l'onglet Dés, en bas.
  if (!e.ouvert || !dernier) return null;
  return (
    <div class="plateau" role="dialog" aria-label="Plateau de dés">
      <div class="plateau-tete">
        <span class="plateau-libelle">{dernier.libelle}</span>
        <button class="plateau-x" onClick={() => publier({ ouvert: false })} aria-label="Fermer le plateau">
          ×
        </button>
      </div>
      <div class="plateau-centre">
        <Face l={dernier} />
        <div class="plateau-detail">
          <p class="plateau-formule">{dernier.formule}</p>
          <p class="plateau-des">
            {dernier.des.map((d, i) => (
              <span key={i} class={d.garde ? 'de-mini' : 'de-mini ecarte'}>
                {d.valeur}
              </span>
            ))}
            {dernier.mod ? <span class="plateau-mod">{dernier.mod > 0 ? `+${dernier.mod}` : `−${-dernier.mod}`}</span> : null}
          </p>
          {dernier.detail && <p class="plateau-formule">{dernier.detail}</p>}
          {dernier.critique === 'reussite' && dernier.des[0]?.faces === 20 && <p class="crit-texte reussite">Coup critique !</p>}
          {dernier.critique === 'echec' && <p class="crit-texte echec">Échec critique…</p>}
          {dernier.critique === 'reussite' && dernier.des[0]?.faces === 6 && <p class="crit-texte reussite">Rechargé !</p>}
        </div>
      </div>
      {e.critiquePossible && (
        <div class="plateau-actions">
          {e.critiquePossible.formules.map((f) => (
            <button key={f} class="choix crit" onClick={() => jeterFormule(`${e.critiquePossible!.libelle} : dégâts`, f, true)}>
              Dégâts critiques {f}
            </button>
          ))}
        </div>
      )}
      {children}
      {e.suite && (
        <div class="plateau-actions">
          <button
            class={e.suite.critique ? 'choix crit' : 'choix actif'}
            onClick={() => jeterDegats(e.suite!.libelle, e.suite!.lignes, e.suite!.critique)}
          >
            {e.suite.critique ? 'Dégâts critiques' : 'Dégâts'}
          </button>
        </div>
      )}
      <Modes mode={e.mode} />
      {e.historique.length > 1 && (
        <ul class="plateau-historique">
          {e.historique.slice(1, 3).map((l) => (
            <li key={l.le}>
              <span>{l.libelle}</span>
              <strong class={l.critique ? `crit-${l.critique}` : ''}>{l.total}</strong>
            </li>
          ))}
        </ul>
      )}
    </div>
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
