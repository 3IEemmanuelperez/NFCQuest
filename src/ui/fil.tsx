// Badge Fil : ouvrir un fil narratif, ou faire évoluer un fil ouvert ; carnet des fils.
import { useEffect, useState } from 'preact/hooks';
import {
  contexteRencontre,
  evoluerFil,
  listerFils,
  listerLieux,
  listerPnjs,
  nomsDuFil,
  ouvrirFil,
  filsOuverts,
} from '../domaine/jeu';
import {
  HORLOGE_PAR_DEFAUT,
  horlogePleine,
  NATURES,
  nomNature,
  nomSorteEvolution,
  proposerEvolutions,
  surpriseFil,
  type EvolutionProposee,
  type Fil,
  type Horloge,
  type NatureFil,
  type SorteEvolution,
  type StatutFil,
} from '../domaine/fils';
import type { Lieu } from '../domaine/lieux';
import type { Pnj } from '../domaine/pnj';
import type { Indice } from '../domaine/trouvailles';
import type { Id } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { EcranEntree } from './EcranEntree';
import { t } from '../i18n';

export function EcranFil({ entreeId, onTermine }: { entreeId: Id; onTermine: () => void }) {
  const [version, setVersion] = useState(0);
  return (
    <EcranEntree
      entreeId={entreeId}
      rafraichir={version}
      invite={t('fil.invite')}
      avant={<Fils entreeId={entreeId} onNote={() => setVersion((v) => v + 1)} />}
      onTermine={onTermine}
    />
  );
}

export function PointsHorloge({ h }: { h: Horloge }) {
  return (
    <span class="horloge" aria-label={t('fil.horlogeAria', { remplis: h.remplis, segments: h.segments })}>
      {Array.from({ length: h.segments }, (_, i) => (
        <span key={i} class={i < h.remplis ? 'segment plein' : 'segment'} />
      ))}
    </span>
  );
}

type Vue =
  | { type: 'liste' }
  | { type: 'nouveau' }
  | { type: 'fil'; fil: Fil }
  | { type: 'fait'; fil: Fil; texte: string; eclate: boolean };

function Fils({ entreeId, onNote }: { entreeId: Id; onNote: () => void }) {
  const [fils, setFils] = useState<Fil[]>();
  const [vue, setVue] = useState<Vue>({ type: 'liste' });

  useEffect(() => {
    filsOuverts(base).then((ouverts) => {
      setFils(ouverts);
      if (ouverts.length === 0) setVue({ type: 'nouveau' });
    });
  }, []);
  if (!fils) return null;

  if (vue.type === 'nouveau') {
    return (
      <NouveauFil
        entreeId={entreeId}
        {...(fils.length ? { onAnnuler: () => setVue({ type: 'liste' }) } : {})}
        onOuvert={(fil) => {
          setVue({ type: 'fait', fil, texte: t('fil.ouvertNote'), eclate: false });
          onNote();
        }}
      />
    );
  }
  if (vue.type === 'fil') {
    return (
      <EvoluerFil
        entreeId={entreeId}
        fil={vue.fil}
        onRetour={() => setVue({ type: 'liste' })}
        onEvolue={(fil, texte, eclate) => {
          setVue({ type: 'fait', fil, texte, eclate });
          onNote();
        }}
      />
    );
  }
  if (vue.type === 'fait') {
    return (
      <div class="carte fil">
        <p class="meteo-titre">{vue.fil.titre}</p>
        <p class="contexte">
          {nomNature(vue.fil.nature)}
          {vue.fil.statut !== 'ouvert' ? ` · ${nomStatut(vue.fil.statut)}` : ''}
        </p>
        {vue.fil.horloge && <PointsHorloge h={vue.fil.horloge} />}
        <p class="presage">{vue.texte}</p>
        {vue.eclate && (
          <p class="carte alerte">
            {t('fil.eclate')}
          </p>
        )}
      </div>
    );
  }

  return (
    <div class="carte fil">
      <h2>{t('fil.ouverts')}</h2>
      {fils.map((f) => (
        <button key={f.id} class="proposition" onClick={() => setVue({ type: 'fil', fil: f })}>
          <span class="proposition-titre">
            {f.titre} {f.horloge && <PointsHorloge h={f.horloge} />}
          </span>
          <span class="proposition-texte">
            {nomNature(f.nature)}
            {f.evolutions.length > 1 ? ` · ${nomSorteEvolution(f.evolutions.at(-1)!.sorte)}` : ''}
          </span>
        </button>
      ))}
      <Bouton icone="ajouter" onClick={() => setVue({ type: 'nouveau' })}>
        {t('fil.nouveau')}
      </Bouton>
    </div>
  );
}

// ---------------------------------------------------------------- nouveau fil

function NouveauFil({
  entreeId,
  onOuvert,
  onAnnuler,
}: {
  entreeId: Id;
  onOuvert: (f: Fil) => void;
  onAnnuler?: () => void;
}) {
  const [titre, setTitre] = useState('');
  const [nature, setNature] = useState<NatureFil>('promesse');
  const [horloge, setHorloge] = useState<number>(0);
  const [pnjs, setPnjs] = useState<Pnj[]>([]);
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [indices, setIndices] = useState<Indice[]>([]);
  const [choisis, setChoisis] = useState(new Set<Id>());

  useEffect(() => {
    (async () => {
      const ctx = await contexteRencontre(base);
      const tous = await listerPnjs(base);
      // Les gens d'ici d'abord, puis les plus récemment rencontrés.
      const ici = ctx.lieu ? tous.filter((p) => p.lieuId === ctx.lieu!.id) : [];
      setPnjs([...ici, ...tous.filter((p) => !ici.includes(p))].slice(0, 8));
      setLieux((await listerLieux(base)).slice(0, 6));
      const libres = (await base.indices.toArray()).filter((i) => !i.filId);
      setIndices(libres.sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, 6));
    })();
  }, []);

  const basculer = (id: Id) =>
    setChoisis((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const puces = <T extends { id: Id }>(liste: T[], nom: (x: T) => string) => (
    <div class="grille-choix">
      {liste.map((x) => (
        <button key={x.id} class={choisis.has(x.id) ? 'choix actif' : 'choix'} onClick={() => basculer(x.id)}>
          {nom(x)}
        </button>
      ))}
    </div>
  );

  const ouvrir = async () =>
    onOuvert(
      await ouvrirFil(base, entreeId, {
        titre,
        nature,
        pnjIds: pnjs.filter((p) => choisis.has(p.id)).map((p) => p.id),
        lieuIds: lieux.filter((l) => choisis.has(l.id)).map((l) => l.id),
        indiceIds: indices.filter((i) => choisis.has(i.id)).map((i) => i.id),
        ...(horloge ? { horloge } : {}),
      }),
    );

  return (
    <div class="carte fil">
      <h2>{t('fil.jePromets')}</h2>
      <input
        class="saisie"
        placeholder={t('fil.enUnePhrase')}
        value={titre}
        onInput={(e) => setTitre((e.target as HTMLInputElement).value)}
      />
      <div class="grille-choix">
        {NATURES.map((n) => (
          <button key={n} class={n === nature ? 'choix actif' : 'choix'} onClick={() => setNature(n)}>
            {nomNature(n)}
          </button>
        ))}
      </div>
      <h2>{t('fil.horloge')}</h2>
      <div class="grille-choix quatre">
        {[0, HORLOGE_PAR_DEFAUT, 6, 8].map((n) => (
          <button key={n} class={n === horloge ? 'choix actif' : 'choix'} onClick={() => setHorloge(n)}>
            {n ? `${n}` : t('commun.aucune').toLowerCase()}
          </button>
        ))}
      </div>
      {pnjs.length > 0 && (
        <>
          <h2>{t('fil.qui')}</h2>
          {puces(pnjs, (p) => p.nom)}
        </>
      )}
      {lieux.length > 0 && (
        <>
          <h2>{t('fil.ou')}</h2>
          {puces(lieux, (l) => l.nom)}
        </>
      )}
      {indices.length > 0 && (
        <>
          <h2>{t('fil.indices')}</h2>
          {puces(indices, (i) => i.texte)}
        </>
      )}
      <Bouton desactive={!titre.trim()} onClick={ouvrir}>
        {t('fil.ouvrir')}
      </Bouton>
      {onAnnuler && (
        <Bouton discret icone="retour" onClick={onAnnuler}>
          {t('fil.ouverts')}
        </Bouton>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- faire évoluer

/** Le statut d'un fil, en minuscules (« résolu »). */
const nomStatut = (s: StatutFil): string => t(`fil.statut.${s}`);

const SORTES_MAIN: SorteEvolution[] = ['complication', 'aide', 'revelation', 'note'];

function EvoluerFil({
  entreeId,
  fil,
  onEvolue,
  onRetour,
}: {
  entreeId: Id;
  fil: Fil;
  onEvolue: (f: Fil, texte: string, eclate: boolean) => void;
  onRetour: () => void;
}) {
  const [noms, setNoms] = useState<{ pnjs: string[]; lieux: string[] }>({ pnjs: [], lieux: [] });
  const [sorte, setSorte] = useState<SorteEvolution>('complication');
  const [texte, setTexte] = useState('');
  const [aide, setAide] = useState<{ type: 'aucune' } | { type: 'liste'; l: EvolutionProposee[] } | { type: 'surprise'; e: EvolutionProposee }>({
    type: 'aucune',
  });

  useEffect(() => {
    nomsDuFil(base, fil).then(setNoms);
  }, [fil.id]);

  const noter = async (s: SorteEvolution, t: string) => {
    const r = await evoluerFil(base, entreeId, fil.id, s, t);
    onEvolue(r.fil, t || nomSorteEvolution(s), r.eclate);
  };

  return (
    <div class="carte fil">
      <p class="meteo-titre">{fil.titre}</p>
      <p class="contexte">
        {nomNature(fil.nature)}
        {[...noms.pnjs, ...noms.lieux].length ? ` · ${[...noms.pnjs, ...noms.lieux].join(', ')}` : ''}
      </p>
      {fil.horloge && <PointsHorloge h={fil.horloge} />}
      {horlogePleine(fil) && <p class="contexte">{t('fil.pleine')}</p>}
      <ul class="regles">
        {fil.evolutions.slice(-3).map((e) => (
          <li key={e.le}>
            {nomSorteEvolution(e.sorte)}
            {e.texte ? t('commun.suite', { texte: e.texte }) : ''}
            {e.jour ? t('fil.duJour', { n: e.jour }) : ''}
          </li>
        ))}
      </ul>

      {aide.type === 'liste' && (
        <>
          {aide.l.map((e) => (
            <button key={e.sorte} class="proposition" onClick={() => noter(e.sorte, e.texte)}>
              <span class="proposition-titre">{nomSorteEvolution(e.sorte)}</span>
              <span class="proposition-texte">{e.texte}</span>
            </button>
          ))}
          <Bouton discret onClick={() => setAide({ type: 'aucune' })}>
            {t('commun.aucune')}
          </Bouton>
        </>
      )}
      {aide.type === 'surprise' && (
        <>
          <p class="presage">
            {nomSorteEvolution(aide.e.sorte)}
            {t('commun.suite', { texte: aide.e.texte })}
          </p>
          <div class="rangee">
            <Bouton onClick={() => noter(aide.e.sorte, aide.e.texte)}>{t('commun.garder')}</Bouton>
            <Bouton discret onClick={() => setAide({ type: 'aucune' })}>
              {t('commun.non')}
            </Bouton>
          </div>
        </>
      )}

      {aide.type === 'aucune' && (
        <>
          <h2>{t('fil.ceQuiChange')}</h2>
          <div class="grille-choix">
            {SORTES_MAIN.map((s) => (
              <button key={s} class={s === sorte ? 'choix actif' : 'choix'} onClick={() => setSorte(s)}>
                {nomSorteEvolution(s)}
              </button>
            ))}
          </div>
          <input
            class="saisie"
            placeholder={t('fil.phraseFacultatif')}
            value={texte}
            onInput={(e) => setTexte((e.target as HTMLInputElement).value)}
          />
          <Bouton onClick={() => noter(sorte, texte)}>{t('commun.noter')}</Bouton>
          <div class="rangee">
            <Bouton discret onClick={() => setAide({ type: 'liste', l: proposerEvolutions(noms, Math.random) })}>
              {t('commun.trois')}
            </Bouton>
            <Bouton discret onClick={() => setAide({ type: 'surprise', e: surpriseFil(noms, Math.random) })}>
              {t('commun.surprise')}
            </Bouton>
          </div>
          <div class="rangee">
            <Bouton discret onClick={() => noter('resolution', texte)}>
              {t('fil.resolu')}
            </Bouton>
            <Bouton discret onClick={() => noter('abandon', texte)}>
              {t('fil.abandonne')}
            </Bouton>
          </div>
          <Bouton discret icone="retour" onClick={onRetour}>
            {t('fil.ouverts')}
          </Bouton>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- carnet des fils

export function EcranCarnetFils({ onTermine }: { onTermine: () => void }) {
  const [fils, setFils] = useState<Fil[]>();
  const [ouvert, setOuvert] = useState<Fil>();
  useEffect(() => {
    listerFils(base).then(setFils);
  }, []);
  if (!fils) return null;

  if (ouvert) {
    return (
      <Ecran titre={ouvert.titre}>
        <p class="contexte">
          {nomNature(ouvert.nature)} · {nomStatut(ouvert.statut)}
        </p>
        {ouvert.horloge && <PointsHorloge h={ouvert.horloge} />}
        <div class="bloc">
          {ouvert.evolutions.map((e) => (
            <p key={e.le} class="ligne-joueur">
              {e.jour ? t('fil.jourDe', { n: e.jour }) : ''}
              {nomSorteEvolution(e.sorte)}
              {e.texte ? t('commun.suite', { texte: e.texte }) : ''}
            </p>
          ))}
        </div>
        <Bouton discret onClick={() => setOuvert(undefined)}>
          {t('commun.retour')}
        </Bouton>
      </Ecran>
    );
  }

  return (
    <Ecran titre={t('fil.titre')}>
      {fils.length === 0 ? (
        <p class="contexte">{t('fil.aucun')}</p>
      ) : (
        <div class="bloc">
          {fils.map((f) => (
            <button key={f.id} class="ligne" onClick={() => setOuvert(f)}>
              <span class="pastille b-fil" aria-hidden="true" />
              <span class="ligne-texte">
                <span class="ligne-resume">{f.titre}</span>
                <span class="ligne-joueur">
                  {nomNature(f.nature)}
                  {f.statut !== 'ouvert' ? ` · ${nomStatut(f.statut)}` : ''}
                </span>
              </span>
              {f.horloge && <PointsHorloge h={f.horloge} />}
            </button>
          ))}
        </div>
      )}
      <Bouton discret onClick={onTermine}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}
