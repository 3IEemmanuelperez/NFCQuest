// Badge Trouvaille : un objet, des pièces ou un indice ; à la main, en 3 propositions ou en Surprise.
import { useEffect, useState } from 'preact/hooks';
import {
  ajouterTrouvaille,
  ajusterBourse,
  changerQuantite,
  contexteRencontre,
  lireBourse,
  listerObjets,
} from '../domaine/jeu';
import {
  libelleBourse,
  libelleTrouvaille,
  nomSorte,
  proposerTrouvailles,
  SORTES,
  genererTrouvaille,
  type Bourse,
  type ContexteTrouvaille,
  type Indice,
  type Objet,
  type SorteObjet,
  type Trouvaille,
} from '../domaine/trouvailles';
import type { Id } from '../domaine/types';
import { base } from '../donnees/base';
import { niveauxCompagnie } from '../domaine/compagnie';
import { Bouton, Ecran } from './commun';
import { EcranEntree } from './EcranEntree';
import { TrouvaillesDeLAventure } from './aventureJeu';
import { PortraitDe } from './portrait';
import { cleObjet } from '../domaine/images';
import { t } from '../i18n';

export function EcranTrouvaille({ entreeId, onTermine }: { entreeId: Id; onTermine: () => void }) {
  const [version, setVersion] = useState(0);
  return (
    <EcranEntree
      entreeId={entreeId}
      rafraichir={version}
      invite={t('trouvaille.invite')}
      avant={<Trouver entreeId={entreeId} onAjout={() => setVersion((v) => v + 1)} />}
      onTermine={onTermine}
    />
  );
}

type Onglet = 'objet' | 'pieces' | 'indice';
type Aide = { type: 'aucune' } | { type: 'propositions'; liste: Trouvaille[] } | { type: 'surprise'; tr: Trouvaille };

const nombre = (v: string) => Number(v.replace(/\D/g, '')) || 0;

function Trouver({ entreeId, onAjout }: { entreeId: Id; onAjout: () => void }) {
  const [ctx, setCtx] = useState<ContexteTrouvaille>();
  const [niveau, setNiveau] = useState(1);
  const [ajouts, setAjouts] = useState<string[]>([]);
  const [onglet, setOnglet] = useState<Onglet>('objet');
  const [aide, setAide] = useState<Aide>({ type: 'aucune' });
  const [nom, setNom] = useState('');
  const [quantite, setQuantite] = useState(1);
  const [sorte, setSorte] = useState<SorteObjet>('equipement');
  const [po, setPo] = useState('');
  const [pa, setPa] = useState('');
  const [pc, setPc] = useState('');
  const [indice, setIndice] = useState('');

  useEffect(() => {
    (async () => {
      const c = await contexteRencontre(base);
      setCtx({ ...(c.typeLieu ? { typeLieu: c.typeLieu } : {}), ...(c.terrain ? { terrain: c.terrain } : {}) });
      setNiveau(Math.max(...(await niveauxCompagnie(base))));
    })();
  }, []);
  if (!ctx) return null;

  const ajouter = async (tr: Trouvaille) => {
    await ajouterTrouvaille(base, entreeId, tr);
    setAjouts((a) => [...a, libelleTrouvaille(tr)]);
    setAide({ type: 'aucune' });
    setNom('');
    setQuantite(1);
    setPo('');
    setPa('');
    setPc('');
    setIndice('');
    onAjout();
  };

  return (
    <div class="carte trouvaille">
      <TrouvaillesDeLAventure
        entreeId={entreeId}
        onTrouve={(l) => {
          setAjouts((a) => [...a, l]);
          onAjout();
        }}
      />
      {ajouts.length > 0 && (
        <ul class="regles">
          {ajouts.map((a, i) => (
            <li key={i}>{t('trouvaille.ajoute', { quoi: a })}</li>
          ))}
        </ul>
      )}

      {aide.type === 'propositions' && (
        <>
          <h2>{t('trouvaille.trois')}</h2>
          {aide.liste.map((tr) => (
            <button key={libelleTrouvaille(tr)} class="proposition" onClick={() => ajouter(tr)}>
              <span class="proposition-titre">{libelleTrouvaille(tr)}</span>
              {tr.type === 'objet' && <span class="proposition-texte">{nomSorte(tr.sorte)}</span>}
            </button>
          ))}
          <Bouton discret onClick={() => setAide({ type: 'aucune' })}>
            {t('commun.aucune')}
          </Bouton>
        </>
      )}
      {aide.type === 'surprise' && (
        <>
          <h2>{t('commun.surprise')}</h2>
          <p class="meteo-titre">{libelleTrouvaille(aide.tr)}</p>
          <div class="rangee">
            <Bouton onClick={() => ajouter(aide.tr)}>{t('commun.garder')}</Bouton>
            <Bouton discret onClick={() => setAide({ type: 'aucune' })}>
              {t('commun.non')}
            </Bouton>
          </div>
        </>
      )}

      {aide.type === 'aucune' && (
        <>
          <h2>{ajouts.length ? t('trouvaille.autre') : t('trouvaille.jeTrouve')}</h2>
          <div class="grille-choix trois">
            {(['objet', 'pieces', 'indice'] as const).map((o) => (
              <button key={o} class={o === onglet ? 'choix actif' : 'choix'} onClick={() => setOnglet(o)}>
                {t(`trouvaille.${o}`)}
              </button>
            ))}
          </div>

          {onglet === 'objet' && (
            <>
              <div class="groupe">
                <div class="compteur">
                  <button class="choix" onClick={() => setQuantite((q) => Math.max(1, q - 1))} aria-label={t('trouvaille.moins')}>
                    −
                  </button>
                  <span>{quantite}</span>
                  <button class="choix" onClick={() => setQuantite((q) => q + 1)} aria-label={t('trouvaille.plus')}>
                    +
                  </button>
                </div>
                <input
                  class="saisie"
                  placeholder={t('trouvaille.quoi')}
                  value={nom}
                  onInput={(e) => setNom((e.target as HTMLInputElement).value)}
                />
              </div>
              <div class="grille-choix">
                {SORTES.map((s) => (
                  <button key={s} class={s === sorte ? 'choix actif' : 'choix'} onClick={() => setSorte(s)}>
                    {nomSorte(s)}
                  </button>
                ))}
              </div>
              <Bouton desactive={!nom.trim()} icone="inventaire" onClick={() => ajouter({ type: 'objet', nom, sorte, quantite })}>
                {t('trouvaille.inventaire')}
              </Bouton>
            </>
          )}
          {onglet === 'pieces' && (
            <>
              <ChampsPieces po={po} pa={pa} pc={pc} setPo={setPo} setPa={setPa} setPc={setPc} />
              <Bouton
                desactive={nombre(po) + nombre(pa) + nombre(pc) === 0}
                onClick={() => ajouter({ type: 'pieces', pieces: { po: nombre(po), pa: nombre(pa), pc: nombre(pc) } })}
              >
                {t('trouvaille.bourse')}
              </Bouton>
            </>
          )}
          {onglet === 'indice' && (
            <>
              <textarea
                class="saisie"
                rows={2}
                placeholder={t('trouvaille.remarque')}
                value={indice}
                onInput={(e) => setIndice((e.target as HTMLTextAreaElement).value)}
              />
              <Bouton desactive={!indice.trim()} icone="noter" onClick={() => ajouter({ type: 'indice', texte: indice })}>
                {t('trouvaille.noterIndice')}
              </Bouton>
            </>
          )}

          <div class="rangee">
            <Bouton
              discret
              onClick={() => setAide({ type: 'propositions', liste: proposerTrouvailles(ctx, niveau, Math.random) })}
            >
              {t('commun.trois')}
            </Bouton>
            <Bouton discret onClick={() => setAide({ type: 'surprise', tr: genererTrouvaille(ctx, niveau, Math.random) })}>
              {t('commun.surprise')}
            </Bouton>
          </div>
        </>
      )}
    </div>
  );
}

function ChampsPieces(p: {
  po: string;
  pa: string;
  pc: string;
  setPo: (v: string) => void;
  setPa: (v: string) => void;
  setPc: (v: string) => void;
}) {
  const champ = (libelle: string, v: string, set: (v: string) => void) => (
    <label class="champ">
      {libelle}
      <input class="saisie" inputMode="numeric" value={v} onInput={(e) => set((e.target as HTMLInputElement).value.replace(/\D/g, ''))} />
    </label>
  );
  return (
    <div class="rangee">
      {champ(t('trouvaille.or'), p.po, p.setPo)}
      {champ(t('trouvaille.argent'), p.pa, p.setPa)}
      {champ(t('trouvaille.cuivre'), p.pc, p.setPc)}
    </div>
  );
}

// ---------------------------------------------------------------- inventaire

export function EcranInventaire({ onTermine }: { onTermine: () => void }) {
  const [onglet, setOnglet] = useState<'objets' | 'bourse' | 'indices'>('objets');
  const [objets, setObjets] = useState<Objet[]>([]);
  const [bourse, setBourse] = useState<Bourse>();
  const [indices, setIndices] = useState<Indice[]>([]);
  const [po, setPo] = useState('');
  const [pa, setPa] = useState('');
  const [pc, setPc] = useState('');

  const charger = async () => {
    setObjets(await listerObjets(base));
    setBourse(await lireBourse(base));
    setIndices((await base.indices.toArray()).sort((a, b) => b.creeLe.localeCompare(a.creeLe)));
  };
  useEffect(() => {
    charger();
  }, []);
  if (!bourse) return null;

  const mouvement = async (signe: 1 | -1) => {
    setBourse(await ajusterBourse(base, { po: signe * nombre(po), pa: signe * nombre(pa), pc: signe * nombre(pc) }));
    setPo('');
    setPa('');
    setPc('');
  };

  return (
    <Ecran titre={t('inventaire.titre')}>
      <div class="grille-choix trois">
        {(['objets', 'bourse', 'indices'] as const).map((o) => (
          <button key={o} class={o === onglet ? 'choix actif' : 'choix'} onClick={() => setOnglet(o)}>
            {t(`inventaire.${o}`)}
          </button>
        ))}
      </div>

      {onglet === 'objets' &&
        (objets.length === 0 ? (
          <p class="contexte">{t('inventaire.vide')}</p>
        ) : (
          <div class="bloc">
            {objets.map((o) => (
              <div class="ligne" key={o.id}>
                {o.sorte === 'magique' ? (
                  <PortraitDe famille="objet" cibleId={cleObjet(o.nom)} nom={o.nom} petit />
                ) : (
                  <span class="pastille b-trouvaille" aria-hidden="true" />
                )}
                <span class="ligne-texte">
                  <span class="ligne-resume">{o.nom}</span>
                  <span class="ligne-joueur">
                    {nomSorte(o.sorte)}
                    {o.valeurPo ? t('inventaire.valeur', { n: o.valeurPo }) : ''}
                  </span>
                </span>
                <span class="compteur">
                  <button
                    class="choix"
                    aria-label={t('inventaire.unDeMoins', { nom: o.nom })}
                    onClick={async () => {
                      await changerQuantite(base, o.id, -1);
                      await charger();
                    }}
                  >
                    −
                  </button>
                  <span>{o.quantite}</span>
                  <button
                    class="choix"
                    aria-label={t('inventaire.unDePlus', { nom: o.nom })}
                    onClick={async () => {
                      await changerQuantite(base, o.id, 1);
                      await charger();
                    }}
                  >
                    +
                  </button>
                </span>
              </div>
            ))}
          </div>
        ))}

      {onglet === 'bourse' && (
        <div class="carte">
          <p class="meteo-titre">{libelleBourse(bourse)}</p>
          <ChampsPieces po={po} pa={pa} pc={pc} setPo={setPo} setPa={setPa} setPc={setPc} />
          <div class="rangee">
            <Bouton onClick={() => mouvement(1)}>{t('commun.ajouter')}</Bouton>
            <Bouton discret onClick={() => mouvement(-1)}>
              {t('inventaire.depenser')}
            </Bouton>
          </div>
        </div>
      )}

      {onglet === 'indices' &&
        (indices.length === 0 ? (
          <p class="contexte">{t('inventaire.aucunIndice')}</p>
        ) : (
          <div class="bloc">
            {indices.map((i) => (
              <p key={i.id} class="ligne">
                <span class="pastille b-fil" aria-hidden="true" />
                <span class="ligne-texte">
                  <span class="ligne-resume">{i.texte}</span>
                  {i.origine?.jour ? <span class="ligne-joueur">{t('commun.jour', { n: i.origine.jour })}</span> : null}
                </span>
              </p>
            ))}
          </div>
        ))}

      <Bouton discret onClick={onTermine}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}
