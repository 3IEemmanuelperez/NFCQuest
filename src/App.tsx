import { nettoyerDoublonsDonjons } from './domaine/cartes';
import { useEffect, useState } from 'preact/hooks';
import { FondDEcran } from './ui/fond';
import { ecranDuMoment } from './domaine/fonds';
import { useRegisterSW } from 'virtual:pwa-register/preact';
import { EVENEMENT_BADGE, NOMS_BADGES, toucherSansNfc, type BadgeId, type LectureBadge } from './badges';
import {
  annulerAttente,
  lireEtat,
  noterHorsQuete,
  ouvrirJournee,
  traiterTap,
  peutRepartirDeNuit,
  repartirDeNuit,
  type ResultatTap,
} from './domaine/jeu';
import type { Id } from './domaine/types';
import { base, reouvrirBase } from './donnees/base';
import { Bouton } from './ui/commun';
import { Ico, type NomIcone } from './ui/icones';
import { EcranReglages } from './ui/reglages';
import { EcranNotice } from './ui/notice';
import { FenetreCarte, useDemandeCarte } from './ui/carte';
import { BandeauDuJourCourant } from './ui/photo';
import { Demarrage } from './ui/Demarrage';
import { FicheTerme, useTermeOuvert } from './ui/regles';
import { dernierBadge, doitAccueillir, noterBadge } from './accueil';
import { EcranEntree } from './ui/EcranEntree';
import {
  EcranCloture,
  EcranDeclarerQuete,
  EcranMemoire,
  EcranMessage,
  Precedemment,
  ResumeQuete,
} from './ui/ecrans';
import { EcranSauvegarde } from './ui/EcranSauvegarde';
import { CarteMeteo } from './ui/meteo';
import { EcranRoute } from './ui/route';
import { EcranLieu } from './ui/lieu';
import { EcranCarnet } from './ui/carnet';
import { EcranGarage } from './ui/garage';
import { vouloirVehicule } from './domaine/vehicules';
import { EcranRencontre } from './ui/rencontre';
import { EcranCarnetPnj } from './ui/carnetPnj';
import { EcranCombat } from './ui/combat';
import { EcranInventaire, EcranTrouvaille } from './ui/trouvaille';
import { EcranCarnetFils, EcranFil } from './ui/fil';
import { EcranCrepuscule } from './ui/crepuscule';
import { OngletDes, PlateauDes, useDes } from './ui/des';
import { Grimoire } from './ui/grimoire';
import { t } from './i18n';
import { ReposNuit } from './ui/compagnie';
import { EcranMatin, QuiTAccompagne } from './ui/quetes';
import { AppliquerJet, OngletCombat, useBattlemapCombat, useCombat } from './ui/melee';
import { Attente, BaseMuette, ErreursGlobales, Garde } from './ui/Oups';
import { installerVeille } from './donnees/veille';
import { changerReglage, reglageEnregistre } from './domaine/reglages';
import { cachesAuPremierLancement } from './domaine/modules';
import { allerA, useNavigation, type Onglet } from './ui/navigation';
import { TableauDeBord } from './ui/TableauDeBord';
import { EcranDonjons } from './ui/donjon';
import { EcranVoyages } from './ui/voyagesEtoiles';
import { surveillerHautDePage } from './ui/hautDePage';
import { AnnoncesAventure } from './ui/aventureJeu';
import { EcranAventures } from './ui/aventures';
import { EcranEvenement } from './ui/evenement';
import type { EtatJeu } from './domaine/jeu';
import { useGrimoireOuvert } from './ui/grimoireOuvert';
import { Bienvenue, bienvenueAVoir, useRevoirBienvenue } from './ui/bienvenue';
import { EcranAction } from './ui/actionRecit';
import { actionDeLEntree } from './domaine/actionRecit';
import { BattlemapDuCombat } from './ui/battlemapCombat';
import { veillerMeteoLocale } from './ui/meteoLocale';

type Vue =
  | { type: 'chargement' }
  | { type: 'tableau' }
  | { type: 'erreur'; texte: string }
  | { type: 'declarer'; badge?: BadgeId }
  | { type: 'aube'; entreeId: Id; rejoueeId?: Id; badge?: BadgeId }
  | { type: 'crepuscule'; entreeId: Id }
  | { type: 'jalon'; entreeId: Id; precision?: string }
  | { type: 'route'; entreeId: Id; etape: 'depart' | 'halte' }
  | { type: 'lieu'; entreeId: Id; etapeLieu: 'arrivee' | 'present' }
  | { type: 'carnet' }
  | { type: 'garage' }
  | { type: 'rencontre'; entreeId: Id }
  | { type: 'carnet-pnj' }
  | { type: 'combat'; entreeId: Id }
  | { type: 'trouvaille'; entreeId: Id }
  | { type: 'inventaire' }
  | { type: 'fil'; entreeId: Id }
  | { type: 'evenement'; entreeId: Id }
  | { type: 'action'; id?: Id }
  | { type: 'carnet-fils' }
  | { type: 'bestiaire' }
  | { type: 'modifier'; entreeId: Id }
  | { type: 'etat'; nuit?: boolean }
  | { type: 'memoire' }
  | { type: 'cloture' }
  | { type: 'matin' }
  | { type: 'sauvegarde' }
  | { type: 'notice' }
  | { type: 'reglages' }
  | { type: 'donjons'; lieu?: { id: Id; nom: string }; ouvrir?: Id }
  | { type: 'voyages' }
  | { type: 'aventures'; mj?: string }
  | { type: 'aucune-quete' }
  | { type: 'proposer-cloture' }
  | { type: 'proposer-quete'; badge: BadgeId; horsQuete: boolean }
  | { type: 'proposer-journee'; badge: BadgeId };

function vueDepuisTap(r: ResultatTap): Vue {
  const a = r.action;
  switch (a.type) {
    case 'declarer-quete':
      return { type: 'declarer' };
    case 'ouvrir-journee':
      return { type: 'aube', entreeId: r.entreeId! };
    case 'choisir-matin':
      return { type: 'matin' };
    case 'fermer-journee':
      return { type: 'crepuscule', entreeId: r.entreeId! };
    case 'jalon':
      if (r.etape) return { type: 'route', entreeId: r.entreeId!, etape: r.etape };
      if (r.etapeLieu) return { type: 'lieu', entreeId: r.entreeId!, etapeLieu: r.etapeLieu };
      if (a.badge === 'rencontre') return { type: 'rencontre', entreeId: r.entreeId! };
      if (a.badge === 'combat') return { type: 'combat', entreeId: r.entreeId! };
      if (a.badge === 'trouvaille') return { type: 'trouvaille', entreeId: r.entreeId! };
      if (a.badge === 'fil') return { type: 'fil', entreeId: r.entreeId! };
      if (a.badge === 'evenement') return { type: 'evenement', entreeId: r.entreeId! };
      return { type: 'jalon', entreeId: r.entreeId! };
    case 'afficher-etat':
      return { type: 'etat' };
    case 'memoire':
      return { type: 'memoire' };
    case 'aucune-quete':
      return { type: 'aucune-quete' };
    case 'proposer-cloture':
      return { type: 'proposer-cloture' };
    case 'proposer-quete':
      return { type: 'proposer-quete', badge: a.badge, horsQuete: a.horsQuete };
    case 'proposer-journee':
      return { type: 'proposer-journee', badge: a.badge };
    case 'bestiaire':
      return { type: 'bestiaire' };
  }
}

export function App({ lecture }: { lecture: LectureBadge }) {
  const [vue, setVue] = useState<Vue>({ type: 'chargement' });
  /** Un badge touché (ou son bouton) : le jalon est enregistré ici, avant tout affichage. */
  const toucher = async (badge: BadgeId) => {
    const r = await traiterTap(base, badge);
    setDoublon(r.doublon);
    const v = vueDepuisTap(r);
    if (v.type === 'bestiaire') {
      // Le badge Bestiaire : le générateur de rencontres, dans le Grimoire.
      allerA({ onglet: 'grimoire', haut: 'bestiaire', departBestiaire: 'rencontre' });
      setVue({ type: 'tableau' });
    } else {
      allerA({ onglet: 'quete' });
      setVue(v);
    }
  };
  const nav = useNavigation();
  // 6.126.1 : un badge touché sans NFC (inspiration Céleste, ville…), traité ici, sans recharger la page.
  useEffect(() => {
    const surBadge = (e: Event) => {
      noterBadge();
      setDemarrage(false);
      void toucher((e as CustomEvent<BadgeId>).detail).catch((err: unknown) => setVue({ type: 'erreur', texte: String(err) }));
    };
    window.addEventListener(EVENEMENT_BADGE, surBadge);
    return () => window.removeEventListener(EVENEMENT_BADGE, surBadge);
  }, []);
  useEffect(() => surveillerHautDePage(), []);
  // 6.126.1 : une fois, les copies vides en trop des cartes de donjons (nées seules dans l'Atlas) sont effacées.
  useEffect(() => {
    try {
      if (localStorage.getItem('nfcquest.doublonsCartes') === '6.126.1') return;
    } catch {
      return;
    }
    void nettoyerDoublonsDonjons(base)
      .then(() => {
        try {
          localStorage.setItem('nfcquest.doublonsCartes', '6.126.1');
        } catch {
          /* rien */
        }
      })
      .catch(() => undefined);
  }, []);
  // 6.118 : la météo locale, relevée toutes les 5 minutes (si elle est choisie), et au retour dans l'app.
  useEffect(() => veillerMeteoLocale(), []);
  // 6.12 : le mode grimoire, les trois onglets côte à côte sur un grand écran en paysage.
  const ouvert = useGrimoireOuvert();
  const enCombat = useCombat().length > 0;
  const combatAuCentre = ouvert && enCombat;
  const [centre, setCentre] = useState<'combat' | 'quete'>('combat');
  // 6.21 : la battlemap du combat, à droite avec les Dés.
  const battlemap = useBattlemapCombat();
  // Un nouveau combat ramène le centre au combat.
  useEffect(() => {
    if (enCombat) setCentre('combat');
  }, [enCombat]);
  const [grimoireVu, setGrimoireVu] = useState(false);
  useEffect(() => {
    if (nav.onglet === 'grimoire' || ouvert) setGrimoireVu(true);
  }, [nav.onglet, ouvert]);
  const [doublon, setDoublon] = useState(false);
  // 6.17 : l'accueil du premier lancement, après l'écran de démarrage ; on le revoit depuis les Réglages.
  const [bienvenue, setBienvenue] = useState(() => lecture.kind === 'aucun' && bienvenueAVoir());
  useRevoirBienvenue(() => setBienvenue(true));
  const demandeCarte = useDemandeCarte();
  const terme = useTermeOuvert();
  // L'écran de démarrage, à chaque ouverture normale ; un badge entre directement.
  const [demarrage, setDemarrage] = useState(
    () => lecture.kind === 'aucun' && doitAccueillir(Date.now(), dernierBadge()),
  );
  // 6.65 : le chien de garde de la base (muette sur iPhone : écran noir, boutons sans effet).
  useEffect(() => installerVeille(), []);
  // 6.67 : au premier lancement, l'interface épurée pour un nouveau venu ; complète si l'app a déjà des quêtes.
  useEffect(() => {
    if (reglageEnregistre('modulesCaches')) return;
    base.quetes
      .count()
      .then((n) => changerReglage('modulesCaches', cachesAuPremierLancement(n)))
      .catch(() => undefined);
  }, []);
  // Retour dans l'app après 2 minutes d'absence, sans badge entre-temps : l'écran se représente.
  useEffect(() => {
    let cacheeLe: number | undefined;
    const changement = () => {
      if (document.visibilityState === 'hidden') cacheeLe = Date.now();
      else if (cacheeLe !== undefined) {
        // 5.5.2 : après 30 s de veille, la base est rouverte avant toute lecture (Safari peut l'avoir coupée).
        if (Date.now() - cacheeLe > 30_000) void reouvrirBase().catch(() => undefined);
        if (doitAccueillir(Date.now(), dernierBadge(), cacheeLe)) setDemarrage(true);
        cacheeLe = undefined;
      }
    };
    document.addEventListener('visibilitychange', changement);
    return () => document.removeEventListener('visibilitychange', changement);
  }, []);
  const {
    needRefresh: [majDispo],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    (async () => {
      switch (lecture.kind) {
        case 'aucun':
          return setVue({ type: 'tableau' });
        case 'inconnu':
          return setVue({ type: 'erreur', texte: t('app.badgeInconnu', { brut: lecture.brut }) });
        case 'version':
          return setVue({
            type: 'erreur',
            texte: t('app.badgeRecent', { nom: NOMS_BADGES[lecture.badge] }),
          });
        case 'badge':
          return toucher(lecture.badge);
      }
    })().catch((e: unknown) => setVue({ type: 'erreur', texte: String(e) }));
  }, [lecture]);

  const accueil = () => {
    setDoublon(false);
    setVue({ type: 'tableau' });
  };

  return (
    <main class={ouvert ? 'grimoire-ouvert' : undefined}>
      {/* 6.36 : la photo de fond de l'écran qu'on regarde (si on l'a voulue). */}
      <FondDEcran ecran={ecranDuMoment(nav.onglet, nav.haut, ouvert)} />
      <ErreursGlobales />
      <BaseMuette />
      {majDispo && (
        <button class="carte maj" onClick={() => updateServiceWorker(true)}>
          <Ico n="relancer" />
          {t('app.majDispo')}
        </button>
      )}
      <div data-colonne="grimoire" hidden={!ouvert && nav.onglet !== 'grimoire'}>
        {grimoireVu && (
          <Garde>
          <Grimoire
            onCombatNote={(entreeId) => {
              setVue({ type: 'combat', entreeId });
              allerA({ onglet: 'quete' });
            }}
          />
          </Garde>
        )}
      </div>
      <div data-colonne="quete" hidden={!ouvert && nav.onglet !== 'quete'}>
        {doublon && <p class="carte info">{t('app.doublon')}</p>}
        {/* 6.20 : en mode grimoire, le combat en cours se joue au centre ; un onglet ramène à la quête. */}
        {combatAuCentre && (
          <div class="centre-onglets" role="tablist">
            <button role="tab" aria-selected={centre === 'combat'} class={centre === 'combat' ? 'choix actif' : 'choix'} onClick={() => setCentre('combat')}>
              {t('melee.ongletCombat')}
            </button>
            <button role="tab" aria-selected={centre === 'quete'} class={centre === 'quete' ? 'choix actif' : 'choix'} onClick={() => setCentre('quete')}>
              {t('melee.ongletQuete')}
            </button>
          </div>
        )}
        {combatAuCentre && centre === 'combat' ? (
          <Garde>
            <OngletCombat
              lateral
              onCombatNote={(entreeId) => {
                setVue({ type: 'combat', entreeId });
                setCentre('quete');
              }}
            />
          </Garde>
        ) : (
          <Garde cle={vue}>
            <Contenu vue={vue} setVue={setVue} accueil={accueil} toucher={toucher} />
          </Garde>
        )}
        {/* 6.92 : le Questadex s'ouvre ici, en bas de l'onglet Quête (le Ciel a pris sa place dans le Grimoire). */}
        {!(combatAuCentre && centre === 'combat') && (
          <p class="pied-questadex">
            <button class="choix mini" onClick={() => allerA({ onglet: 'grimoire', haut: 'questadex' })}>
              ❖ {t('grimoire.questadex')}
            </button>
          </p>
        )}
      </div>
      <div data-colonne="des" hidden={!ouvert && nav.onglet !== 'des'}>
        <OngletDes
          suites={ouvert}
          {...(combatAuCentre && battlemap ? { carte: <BattlemapDuCombat />, carteId: battlemap } : {})}
        >
          <AppliquerJet />
        </OngletDes>
      </div>
      {!ouvert && nav.onglet !== 'des' && (
        <PlateauDes>
          <AppliquerJet />
        </PlateauDes>
      )}
      {!demarrage && (
        <Garde>
          <AnnoncesAventure />
        </Garde>
      )}
      {demarrage && <Demarrage onEntrer={() => setDemarrage(false)} />}
      {!demarrage && bienvenue && (
        <Garde>
          <Bienvenue
            onFin={() => setBienvenue(false)}
            onNotice={() => {
              allerA({ onglet: 'quete' });
              setVue({ type: 'notice' });
            }}
            onLivres={() => allerA({ onglet: 'grimoire', haut: 'regles' })}
          />
        </Garde>
      )}
      {terme && <FicheTerme id={terme} />}
      {demandeCarte && (
        <Garde>
          <FenetreCarte d={demandeCarte} />
        </Garde>
      )}
      {!ouvert && (
      <BarreOnglets
        actif={nav.onglet}
        onChoisir={(o) => {
          // Toucher « Quête » alors qu'on y est déjà ramène à l'accueil.
          if (o === 'quete' && nav.onglet === 'quete' && vue.type !== 'tableau') accueil();
          allerA({ onglet: o });
        }}
      />
      )}
    </main>
  );
}

const ONGLETS: { o: Onglet; signe: string }[] = [
  { o: 'grimoire', signe: '❦' },
  { o: 'quete', signe: '✦' },
  { o: 'des', signe: '⬢' },
];

function BarreOnglets({ actif, onChoisir }: { actif: Onglet; onChoisir: (o: Onglet) => void }) {
  const dernier = useDes().historique[0];
  return (
    <nav class="barre-onglets" role="tablist">
      {ONGLETS.map(({ o, signe }) => {
        const nom = t(`onglet.${o}`);
        return (
        <button key={o} role="tab" aria-selected={actif === o} class={actif === o ? 'onglet actif' : 'onglet'} onClick={() => onChoisir(o)}>
          <span class="onglet-signe" aria-hidden="true">
            {signe}
          </span>
          {o === 'des' && dernier ? `${nom} · ${dernier.total}` : nom}
        </button>
        );
      })}
    </nav>
  );
}

function Contenu({
  vue,
  setVue,
  accueil,
  toucher,
}: {
  vue: Vue;
  setVue: (v: Vue) => void;
  accueil: () => void;
  /** Toucher un badge depuis un bouton (Événement). */
  toucher: (b: BadgeId) => Promise<void>;
}) {
  switch (vue.type) {
    case 'chargement':
      return <Attente />;

    case 'tableau':
      return (
        <TableauDeBord
          onModifier={(entreeId) => setVue({ type: 'modifier', entreeId })}
          onDeclarer={() => setVue({ type: 'declarer' })}
          onSauvegarde={() => setVue({ type: 'sauvegarde' })}
          onCarnet={() => setVue({ type: 'carnet' })}
          onCarnetPnj={() => setVue({ type: 'carnet-pnj' })}
          onGarage={() => setVue({ type: 'garage' })}
          onInventaire={() => setVue({ type: 'inventaire' })}
          onFils={() => setVue({ type: 'carnet-fils' })}
          onNotice={() => setVue({ type: 'notice' })}
          onCarte={() => allerA({ onglet: 'grimoire', haut: 'atlas' })}
          onDonjons={(ouvrir?: Id) => setVue({ type: 'donjons', ...(ouvrir ? { ouvrir } : {}) })}
          onVoyages={() => setVue({ type: 'voyages' })}
          onReglages={() => setVue({ type: 'reglages' })}
          onEvenement={() => void toucher('evenement').catch((e: unknown) => setVue({ type: 'erreur', texte: String(e) }))}
          onBadge={(b) => toucherSansNfc(b)}
          onAction={(id) => setVue({ type: 'action', ...(id ? { id } : {}) })}
          onAventures={(mj) => setVue({ type: 'aventures', ...(mj ? { mj } : {}) })}
        />
      );

    case 'erreur':
      return <EcranMessage titre={t('app.oups')} texte={vue.texte} onTermine={accueil} />;

    case 'declarer':
      return (
        <EcranDeclarerQuete
          {...(vue.badge ? { badgeEnAttente: vue.badge } : {})}
          onDeclaree={(r) =>
            setVue(
              r.rejoueeId
                ? { type: 'aube', ...r, ...(vue.badge ? { badge: vue.badge } : {}) }
                : { type: 'aube', entreeId: r.entreeId },
            )
          }
          onAnnuler={async () => {
            await annulerAttente(base);
            accueil();
          }}
        />
      );

    case 'aube':
      // Si un badge de fait attendait, c'est lui que le joueur veut compléter.
      if (vue.rejoueeId && vue.badge === 'route') {
        return <EcranRoute key={vue.rejoueeId} entreeId={vue.rejoueeId} etape="depart" onTermine={accueil} />;
      }
      if (vue.rejoueeId && vue.badge === 'evenement') {
        return <EcranEvenement key={vue.rejoueeId} entreeId={vue.rejoueeId} onTermine={accueil} />;
      }
      if (vue.rejoueeId && vue.badge === 'fil') {
        return <EcranFil key={vue.rejoueeId} entreeId={vue.rejoueeId} onTermine={accueil} />;
      }
      if (vue.rejoueeId && vue.badge === 'trouvaille') {
        return <EcranTrouvaille key={vue.rejoueeId} entreeId={vue.rejoueeId} onTermine={accueil} />;
      }
      if (vue.rejoueeId && vue.badge === 'combat') {
        return <EcranCombat key={vue.rejoueeId} entreeId={vue.rejoueeId} onTermine={accueil} />;
      }
      if (vue.rejoueeId && vue.badge === 'rencontre') {
        return <EcranRencontre key={vue.rejoueeId} entreeId={vue.rejoueeId} onTermine={accueil} />;
      }
      if (vue.rejoueeId && vue.badge === 'lieu') {
        return <EcranLieu key={vue.rejoueeId} entreeId={vue.rejoueeId} etapeLieu="arrivee" onTermine={accueil} />;
      }
      return vue.rejoueeId ? (
        <EcranEntree
          key={vue.rejoueeId}
          entreeId={vue.rejoueeId}
          avant={<p class="contexte">{t('app.journeeOuverteNote')}</p>}
          onTermine={accueil}
        />
      ) : (
        <EcranAube key={vue.entreeId} entreeId={vue.entreeId} onTermine={accueil} />
      );

    case 'matin':
      return (
        <EcranMatin
          onOuverte={(r) => setVue({ type: 'aube', entreeId: r.entreeId })}
          onNouvelle={() => setVue({ type: 'declarer' })}
          onAnnuler={accueil}
        />
      );

    case 'crepuscule':
      return (
        <EcranCrepuscule
          key={vue.entreeId}
          entreeId={vue.entreeId}
          onTermine={accueil}
          onCloture={() => setVue({ type: 'cloture' })}
          onSauvegarde={() => setVue({ type: 'sauvegarde' })}
          onCombat={(entreeId) => setVue({ type: 'combat', entreeId })}
        />
      );

    case 'route':
      return <EcranRoute key={vue.entreeId} entreeId={vue.entreeId} etape={vue.etape} onTermine={accueil} />;

    case 'lieu':
      return (
        <EcranLieu
          key={vue.entreeId}
          entreeId={vue.entreeId}
          etapeLieu={vue.etapeLieu}
          onTermine={accueil}
          onDonjon={(lieu) => setVue({ type: 'donjons', lieu })}
        />
      );

    case 'voyages':
      return <EcranVoyages onTermine={accueil} />;
    case 'donjons':
      return (
        <EcranDonjons
          key={vue.lieu?.id ?? vue.ouvrir ?? 'liste'}
          onTermine={accueil}
          // 6.111 : au sortir d'un vrai voyage, on revient au Garage.
          onFinVoyage={() => setVue({ type: 'garage' })}
          {...(vue.lieu ? { lieu: vue.lieu } : {})}
          {...(vue.ouvrir ? { ouvrir: vue.ouvrir } : {})}
        />
      );

    case 'carnet':
      return <EcranCarnet onTermine={accueil} />;

    case 'garage':
      return (
        <EcranGarage
          onTermine={accueil}
          // 6.111 : le vrai voyage : on part tout de suite (son donjon-support s'ouvre, le véhicule à bord).
          onVoyager={(d) => setVue({ type: 'donjons', ouvrir: d.id })}
          onRoute={(id) => {
            // 6.69 : comme le badge Route, le véhicule déjà choisi.
            vouloirVehicule(id);
            void toucher('route').catch((e: unknown) => setVue({ type: 'erreur', texte: String(e) }));
          }}
        />
      );

    case 'rencontre':
      return <EcranRencontre key={vue.entreeId} entreeId={vue.entreeId} onTermine={accueil} />;

    case 'carnet-pnj':
      return <EcranCarnetPnj onTermine={accueil} />;

    case 'combat':
      return <EcranCombat key={vue.entreeId} entreeId={vue.entreeId} onTermine={accueil} />;

    case 'trouvaille':
      return <EcranTrouvaille key={vue.entreeId} entreeId={vue.entreeId} onTermine={accueil} />;

    case 'inventaire':
      return <EcranInventaire onTermine={accueil} />;

    case 'fil':
      return <EcranFil key={vue.entreeId} entreeId={vue.entreeId} onTermine={accueil} />;

    case 'evenement':
      return <EcranEvenement key={vue.entreeId} entreeId={vue.entreeId} onTermine={accueil} />;

    case 'carnet-fils':
      return <EcranCarnetFils onTermine={accueil} />;

    case 'bestiaire':
      return null; // le badge ouvre le Grimoire (voir App)

    case 'jalon':
      return <EcranEntree key={vue.entreeId} entreeId={vue.entreeId} onTermine={accueil} />;
    case 'modifier':
      // 6.19 : l'entrée d'une Action rouvre l'Action.
      return <EntreeOuAction key={vue.entreeId} entreeId={vue.entreeId} onTermine={accueil} />;

    case 'etat':
      return <EcranEtat nuit={Boolean(vue.nuit)} onTermine={accueil} />;

    case 'memoire':
      return <EcranMemoire onTermine={accueil} />;

    case 'sauvegarde':
      return <EcranSauvegarde onTermine={accueil} />;

    case 'notice':
      return <EcranNotice onTermine={accueil} />;

    case 'action':
      return <EcranAction {...(vue.id ? { id: vue.id } : {})} onTermine={accueil} />;

    case 'reglages':
      return <EcranReglages onTermine={accueil} />;

    case 'aventures':
      return (
        <EcranAventures
          {...(vue.mj ? { mj: vue.mj } : {})}
          onDemarree={(r) => setVue({ type: 'aube', entreeId: r.entreeId })}
          onTermine={accueil}
        />
      );

    case 'cloture':
      return (
        <EcranCloture
          onClose={(entreeId) => setVue({ type: 'jalon', entreeId })}
          onAnnuler={accueil}
        />
      );

    case 'aucune-quete':
      return (
        <EcranMessage
          titre={NOMS_BADGES.crepuscule}
          texte={t('app.aucuneJournee')}
          onTermine={accueil}
        />
      );

    case 'proposer-cloture':
      return (
        <CrepusculeDejaFerme
          onNuit={async () => {
            await repartirDeNuit(base);
            setVue({ type: 'etat', nuit: true });
          }}
          onClore={() => setVue({ type: 'cloture' })}
          onTermine={accueil}
        />
      );

    case 'proposer-quete': {
      const nom = NOMS_BADGES[vue.badge];
      const actions = [{ libelle: t('app.declarer'), icone: 'quete' as NomIcone, faire: () => setVue({ type: 'declarer', badge: vue.badge }) }];
      if (vue.horsQuete) {
        actions.push({
          libelle: t('app.horsQuete'), icone: 'noter' as NomIcone,
          faire: async () => setVue({ type: 'jalon', entreeId: await noterHorsQuete(base, vue.badge) }),
        });
      }
      return (
        <EcranMessage
          titre={nom}
          texte={t('app.badgeAttend', { nom })}
          actions={actions}
          onTermine={async () => {
            await annulerAttente(base);
            accueil();
          }}
        />
      );
    }

    case 'proposer-journee': {
      const nom = NOMS_BADGES[vue.badge];
      return (
        <EcranMessage
          titre={nom}
          texte={t('app.journeeFermee', { nom })}
          actions={[
            {
              libelle: t('app.ouvrirJournee'), icone: 'suivant' as const,
              faire: async () => {
                const r = await ouvrirJournee(base);
                setVue(
                  r.rejoueeId
                    ? { type: 'aube', ...r, badge: vue.badge }
                    : { type: 'aube', entreeId: r.entreeId },
                );
              },
            },
          ]}
          onTermine={async () => {
            await annulerAttente(base);
            accueil();
          }}
        />
      );
    }
  }
}

function EcranAube({ entreeId, onTermine }: { entreeId: Id; onTermine: () => void }) {
  const [ajout, setAjout] = useState<{ texte: string; n: number }>();
  return (
    <EcranEntree
      entreeId={entreeId}
      invite={t('app.programme')}
      avant={
        <>
          <BandeauDuJourCourant modifiable />
          <ReposNuit />
          <QuiTAccompagne />
          <CarteMeteo onTexte={(texte) => setAjout((a) => ({ texte, n: (a?.n ?? 0) + 1 }))} />
          <Precedemment />
        </>
      }
      {...(ajout ? { ajout } : {})}
      onTermine={onTermine}
    />
  );
}

function EcranEtat({ nuit = false, onTermine }: { nuit?: boolean; onTermine: () => void }) {
  const [etat, setEtat] = useState<EtatJeu>();
  useEffect(() => {
    lireEtat(base).then(setEtat);
  }, []);
  if (!etat) return null;
  return (
    <section class="ecran">
      {nuit ? (
        <>
          <h1>
            <Ico n="repos" />
            {t('app.pleineNuit')}
          </h1>
          <BandeauDuJourCourant modifiable />
          <p>{t('app.repartNuit', { n: etat.journee?.numero ?? '' })}</p>
        </>
      ) : (
        <>
          <h1>{NOMS_BADGES.aube}</h1>
          <p>{t('app.dejaOuverte')}</p>
        </>
      )}
      <ResumeQuete etat={etat} />
      <Bouton onClick={onTermine}>{t('app.termine')}</Bouton>
    </section>
  );
}

/** Crépuscule touché sur une journée déjà fermée : repartir en pleine nuit, ou clore la quête. */
function CrepusculeDejaFerme({
  onNuit,
  onClore,
  onTermine,
}: {
  onNuit: () => Promise<void>;
  onClore: () => void;
  onTermine: () => void;
}) {
  const [nuit, setNuit] = useState<boolean>();
  useEffect(() => {
    peutRepartirDeNuit(base).then(setNuit);
  }, []);
  if (nuit === undefined) return null;
  return (
    <EcranMessage
      titre={NOMS_BADGES.crepuscule}
      texte={nuit ? t('app.dejaFermeeNuit') : t('app.dejaFermee')}
      actions={[
        ...(nuit ? [{ libelle: t('app.repartirNuit'), icone: 'repos' as const, faire: () => void onNuit() }] : []),
        { libelle: t('app.clore'), icone: 'clore' as const, faire: onClore },
      ]}
      onTermine={onTermine}
    />
  );
}

/** 6.19 : une entrée du journal, ou l'Action qu'elle raconte. */
function EntreeOuAction({ entreeId, onTermine }: { entreeId: Id; onTermine: () => void }) {
  const [action, setAction] = useState<Id | null>();
  useEffect(() => {
    void actionDeLEntree(base, entreeId).then((a) => setAction(a?.id ?? null));
  }, [entreeId]);
  if (action === undefined) return null;
  return action ? <EcranAction id={action} onTermine={onTermine} /> : <EcranEntree entreeId={entreeId} gerer onTermine={onTermine} />;
}
