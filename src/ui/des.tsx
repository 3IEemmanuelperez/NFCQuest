// Le plateau de dés : chaque jet roule à l'écran, les critiques brillent, l'historique reste à portée.
import { useEffect, useState } from 'preact/hooks';
import { lancerD20, lancerDegats, lancerFormule, lancerPoignee, type Lancer, type ModeD20 } from '../domaine/des';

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
  try {
    return localStorage.getItem('nfcquest.son') !== 'non';
  } catch {
    return true;
  }
}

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
export function jeterD20(libelle: string, mod: number, degatsAssocies: string[] = []) {
  const l = lancerD20(libelle, mod, etat.mode, Math.random);
  jouer(l, l.critique === 'reussite' && degatsAssocies.length ? { libelle, formules: degatsAssocies } : undefined);
  if (etat.mode !== 'normal') publier({ mode: 'normal' }); // l'Avantage ne vaut que pour un jet
}

export function jeterFormule(libelle: string, formule: string, critique = false) {
  jouer(lancerFormule(libelle, formule, Math.random, critique));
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

/** Ouvre le plateau sans lancer : les dés libres. */
export function ouvrirPlateau() {
  publier({ ouvert: true });
}

function jeterLibre(faces: number) {
  if (faces === 20 && etat.poignee === 1) {
    jouer(lancerD20('d20', 0, etat.mode, Math.random));
    if (etat.mode !== 'normal') publier({ mode: 'normal' });
    return;
  }
  jouer(lancerPoignee(etat.poignee, faces, Math.random));
  publier({ poignee: 1 }); // la poignée se vide après chaque lancer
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
  const d20 = l.des[0]?.faces === 20;
  const classe = ['de-face', d20 ? 'd20' : 'dx', roule ? 'roule' : 'pose', !roule && l.critique ? `crit-${l.critique}` : '']
    .filter(Boolean)
    .join(' ');
  return (
    <div class={classe} aria-live="polite">
      <span>{affiche}</span>
    </div>
  );
}

function DesLibres({ poignee }: { poignee: number }) {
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
        <button key={f} class="choix de-libre" onClick={() => jeterLibre(f)} aria-label={`Lancer ${poignee}d${f}`}>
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

export function PlateauDes() {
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
  if (!e.ouvert || !dernier) {
    return e.historique.length ? (
      <button class="plateau-ferme" onClick={() => publier({ ouvert: true })} aria-label="Ouvrir le plateau de dés">
        dés · {e.historique[0]!.total}
      </button>
    ) : null;
  }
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
      <DesLibres poignee={e.poignee} />
      {e.historique.length > 1 && (
        <ul class="plateau-historique">
          {e.historique.slice(1, 6).map((l) => (
            <li key={l.le}>
              <span>{l.libelle}</span>
              <strong class={l.critique ? `crit-${l.critique}` : ''}>{l.total}</strong>
            </li>
          ))}
        </ul>
      )}
      <label class="case petite">
        <input
          type="checkbox"
          checked={e.son}
          onChange={(ev) => {
            const son = (ev.target as HTMLInputElement).checked;
            try {
              localStorage.setItem('nfcquest.son', son ? 'oui' : 'non');
            } catch {
              /* rien */
            }
            publier({ son });
          }}
        />
        Bruit des dés
      </label>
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
