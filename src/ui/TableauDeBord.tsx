// Écran d'accueil (sans badge) : la quête, le jour, le journal brut.
import { BADGES, NOMS_BADGES, type BadgeId } from "../badges";
import { useEffect, useState } from "preact/hooks";
import { changerReglage, reglages } from "../domaine/reglages";
import { lireEtat, toutesLesEntrees, type EtatJeu } from "../domaine/jeu";
import type { Entree, Id, Quete } from "../domaine/types";
import { base } from "../donnees/base";
import { derniereSauvegarde } from "../donnees/sauvegarde";
import { libelleMeteo } from "../domaine/meteo";
import { Bouton, LigneEntree, Separe } from "./commun";
import { ResumeQuete } from "./ecrans";
import { depuis } from "./EcranSauvegarde";
import { StatutApp } from "./StatutApp";
import { CarteHeros } from "./combat";
import { MesQuetes } from "./quetes";
import { ICONES, type NomIcone } from "./icones";
import { BandeauJour } from "./photo";
import { CarteAventure } from "./aventureJeu";
import { lireRetourVille } from "../domaine/donjon";
import { t } from "../i18n";
import { useReglages } from "./reglages";
import type { ModuleCachable } from "../domaine/modules";
import { BandeauVoyage } from "./paysage";
import { actionsOuvertes, resumeAction, type ActionRecit } from "../domaine/actionRecit";
import { surImages, useAvecPortrait, VignetteMoment } from "./portrait";

interface GroupeJour {
  cle: string;
  titre: string;
  entrees: Entree[];
  journeeId?: Id;
}

function grouperParJour(
  entrees: Entree[],
  meteos: Map<string, string>,
  journees: Map<string, Id>,
): GroupeJour[] {
  const groupes: GroupeJour[] = [];
  for (const e of entrees) {
    const cle = e.queteId ? `${e.queteId}-${e.contexte.jour}` : "hors-quete";
    let g = groupes.at(-1);
    if (!g || g.cle !== cle) {
      const meteo = meteos.get(cle);
      // Un journal par quête : le titre du jour n'a plus à répéter celui de la quête.
      const titre = e.queteId
        ? `${t("accueil.jour", { n: e.contexte.jour })}${meteo ? ` · ${meteo}` : ""}`
        : t("accueil.horsQuete");
      const journeeId = e.journeeId ?? journees.get(cle);
      g = { cle, titre, entrees: [], ...(journeeId ? { journeeId } : {}) };
      groupes.push(g);
    }
    g.entrees.push(e);
  }
  return groupes;
}

export function TableauDeBord({
  onModifier,
  onDeclarer,
  onSauvegarde,
  onCarnet,
  onCarnetPnj,
  onGarage,
  onInventaire,
  onFils,
  onNotice,
  onCarte,
  onDonjons,
  onVoyages,
  onReglages,
  onAventures,
  onEvenement,
  onBadge,
  onAction,
}: {
  onModifier: (id: Id) => void;
  onDeclarer: () => void;
  onSauvegarde: () => void;
  onCarnet: () => void;
  onCarnetPnj: () => void;
  onGarage: () => void;
  onInventaire: () => void;
  onFils: () => void;
  onNotice: () => void;
  onCarte: () => void;
  /** 3.0 : le Donjon en fil de fer. */
  /** 6.50 : avec un identifiant, on rouvre ce donjon (le retour en ville). */
  onDonjons: (ouvrir?: Id) => void;
  /** 6.42 : les voyages étoilés. */
  onVoyages: () => void;
  onReglages: () => void;
  onAventures: (mj?: string) => void;
  /** Le badge Événement, sans le badge. */
  onEvenement: () => void;
  /** 6.126.1 : un badge de l'inspiration Céleste, traité dans l'app (sans recharger la page). */
  onBadge: (b: BadgeId) => void;
  /** 6.19 : ouvrir une Action (nouvelle, ou celle dont on donne l'id). */
  onAction: (id?: Id) => void;
}) {
  const [etat, setEtat] = useState<EtatJeu>();
  const reg = useReglages();
  const vu = (m: ModuleCachable) => !reg.modulesCaches.includes(m);
  const [entrees, setEntrees] = useState<Entree[]>([]);
  const [quetes, setQuetes] = useState<Quete[]>([]);
  /** Le journal montré : celui de la quête suivie, sauf si l'on en choisit un autre. */
  const [vue, setVue] = useState<Id | "hors">();
  const [sauvegarde, setSauvegarde] = useState<Date>();
  const [meteos, setMeteos] = useState(new Map<string, string>());
  const [journeesParCle, setJourneesParCle] = useState(new Map<string, Id>());
  // Le journal se replie ; l'app se souvient du choix (réglage « Journal ouvert à l'arrivée »).
  const [journalOuvert, setJournalOuvert] = useState(
    () => reglages().journalOuvert,
  );
  const [rev, setRev] = useState(0);
  const [enCours, setEnCours] = useState<ActionRecit[]>([]);
  // 6.41 : une photo du voyage ajoute une ligne au Journal : on le relit.
  useEffect(() => surImages(() => setRev((r) => r + 1)), []);

  useEffect(() => {
    (async () => {
      const e = await lireEtat(base);
      setEtat(e);
      setEnCours(e.quete ? await actionsOuvertes(base, e.quete.id) : []);
      // Les quêtes qui ont un journal : la suivie d'abord, puis la plus récemment jouée.
      const toutes = await base.quetes.toArray();
      const recente = (q: Quete) => dernieres.get(q.id) ?? "";
      const tous = await toutesLesEntrees(base);
      setEntrees(tous);
      const dernieres = new Map<Id, string>();
      for (const e of tous)
        if (e.queteId && (dernieres.get(e.queteId) ?? "") < e.creeLe)
          dernieres.set(e.queteId, e.creeLe);
      setQuetes(
        toutes
          .filter((q) => dernieres.has(q.id))
          .sort(
            (a, b) =>
              Number(b.statut === "active") - Number(a.statut === "active") ||
              recente(b).localeCompare(recente(a)),
          ),
      );
      setSauvegarde(await derniereSauvegarde(base));
      const journees = await base.journees.toArray();
      setJourneesParCle(
        new Map(
          journees.map((j) => [`${j.queteId}-${j.numero}`, j.id] as const),
        ),
      );
      setMeteos(
        new Map(
          journees.flatMap((j) =>
            j.meteo
              ? [[`${j.queteId}-${j.numero}`, libelleMeteo(j.meteo)] as const]
              : [],
          ),
        ),
      );
    })();
  }, [rev]);

  if (!etat) return null;

  // Un journal par quête. Par défaut : la quête suivie, sinon la dernière jouée.
  const choixJournal: [Id | "hors", string][] = [
    ...quetes.map(
      (q) =>
        [q.id, q.statut === "active" ? `${q.titre} ✦` : q.titre] as [
          Id,
          string,
        ],
    ),
    ...(entrees.some((e) => !e.queteId)
      ? [["hors", t("accueil.horsQuete")] as ["hors", string]]
      : []),
  ];
  const montre =
    vue && choixJournal.some(([id]) => id === vue)
      ? vue
      : (etat.quete?.id ?? choixJournal[0]?.[0]);
  const duJournal = entrees.filter((e) =>
    montre === "hors" ? !e.queteId : e.queteId === montre,
  );

  return (
    <section class="ecran">
      {etat.etat === "E0" ? (
        <div class="carte">
          <p>{t("accueil.aucuneQuete")}</p>
          <Bouton discret icone="quete" onClick={onDeclarer}>
            {t("accueil.sansBadge")}
          </Bouton>
        </div>
      ) : (
        <>
          <BandeauVoyage etat={etat} />
          <BandeauJour journeeId={etat.journee?.id} />
          <ResumeQuete etat={etat} />
          <CarteAventure onLireMj={(id) => onAventures(id)} />
        </>
      )}
      <MesQuetes
        etat={etat}
        onNouvelle={onDeclarer}
        onChange={() => setRev((r) => r + 1)}
      />

      <CarteHeros onChange={() => setRev((r) => r + 1)} />

      {/* 6.50 : revenir dans la ville, devant la porte du bâtiment d'où l'on attendait un badge. */}
      <RetourVille onDonjons={onDonjons} />

      {/* 6.45 : L'inspiration Céleste : les badges, à toucher sans NFC (ils gardent leurs noms). */}
      <details class="inspiration-celeste">
        <summary>
          <h2>{t("accueil.inspiration")}</h2>
        </summary>
        <p class="contexte">{t("accueil.inspirationAide")}</p>
        <div class="liens-test">
          {BADGES.map((b) => (
            // 6.126.1 : de vrais boutons, plus des liens : un lien rechargeait l'app (écran noir sur iPhone).
            <button key={b} type="button" class={`lien-test b-${b}`} onClick={() => onBadge(b)}>
              {NOMS_BADGES[b]}
            </button>
          ))}
        </div>
      </details>

      <details
        class="journal"
        open={journalOuvert}
        onToggle={(e) => {
          const ouvert = (e.currentTarget as HTMLDetailsElement).open;
          setJournalOuvert(ouvert);
          changerReglage("journalOuvert", ouvert);
        }}
      >
        <summary>
          <h2>{t("accueil.journal")}</h2>
        </summary>
        {etat.quete && (
          <div class="journal-boutons">
            <button class="choix journal-evenement" onClick={onEvenement}>
              <span class="pastille b-evenement" aria-hidden="true" />{" "}
              {t("accueil.noterEvenement")}
            </button>
            {/* 6.19 : l'Action, un morceau de récit joué en étapes. */}
            <button class="choix journal-action" onClick={() => onAction()}>
              <span aria-hidden="true">⚑</span> {t("ar.bouton")}
            </button>
          </div>
        )}
        {enCours.map((a) => (
          <button key={a.id} class="ligne action-en-cours" onClick={() => onAction(a.id)}>
            <span class="pastille b-note" aria-hidden="true" />
            <span class="ligne-texte">
              <span class="ligne-resume">⚑ {a.titre}</span>
              <span class="ligne-joueur">{[t("ar.enCoursListe"), ...resumeAction(a).split(" · ").slice(2)].join(" · ")}</span>
            </span>
          </button>
        ))}
        {choixJournal.length > 1 && (
          <div
            class="journal-quetes"
            role="tablist"
            aria-label={t("accueil.quelleQuete")}
          >
            {choixJournal.map(([id, nom]) => (
              <button
                key={id}
                role="tab"
                aria-selected={id === montre}
                class={id === montre ? "choix actif" : "choix"}
                onClick={() => setVue(id)}
              >
                {nom}
              </button>
            ))}
          </div>
        )}
        {duJournal.length === 0 ? (
          <p class="contexte">{t("accueil.journalVide")}</p>
        ) : (
          <Journal
            groupes={grouperParJour(duJournal, meteos, journeesParCle)}
            onModifier={onModifier}
          />
        )}
      </details>

      <div class="tuiles">
        {/* 6.67 : en interface épurée (ou à la carte), certains modules se cachent ; rien n'est effacé. */}
        {vu("aventures") && (
          <Tuile
            icone="aventure"
            nom={t("accueil.aventures")}
            large
            onClick={() => onAventures()}
          />
        )}
        {vu("atlas") && <Tuile icone="carte" nom={t("accueil.atlas")} large onClick={onCarte} />}
        {vu("donjons") && <Tuile icone="donjon" nom={t("accueil.donjons")} large onClick={() => onDonjons()} />}
        {/* 6.42 : les voyages étoilés. */}
        {vu("voyages") && <Tuile icone="route" nom={t("accueil.voyages")} large onClick={onVoyages} />}
        {vu("inventaire") && <Tuile icone="inventaire" nom={t("accueil.inventaire")} onClick={onInventaire} />}
        {vu("fils") && <Tuile icone="fil" nom={t("accueil.fils")} onClick={onFils} />}
        {vu("lieux") && <Tuile icone="lieu" nom={t("accueil.lieux")} onClick={onCarnet} />}
        {vu("pnj") && <Tuile icone="pnj" nom={t("accueil.pnj")} onClick={onCarnetPnj} />}
        {/* 6.69 : le Garage. */}
        {vu("garage") && <Tuile icone="route" nom={t("accueil.garage")} onClick={onGarage} />}
        <Tuile
          icone="sauvegarde"
          nom={t("accueil.sauvegarde")}
          detail={depuis(sauvegarde)}
          onClick={onSauvegarde}
        />
        <Tuile icone="notice" nom={t("accueil.notice")} onClick={onNotice} />
      </div>

      <div class="pied-quete">
        <Bouton discret icone="reglages" onClick={onReglages}>
          {t("reglages.titre")}
        </Bouton>
      </div>

      <StatutApp onNotice={onNotice} />
    </section>
  );
}

/** Les 3 derniers jours en détail ; les plus anciens dans un bloc repliable. */
const JOURS_VISIBLES = 3;

function Journal({
  groupes,
  onModifier,
}: {
  groupes: GroupeJour[];
  onModifier: (id: Id) => void;
}) {
  // 6.31 : les entrées qui ont leur photo ou leur vidéo montrent une vignette (animée pour une vidéo).
  const avecMedia = useAvecPortrait("moment");
  // 6.41 : les photos du voyage ont leur vignette, elles aussi.
  const avecPhotoVoyage = useAvecPortrait("voyage");
  const bloc = (g: GroupeJour) => (
    <div class="bloc" key={g.cle + g.entrees[0]!.id}>
      {g.journeeId && <BandeauJour journeeId={g.journeeId} petit />}
      <h3>
        <Separe texte={g.titre} />
      </h3>
      {g.entrees.map((e) => (
        <LigneEntree
          key={e.id}
          e={e}
          onClick={() => onModifier(e.id)}
          {...(avecMedia.has(e.id)
            ? { vignette: <VignetteMoment cibleId={e.id} nom={e.resume} /> }
            : avecPhotoVoyage.has(e.id)
              ? { vignette: <VignetteMoment cibleId={e.id} nom={e.resume} famille="voyage" /> }
              : {})}
        />
      ))}
    </div>
  );
  const recents = groupes.slice(0, JOURS_VISIBLES);
  const anciens = groupes.slice(JOURS_VISIBLES);
  return (
    <>
      {recents.map(bloc)}
      {anciens.length > 0 && (
        <details class="anciens">
          <summary>{t("accueil.anciens", { n: anciens.length })}</summary>
          {anciens.map(bloc)}
        </details>
      )}
    </>
  );
}

/** Une tuile de l'accueil : une grande icône, un mot. */
function Tuile({
  icone,
  nom,
  detail,
  large = false,
  onClick,
}: {
  icone: NomIcone;
  nom: string;
  detail?: string;
  large?: boolean;
  onClick: () => void;
}) {
  return (
    <button class={large ? "tuile large" : "tuile"} onClick={onClick}>
      <span class="tuile-icone" aria-hidden="true">
        {ICONES[icone]}
      </span>
      <span class="tuile-nom">{nom}</span>
      {detail && <span class="tuile-detail">{detail}</span>}
    </button>
  );
}

/** 6.50 : le bouton du retour en ville, tant qu'un bâtiment attend notre retour. */
function RetourVille({ onDonjons }: { onDonjons: (ouvrir?: Id) => void }) {
  const [nom, setNom] = useState<string>();
  const id = lireRetourVille();
  useEffect(() => {
    if (id) void base.donjons.get(id).then((d) => setNom(d?.nom));
  }, [id]);
  if (!id || !nom) return null;
  return (
    <div class="rangee retour-ville">
      <Bouton icone="donjon" onClick={() => onDonjons(id)}>
        {t("ville.retour", { nom })}
      </Bouton>
    </div>
  );
}
