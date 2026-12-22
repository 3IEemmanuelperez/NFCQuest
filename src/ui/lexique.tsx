// 6.13 : le Lexique, un livre du Grimoire pour les relecteurs. On cherche une phrase telle qu'on l'a vue
// à l'écran, on la corrige ; l'original n'est jamais touché, et on y revient d'un geste.
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  abonnerLexique,
  blocCorrigeable,
  cleGlossaire,
  corriger,
  lireLexique,
  nombreDeCorrections,
  retablir,
  retablirTout,
  variablesDe,
  versionLexique,
  type Verdict,
} from '../domaine/lexique';
import { chargerGlossaireBrut, nomDuTerme, normaliser, type TermeGlossaire } from '../domaine/regles';
import { langue, LANGUES, t, texteOriginal, toutesLesCles, tp } from '../i18n';
import { Bouton } from './commun';

interface Phrase {
  cle: string;
  /** Où elle vit : la clé de l'interface, ou le terme du glossaire. */
  ou: string;
  original: string;
  famille: 'ui' | 'glossaire';
}

const PAR_PAGE = 40;

function phrasesDuGlossaire(g: TermeGlossaire[]): Phrase[] {
  const out: Phrase[] = [];
  for (const terme of g) {
    const nom = nomDuTerme(terme.terme);
    out.push({ cle: cleGlossaire(terme.id, 'terme'), ou: t('lexique.ouTerme', { terme: nom }), original: terme.terme, famille: 'glossaire' });
    terme.blocs.forEach((b, i) => {
      if (blocCorrigeable(b)) out.push({ cle: cleGlossaire(terme.id, i), ou: t('lexique.ouBloc', { terme: nom, n: i + 1 }), original: b.x, famille: 'glossaire' });
    });
  }
  return out;
}

export function EcranLexique({ onRetour }: { onRetour: () => void }) {
  const [, setV] = useState(versionLexique());
  useEffect(() => abonnerLexique(() => setV(versionLexique())), []);
  const [glossaire, setGlossaire] = useState<Phrase[]>([]);
  useEffect(() => {
    void chargerGlossaireBrut().then((g) => setGlossaire(phrasesDuGlossaire(g)));
  }, []);
  const [famille, setFamille] = useState<'ui' | 'glossaire'>('ui');
  const [requete, setRequete] = useState('');
  const [corrigees, setCorrigees] = useState(false);
  const [page, setPage] = useState(1);
  const [ouverte, setOuverte] = useState<string>();
  const [toutEffacer, setToutEffacer] = useState(false);

  const interface_ = useMemo<Phrase[]>(
    () => toutesLesCles().map((cle) => ({ cle, ou: cle, original: texteOriginal(cle) ?? cle, famille: 'ui' })),
    [],
  );
  const m = lireLexique()[langue()] ?? {};
  const texte = (p: Phrase) => m[p.cle] ?? p.original;

  const liste = useMemo(() => {
    const f = normaliser(requete.trim());
    return (famille === 'ui' ? interface_ : glossaire).filter(
      (p) =>
        (!corrigees || p.cle in m) &&
        (!f || normaliser(`${texte(p)} ${p.original} ${p.ou}`).includes(f)),
    );
  }, [famille, requete, corrigees, glossaire, versionLexique()]);

  const nom = LANGUES.find((l) => l.code === langue())?.nom ?? '';
  const n = nombreDeCorrections();
  const visibles = liste.slice(0, page * PAR_PAGE);

  return (
    <section class="ecran lexique">
      <p class="regle-fil">{t('lexique.fil')}</p>
      <h1>{t('lexique.titre', { langue: nom })}</h1>
      <p class="contexte">{t('lexique.intro')}</p>
      <div class="onglets-haut lexique-familles" role="tablist">
        {(['ui', 'glossaire'] as const).map((x) => (
          <button
            key={x}
            role="tab"
            aria-selected={famille === x}
            class={famille === x ? 'choix actif' : 'choix'}
            onClick={() => (setFamille(x), setPage(1), setOuverte(undefined))}
          >
            {t(`lexique.famille.${x}`)}
          </button>
        ))}
      </div>
      <input
        class="saisie"
        type="search"
        placeholder={t('lexique.chercher')}
        value={requete}
        onInput={(e) => (setRequete((e.target as HTMLInputElement).value), setPage(1))}
      />
      <label class="case">
        <input type="checkbox" checked={corrigees} onChange={(e) => (setCorrigees((e.target as HTMLInputElement).checked), setPage(1))} />
        {t('lexique.seulementCorrigees')}
      </label>
      <p class="contexte">
        {tp('lexique.trouvees', liste.length)} · {tp('lexique.corrigees', n)}
      </p>

      <div class="bloc lexique-liste">
        {visibles.map((p) =>
          ouverte === p.cle ? (
            <EditionPhrase key={p.cle} p={p} actuel={texte(p)} corrigee={p.cle in m} onFermer={() => setOuverte(undefined)} />
          ) : (
            <button key={p.cle} class={p.cle in m ? 'ligne lexique-phrase corrigee' : 'ligne lexique-phrase'} onClick={() => setOuverte(p.cle)}>
              <span class="ligne-texte">
                <span class="ligne-resume">{texte(p)}</span>
                <span class="ligne-joueur">
                  {p.cle in m && <span class="lexique-marque">{t('lexique.marque')} · </span>}
                  {p.ou}
                </span>
              </span>
            </button>
          ),
        )}
      </div>
      {!liste.length && <p class="contexte">{t('lexique.rien')}</p>}
      {liste.length > visibles.length && (
        <Bouton discret onClick={() => setPage(page + 1)}>
          {t('lexique.plus', { n: Math.min(PAR_PAGE, liste.length - visibles.length) })}
        </Bouton>
      )}

      {n > 0 &&
        (toutEffacer ? (
          <div class="carte">
            <p>{tp('lexique.toutRetablirQ', n, { langue: nom })}</p>
            <div class="rangee">
              <Bouton onClick={() => (retablirTout(), setToutEffacer(false), setOuverte(undefined))}>{t('lexique.toutRetablir')}</Bouton>
              <Bouton discret onClick={() => setToutEffacer(false)}>
                {t('commun.garder')}
              </Bouton>
            </div>
          </div>
        ) : (
          <Bouton discret onClick={() => setToutEffacer(true)}>
            {t('lexique.toutRetablir')}
          </Bouton>
        ))}
      <Bouton discret icone="retour" onClick={onRetour}>
        {t('regles.retour')}
      </Bouton>
    </section>
  );
}

function EditionPhrase({ p, actuel, corrigee, onFermer }: { p: Phrase; actuel: string; corrigee: boolean; onFermer: () => void }) {
  const [texte, setTexte] = useState(actuel);
  const [verdict, setVerdict] = useState<Verdict>('ok');
  const attendues = variablesDe(p.original);
  return (
    <div class="carte lexique-edition">
      <p class="contexte">{p.ou}</p>
      <textarea
        class="saisie"
        rows={Math.min(8, Math.max(2, Math.ceil(texte.length / 38)))}
        value={texte}
        aria-label={t('lexique.correction')}
        onInput={(e) => (setTexte((e.target as HTMLTextAreaElement).value), setVerdict('ok'))}
      />
      {attendues.length > 0 && <p class="contexte">{t('lexique.variables', { liste: attendues.join(' ') })}</p>}
      {verdict === 'vide' && <p class="alerte">{t('lexique.vide')}</p>}
      {verdict === 'variables' && <p class="alerte">{t('lexique.variablesManquent', { liste: attendues.join(' ') || t('lexique.aucune') })}</p>}
      {corrigee && (
        <p class="contexte lexique-origine">
          {t('lexique.origine')} {p.original}
        </p>
      )}
      <div class="rangee">
        <Bouton
          onClick={() => {
            const v = corriger(p.cle, p.original, texte);
            setVerdict(v);
            if (v === 'ok') onFermer();
          }}
        >
          {t('lexique.enregistrer')}
        </Bouton>
        {corrigee && (
          <Bouton discret onClick={() => (retablir(p.cle), onFermer())}>
            {t('lexique.retablir')}
          </Bouton>
        )}
        <Bouton discret onClick={onFermer}>
          {t('commun.annuler')}
        </Bouton>
      </div>
    </div>
  );
}
