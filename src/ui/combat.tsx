// Badge Combat : le journal d'un combat joué (adversaires, issue, XP, PV, ressources).
import { useEffect, useState } from 'preact/hooks';
import {
  formatXp,
  FPS,
  ISSUES,
  issueDonneXp,
  libelleAdversaires,
  libelleFp,
  nomIssue,
  noteFp0,
  palierDuNiveau,
  xpCalcules,
  type Fp,
  type GroupeAdversaires,
  type Issue,
  type Combat,
  type Progression,
} from '../domaine/combat';
import { herosPresents, listerAntagonistes, listerHeros, xpDesHeros } from '../domaine/compagnie';
import { chercher, cle, type Bestiaire, type Creature } from '../domaine/bestiaire';
import { chargerBestiaireComplet } from '../domaine/univers';
import { calculer, progressionDuHeros, type Heros } from '../domaine/heros';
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
import { enregistrerCombatVivant, vivanterCombat } from '../domaine/combatVivant';
import { NOMS_MOMENTS, type Id } from '../domaine/types';
import { nomTerrain } from '../domaine/voyage';
import { base } from '../donnees/base';
import { libelleBourse } from '../domaine/trouvailles';
import { Bouton } from './commun';
import { allerA } from './navigation';
import { useReglages } from './reglages';
import { EcranEntree } from './EcranEntree';
import { RencontreDuCombat } from './aventureJeu';
import { t } from '../i18n';

export function EcranCombat({ entreeId, onTermine }: { entreeId: Id; onTermine: () => void }) {
  const [resultat, setResultat] = useState<ResultatCombat>();
  const [edition, setEdition] = useState(true);
  const [version, setVersion] = useState(0);
  return (
    <EcranEntree
      entreeId={entreeId}
      rafraichir={version}
      invite={t('combat.invite')}
      avant={
        edition ? (
          <>
          <RencontreDuCombat />
          <FormCombat
            entreeId={entreeId}
            onNote={(r) => {
              setResultat(r);
              setEdition(false);
              setVersion((v) => v + 1);
            }}
          />
          <VivanterCombat entreeId={entreeId} version={version} />
          </>
        ) : resultat ? (
          <>
            <BilanCombat resultat={resultat} onCorriger={() => setEdition(true)} />
            <VivanterCombat entreeId={entreeId} version={version} />
          </>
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
  const [compagnie, setCompagnie] = useState<Heros[]>([]);
  const [bestiaire, setBestiaire] = useState<Bestiaire>();
  const [presents, setPresents] = useState<string[]>([]);
  const [antagonistes, setAntagonistes] = useState<Heros[]>([]);

  useEffect(() => {
    chargerBestiaireComplet(base).then(setBestiaire);
    listerAntagonistes(base).then(setAntagonistes);
    (async () => {
      const actifs = (await listerHeros(base)).filter((h) => h.actif);
      setCompagnie(actifs);
      setPresents((await herosPresents(base)).map((h) => h.id));
      const ctx = await contexteRencontre(base);
      const { journee } = await lireEtat(base);
      const entree = await base.entrees.get(entreeId);
      const morceaux = [
        ctx.lieu ? t('combat.a', { nom: ctx.lieu.nom }) : ctx.terrain ? t('rencontre.enChemin', { terrain: nomTerrain(ctx.terrain) }) : undefined,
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
        if (c.herosIds) setPresents(c.herosIds);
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
        ...(compagnie.length ? { herosIds: presents } : {}),
      }),
    );

  return (
    <div class="carte combat">
      {ou && <p class="contexte">{ou}</p>}
      <h2>{t('combat.adversaires')}</h2>
      {groupes.map((g, i) => (
        <div class="groupe" key={i}>
          <div class="compteur">
            <button class="choix" onClick={() => maj(i, { nombre: Math.max(0, g.nombre - 1) })} aria-label={t('combat.unDeMoins')}>
              −
            </button>
            <span>{g.nombre}</span>
            <button class="choix" onClick={() => maj(i, { nombre: g.nombre + 1 })} aria-label={t('combat.unDePlus')}>
              +
            </button>
          </div>
          <ChoixAdversaire
            groupe={g}
            b={bestiaire}
            antagonistes={antagonistes}
            onNom={(nom) => {
              const { creatureId: _, antagonisteId: __, ...reste } = g;
              setGroupes((gs) => gs.map((x, k) => (k === i ? { ...reste, nom } : x)));
            }}
            onCreature={(c) => {
              const { antagonisteId: _, ...reste } = g;
              setGroupes((gs) => gs.map((x, k) => (k === i ? { ...reste, nom: c.nom, fp: c.fp as Fp, creatureId: c.id } : x)));
            }}
            onAntagoniste={(h) => {
              const { creatureId: _, ...reste } = g;
              setGroupes((gs) =>
                gs.map((x, k) => (k === i ? { ...reste, nom: h.nom, fp: h.antagoniste!.fp, antagonisteId: h.id } : x)),
              );
            }}
          />
          <select
            class="saisie fp"
            value={g.fp}
            onChange={(e) => maj(i, { fp: (e.target as HTMLSelectElement).value as Fp })}
          >
            {FPS.map((f) => (
              <option key={f} value={f}>
                {t('combat.fp', { fp: libelleFp(f) })}
              </option>
            ))}
          </select>
        </div>
      ))}
      <Bouton discret icone="ajouter" onClick={() => setGroupes((gs) => [...gs, { nom: '', fp: '1/4', nombre: 1 }])}>
        {t('combat.autreGroupe')}
      </Bouton>
      {groupes.some((g) => g.fp === '0') && <p class="contexte">{noteFp0()}</p>}

      <h2>{t('combat.issue')}</h2>
      <div class="grille-choix">
        {ISSUES.map((i) => (
          <button key={i} class={i === issue ? 'choix actif' : 'choix'} onClick={() => setIssue(i)}>
            {nomIssue(i)}
          </button>
        ))}
      </div>

      <label class="champ">
        {t('combat.xpGagnes')} {xpManuel === undefined ? t('combat.calcules', { xp: formatXp(calcules) }) : t('combat.ajustes')}
        <input
          class="saisie"
          inputMode="numeric"
          value={String(xp)}
          onInput={(e) => setXpManuel((e.target as HTMLInputElement).value.replace(/\D/g, ''))}
        />
      </label>
      {!issueDonneXp(issue) && xpManuel === undefined && (
        <p class="contexte">{t('combat.pasXp')}</p>
      )}
      {compagnie.length > 0 && (
        <>
          <h2>{t('combat.quiACombattu')}</h2>
          <div class="grille-choix">
            {compagnie.map((h) => (
              <button
                key={h.id}
                class={presents.includes(h.id) ? 'choix actif' : 'choix'}
                onClick={() => setPresents((p) => (p.includes(h.id) ? p.filter((x) => x !== h.id) : [...p, h.id]))}
              >
                {h.nom}
              </button>
            ))}
          </div>
          <p class="contexte">
            {t('combat.partage', {
              part: presents.length ? t('combat.chacun', { xp: formatXp(Math.floor(xp / presents.length)) }) : t('combat.personne'),
            })}
          </p>
        </>
      )}
      <div class="rangee">
        <label class="champ">
          {t('combat.pvPerdus')}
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
        placeholder={t('combat.ressources')}
        value={ressources}
        onInput={(e) => setRessources((e.target as HTMLInputElement).value)}
      />
      <Bouton onClick={noter}>{t('combat.noter')}</Bouton>
    </div>
  );
}

/** Le nom d'un adversaire : écrit à la main, ou choisi parmi les créatures du SRD (FP rempli d'office). */
function ChoixAdversaire({
  groupe,
  b,
  antagonistes,
  onNom,
  onCreature,
  onAntagoniste,
}: {
  groupe: GroupeAdversaires;
  b: Bestiaire | undefined;
  antagonistes: Heros[];
  onNom: (nom: string) => void;
  onCreature: (c: Creature) => void;
  onAntagoniste: (h: Heros) => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const q = cle(groupe.nom);
  const cherche = ouvert && q.length >= 2 && !groupe.creatureId && !groupe.antagonisteId;
  // Les antagonistes d'abord (ils sont rares et nommés), puis les créatures : six propositions en tout.
  const leurs = cherche
    ? antagonistes
        .filter((h) => cle(h.nom).includes(q))
        .sort((x, y) => Number(cle(y.nom).startsWith(q)) - Number(cle(x.nom).startsWith(q)))
        .slice(0, 6)
    : [];
  const suggestions =
    b && cherche
      ? chercher(b.creatures, { texte: groupe.nom })
          .sort((x, y) => Number(cle(y.nom).startsWith(q)) - Number(cle(x.nom).startsWith(q)))
          .slice(0, 6 - leurs.length)
      : [];
  return (
    <div class="choix-adversaire">
      <input
        class="saisie"
        placeholder={t('combat.qui')}
        value={groupe.nom}
        onFocus={() => setOuvert(true)}
        onInput={(e) => {
          setOuvert(true);
          onNom((e.target as HTMLInputElement).value);
        }}
      />
      {groupe.creatureId && <span class="srd-marque">{t('combat.ficheBestiaire')}</span>}
      {groupe.antagonisteId && <span class="srd-marque">{t('combat.antagoniste')}</span>}
      {leurs.length + suggestions.length > 0 && (
        <div class="suggestions">
          {leurs.map((h) => (
            <button
              key={h.id}
              class="ligne"
              onClick={() => {
                onAntagoniste(h);
                setOuvert(false);
              }}
            >
              <span class="pastille b-bestiaire" aria-hidden="true" />
              <span class="ligne-texte">
                <span class="ligne-resume">⚜︎ {h.nom}</span>
              </span>
              <span class="ligne-heure">{t('combat.fp', { fp: libelleFp(h.antagoniste!.fp) })}</span>
            </button>
          ))}
          {suggestions.map((c) => (
            <button
              key={c.id}
              class="ligne"
              onClick={() => {
                onCreature(c);
                setOuvert(false);
              }}
            >
              <span class="pastille b-bestiaire" aria-hidden="true" />
              <span class="ligne-texte">
                <span class="ligne-resume">{c.nom}</span>
              </span>
              <span class="ligne-heure">{t('combat.fp', { fp: libelleFp(c.fp as Fp) })}</span>
            </button>
          ))}
        </div>
      )}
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
        {t('combat.xp', { xp: formatXp(combat.xp) })}
        {combat.pvPerdus ? t('combat.pvPerdusN', { n: combat.pvPerdus }) : ''}
        {combat.ressources ? ` · ${combat.ressources}` : ''}
      </p>
      <XpCompagnie combat={combat} repli={
        <>
          {monte && <p class="niveau">{t('combat.niveauAtteint', { n: apres.niveau })}</p>}
          <JaugeXp p={apres} />
        </>
      } />
      <Bouton discret onClick={onCorriger}>
        {t('combat.corriger')}
      </Bouton>
    </div>
  );
}

/** Après un combat : la part de chaque héros présent, et ceux qui peuvent monter de niveau. */
function XpCompagnie({ combat, repli }: { combat: Combat; repli: preact.ComponentChildren }) {
  const [lignes, setLignes] = useState<{ h: Heros; xp: number }[]>();
  useEffect(() => {
    (async () => {
      const hs = await listerHeros(base);
      const xp = await xpDesHeros(base);
      const ids = combat.herosIds ?? hs.filter((h) => h.actif).map((h) => h.id);
      setLignes(hs.filter((h) => ids.includes(h.id)).map((h) => ({ h, xp: xp.get(h.id) ?? 0 })));
    })();
  }, [combat]);
  if (!lignes) return null;
  if (!lignes.length) return <>{repli}</>;
  const part = Math.floor(combat.xp / lignes.length);
  return (
    <>
      <p class="contexte">
        {lignes.length > 1 ? t('combat.xpChacun', { xp: formatXp(part) }) : t('combat.xpPour', { xp: formatXp(part), nom: lignes[0]!.h.nom })}
      </p>
      {lignes.map(({ h, xp }) => {
        const p = progressionDuHeros(h, xp);
        return (
          <div key={h.id}>
            <p class="heros-nom">{h.nom}</p>
            {p.peutMonter && <p class="niveau">{t('combat.aValider', { n: h.niveau + 1 })}</p>}
            <JaugeXp p={p} />
          </div>
        );
      })}
    </>
  );
}

export function JaugeXp({ p }: { p: Progression }) {
  const debut = palierDuNiveau(p.niveau);
  const fin = p.prochainPalier;
  const ratio = fin === undefined ? 1 : (p.xp - debut) / (fin - debut);
  return (
    <div class="jauge-xp">
      <p>
        <strong>{t('combat.niveau', { n: p.niveau })}</strong> · {t('combat.xp', { xp: formatXp(p.xp) })}
        {p.manque !== undefined ? t('combat.encore', { xp: formatXp(p.manque), n: p.niveau + 1 }) : t('combat.maximal')}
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
  const [compagnie, setCompagnie] = useState<{ h: Heros; xp: number }[]>([]);
  const [bonus, setBonus] = useState(false);
  const [montant, setMontant] = useState('');
  const [raison, setRaison] = useState('');
  const [bourse, setBourse] = useState('');
  useEffect(() => {
    progressionHeros(base).then(setP);
    lireBourse(base).then((b) => setBourse(libelleBourse(b)));
    (async () => {
      const xp = await xpDesHeros(base);
      setCompagnie((await herosPresents(base)).map((h) => ({ h, xp: xp.get(h.id) ?? 0 })));
    })();
  }, [p]);
  if (!p) return null;
  return (
    <div class="carte heros">
      {compagnie.length ? (
        compagnie.map(({ h, xp }) => {
          const pr = progressionDuHeros(h, xp);
          const v = calculer(h);
          return (
            <div key={h.id} class="heros-accueil">
              <p>
                <strong>{h.nom}</strong> {t('combat.nivPv', { n: h.niveau, pv: h.pv.actuels, max: v.pvMax })}
                {pr.peutMonter && <span class="niveau-dispo">{t('combat.niveauDispo', { n: h.niveau + 1 })}</span>}
              </p>
              <div class="barre fine">
                <div
                  class="barre-pleine"
                  style={{ width: `${Math.round(100 * Math.min(1, pr.prochainPalier ? (xp - palierDuNiveau(h.niveau)) / (pr.prochainPalier - palierDuNiveau(h.niveau)) : 1))}%` }}
                />
              </div>
            </div>
          );
        })
      ) : (
        <JaugeXp p={p} />
      )}
      <p class="contexte">{t('combat.bourse', { bourse })}</p>
      {bonus ? (
        <>
          <div class="rangee">
            <input
              class="saisie"
              inputMode="numeric"
              placeholder={t('combat.xpCourt')}
              value={montant}
              onInput={(e) => setMontant((e.target as HTMLInputElement).value.replace(/\D/g, ''))}
            />
            <input
              class="saisie"
              placeholder={t('combat.exploit')}
              value={raison}
              onInput={(e) => setRaison((e.target as HTMLInputElement).value)}
            />
          </div>
          <Bouton
            desactive={!(Number(montant) > 0)}
            onClick={async () => {
              const ids = compagnie.map((c) => c.h.id);
              setP(await accorderXpBonus(base, Number(montant), raison, new Date(), ids.length ? ids : undefined));
              setBonus(false);
              setMontant('');
              setRaison('');
              onChange?.();
            }}
          >
            {t('combat.accorder')}
          </Bouton>
        </>
      ) : (
        <Bouton discret onClick={() => setBonus(true)}>
          {t('combat.xpBonus')}
        </Bouton>
      )}
    </div>
  );
}

/**
 * 6.63 : « vivanter » un combat de quête, après coup et tranquillement : sa chronique devient un combat vivant,
 * que l'on illustre temps par temps dans l'atelier (Dés · Songe · banc de montage). En Bêta, comme les combats vivants.
 */
function VivanterCombat({ entreeId, version }: { entreeId: Id; version: number }) {
  const beta = useReglages().beta;
  const [combat, setCombat] = useState<Combat>();
  const [vivant, setVivant] = useState(false);
  useEffect(() => {
    void combatDeLEntree(base, entreeId).then(async (c) => {
      setCombat(c);
      setVivant(!!c?.vivantId && !!(await base.combatsVivants.get(c.vivantId)));
    });
  }, [entreeId, version]);
  if (!beta || !combat) return null;
  const ouvrir = (id: string) => allerA({ onglet: 'des', desVue: 'songe', banc: true, atelierVivant: id });
  return (
    <div class="carte vivanter">
      <p class="meteo-titre">⚔ {t('vivant.vivanterTitre')}</p>
      {vivant ? (
        <>
          <p class="contexte">{t('vivant.dejaVivant')}</p>
          <Bouton onClick={() => ouvrir(combat.vivantId!)}>{t('vivant.illustrer')}</Bouton>
        </>
      ) : (
        <>
          <p class="contexte">{combat.chronique ? t('vivant.vivanterAide') : t('vivant.vivanterSansChronique')}</p>
          <Bouton
            onClick={async () => {
              const d = new Date(combat.le);
              const qui = libelleAdversaires(combat.adversaires) || t('jeu.adversairesInconnus');
              const cv = vivanterCombat(combat, t('vivant.nomQuete', { qui, date: d.toLocaleDateString() }));
              await enregistrerCombatVivant(base, cv);
              await base.combats.update(combat.id, { vivantId: cv.id });
              ouvrir(cv.id);
            }}
          >
            {t('vivant.vivanter')}
          </Bouton>
        </>
      )}
    </div>
  );
}
