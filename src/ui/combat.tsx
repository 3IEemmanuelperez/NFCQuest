// Badge Combat : le journal d'un combat joué (adversaires, issue, XP, PV, ressources).
import { useEffect, useState } from 'preact/hooks';
import {
  formatXp,
  FPS,
  ISSUES,
  issueDonneXp,
  libelleFp,
  NOTE_FP0,
  nomIssue,
  palierDuNiveau,
  xpCalcules,
  type Fp,
  type GroupeAdversaires,
  type Issue,
  type Progression,
} from '../domaine/combat';
import {
  accorderXpBonus,
  combatDeLEntree,
  lireBourse,
  contexteRencontre,
  lireEtat,
  noterCombat,
  progressionHeros,
  type ResultatCombat,
} from '../domaine/jeu';
import { libelleMeteo } from '../domaine/meteo';
import { NOMS_MOMENTS, type Id } from '../domaine/types';
import { nomTerrain } from '../domaine/voyage';
import { base } from '../donnees/base';
import { libelleBourse } from '../domaine/trouvailles';
import { Bouton } from './commun';
import { EcranEntree } from './EcranEntree';

export function EcranCombat({ entreeId, onTermine }: { entreeId: Id; onTermine: () => void }) {
  const [resultat, setResultat] = useState<ResultatCombat>();
  const [edition, setEdition] = useState(true);
  const [version, setVersion] = useState(0);
  return (
    <EcranEntree
      entreeId={entreeId}
      rafraichir={version}
      invite="Le récit du combat (facultatif)"
      avant={
        edition ? (
          <FormCombat
            entreeId={entreeId}
            onNote={(r) => {
              setResultat(r);
              setEdition(false);
              setVersion((v) => v + 1);
            }}
          />
        ) : resultat ? (
          <BilanCombat resultat={resultat} onCorriger={() => setEdition(true)} />
        ) : null
      }
      onTermine={onTermine}
    />
  );
}

function FormCombat({ entreeId, onNote }: { entreeId: Id; onNote: (r: ResultatCombat) => void }) {
  const [ou, setOu] = useState('');
  const [groupes, setGroupes] = useState<GroupeAdversaires[]>([{ nom: '', fp: '1/4', nombre: 1 }]);
  const [issue, setIssue] = useState<Issue>('victoire');
  const [xpManuel, setXpManuel] = useState<string>();
  const [pv, setPv] = useState('');
  const [ressources, setRessources] = useState('');

  useEffect(() => {
    (async () => {
      const ctx = await contexteRencontre(base);
      const { journee } = await lireEtat(base);
      const entree = await base.entrees.get(entreeId);
      const morceaux = [
        ctx.lieu ? `À ${ctx.lieu.nom}` : ctx.terrain ? `En chemin (${nomTerrain(ctx.terrain)})` : undefined,
        entree ? NOMS_MOMENTS[entree.contexte.moment] : journee ? NOMS_MOMENTS[journee.moment] : undefined,
        journee?.meteo ? libelleMeteo(journee.meteo) : undefined,
      ];
      setOu(morceaux.filter(Boolean).join(' · '));
      // Combat déjà noté (correction) : on reprend la saisie.
      const c = await combatDeLEntree(base, entreeId);
      if (c) {
        setGroupes(c.adversaires.length ? c.adversaires : [{ nom: '', fp: '1/4', nombre: 1 }]);
        setIssue(c.issue);
        setXpManuel(String(c.xp));
        setPv(c.pvPerdus ? String(c.pvPerdus) : '');
        setRessources(c.ressources ?? '');
      }
    })();
  }, []);

  const calcules = xpCalcules(groupes, issue);
  const xp = xpManuel !== undefined ? Number(xpManuel) || 0 : calcules;
  const maj = (i: number, g: Partial<GroupeAdversaires>) =>
    setGroupes((gs) => gs.map((x, k) => (k === i ? { ...x, ...g } : x)));

  const noter = async () =>
    onNote(
      await noterCombat(base, entreeId, {
        adversaires: groupes,
        issue,
        xp,
        ...(Number(pv) > 0 ? { pvPerdus: Number(pv) } : {}),
        ...(ressources.trim() ? { ressources } : {}),
      }),
    );

  return (
    <div class="carte combat">
      {ou && <p class="contexte">{ou}</p>}
      <h2>Adversaires</h2>
      {groupes.map((g, i) => (
        <div class="groupe" key={i}>
          <div class="compteur">
            <button class="choix" onClick={() => maj(i, { nombre: Math.max(0, g.nombre - 1) })} aria-label="Un de moins">
              −
            </button>
            <span>{g.nombre}</span>
            <button class="choix" onClick={() => maj(i, { nombre: g.nombre + 1 })} aria-label="Un de plus">
              +
            </button>
          </div>
          <input
            class="saisie"
            placeholder="Qui ? (gobelins, loup…)"
            value={g.nom}
            onInput={(e) => maj(i, { nom: (e.target as HTMLInputElement).value })}
          />
          <select
            class="saisie fp"
            value={g.fp}
            onChange={(e) => maj(i, { fp: (e.target as HTMLSelectElement).value as Fp })}
          >
            {FPS.map((f) => (
              <option key={f} value={f}>
                FP {libelleFp(f)}
              </option>
            ))}
          </select>
        </div>
      ))}
      <Bouton discret onClick={() => setGroupes((gs) => [...gs, { nom: '', fp: '1/4', nombre: 1 }])}>
        + Un autre groupe
      </Bouton>
      {groupes.some((g) => g.fp === '0') && <p class="contexte">{NOTE_FP0}</p>}

      <h2>Issue</h2>
      <div class="grille-choix">
        {ISSUES.map((i) => (
          <button key={i} class={i === issue ? 'choix actif' : 'choix'} onClick={() => setIssue(i)}>
            {nomIssue(i)}
          </button>
        ))}
      </div>

      <label class="champ">
        XP gagnés {xpManuel === undefined ? `(calculés : ${formatXp(calcules)})` : '(ajustés à la main)'}
        <input
          class="saisie"
          inputMode="numeric"
          value={String(xp)}
          onInput={(e) => setXpManuel((e.target as HTMLInputElement).value.replace(/\D/g, ''))}
        />
      </label>
      {!issueDonneXp(issue) && xpManuel === undefined && (
        <p class="contexte">Pas d'XP quand les adversaires ne sont pas vaincus ; tu peux en accorder quand même.</p>
      )}
      <div class="rangee">
        <label class="champ">
          PV perdus
          <input
            class="saisie"
            inputMode="numeric"
            value={pv}
            onInput={(e) => setPv((e.target as HTMLInputElement).value.replace(/\D/g, ''))}
          />
        </label>
      </div>
      <input
        class="saisie"
        placeholder="Ressources dépensées (sorts, potions, flèches…)"
        value={ressources}
        onInput={(e) => setRessources((e.target as HTMLInputElement).value)}
      />
      <Bouton onClick={noter}>Noter le combat</Bouton>
    </div>
  );
}

function BilanCombat({ resultat, onCorriger }: { resultat: ResultatCombat; onCorriger: () => void }) {
  const { combat, avant, apres } = resultat;
  const monte = apres.niveau > avant.niveau;
  return (
    <div class="carte combat">
      <p class="meteo-titre">{nomIssue(combat.issue)[0]!.toUpperCase() + nomIssue(combat.issue).slice(1)}</p>
      <p class="contexte">
        {formatXp(combat.xp)} XP
        {combat.pvPerdus ? ` · ${combat.pvPerdus} PV perdus` : ''}
        {combat.ressources ? ` · ${combat.ressources}` : ''}
      </p>
      {monte && <p class="niveau">Niveau {apres.niveau} atteint !</p>}
      <JaugeXp p={apres} />
      <Bouton discret onClick={onCorriger}>
        Corriger
      </Bouton>
    </div>
  );
}

export function JaugeXp({ p }: { p: Progression }) {
  const debut = palierDuNiveau(p.niveau);
  const fin = p.prochainPalier;
  const ratio = fin === undefined ? 1 : (p.xp - debut) / (fin - debut);
  return (
    <div class="jauge-xp">
      <p>
        <strong>Niveau {p.niveau}</strong> · {formatXp(p.xp)} XP
        {p.manque !== undefined ? ` · encore ${formatXp(p.manque)} avant le niveau ${p.niveau + 1}` : ' · niveau maximal'}
      </p>
      <div class="barre" role="progressbar" aria-valuenow={Math.round(ratio * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div class="barre-pleine" style={{ width: `${Math.round(ratio * 100)}%` }} />
      </div>
    </div>
  );
}

/** Sur l'accueil : la jauge du héros et les XP bonus que le joueur s'accorde. */
export function CarteHeros({ onChange }: { onChange?: () => void }) {
  const [p, setP] = useState<Progression>();
  const [bonus, setBonus] = useState(false);
  const [montant, setMontant] = useState('');
  const [raison, setRaison] = useState('');
  const [bourse, setBourse] = useState('');
  useEffect(() => {
    progressionHeros(base).then(setP);
    lireBourse(base).then((b) => setBourse(libelleBourse(b)));
  }, []);
  if (!p) return null;
  return (
    <div class="carte heros">
      <JaugeXp p={p} />
      <p class="contexte">Bourse : {bourse}</p>
      {bonus ? (
        <>
          <div class="rangee">
            <input
              class="saisie"
              inputMode="numeric"
              placeholder="XP"
              value={montant}
              onInput={(e) => setMontant((e.target as HTMLInputElement).value.replace(/\D/g, ''))}
            />
            <input
              class="saisie"
              placeholder="Pour quel exploit ?"
              value={raison}
              onInput={(e) => setRaison((e.target as HTMLInputElement).value)}
            />
          </div>
          <Bouton
            desactive={!(Number(montant) > 0)}
            onClick={async () => {
              setP(await accorderXpBonus(base, Number(montant), raison));
              setBonus(false);
              setMontant('');
              setRaison('');
              onChange?.();
            }}
          >
            Accorder
          </Bouton>
        </>
      ) : (
        <Bouton discret onClick={() => setBonus(true)}>
          + XP bonus
        </Bouton>
      )}
    </div>
  );
}
