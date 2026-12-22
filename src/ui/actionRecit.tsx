// 6.19 : l'écran de l'Action. On l'ouvre avec un titre (et, si l'on veut, un défi), puis on joue
// des étapes : un test, du récit, une conséquence. Tout s'écrit au fil de l'eau dans le journal.
import { useEffect, useState } from 'preact/hooks';
import {
  ajouterEtape,
  bilan,
  fermerAction,
  ouvrirAction,
  retirerDerniereEtape,
  texteEtape,
  trancher,
  trancherTest,
  type ActionRecit,
  type Issue,
} from '../domaine/actionRecit';
import { CARACS, NOMS_CARACS_LONGS, type Carac } from '../domaine/bestiaire';
import { changerPv, listerHeros } from '../domaine/compagnie';
import { calculer, COMPETENCES, nomCompetence, type Heros } from '../domaine/heros';
import type { Id } from '../domaine/types';
import { base } from '../donnees/base';
import { t, tp } from '../i18n';
import { Bouton, Ecran } from './commun';
import { choisirMode, jeterD20, useDes } from './des';
import { derniereReponseOracle } from './oracle';
import { signalerHeros } from './compagnie';
import { effacerEntree } from '../domaine/journal';
import { PortraitDe } from './portrait';

type Quoi = { competence: string } | { carac: Carac };
const cleQuoi = (q: Quoi) => ('competence' in q ? `c:${q.competence}` : `k:${q.carac}`);
const quoiDeCle = (k: string): Quoi => (k.startsWith('c:') ? { competence: k.slice(2) } : { carac: k.slice(2) as Carac });
const libelleQuoi = (q: Quoi) => ('competence' in q ? nomCompetence(q.competence) : t('ar.carac', { carac: NOMS_CARACS_LONGS[q.carac] }));
const signe = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);

export function EcranAction({ id, onTermine }: { id?: Id; onTermine: () => void }) {
  const [a, setA] = useState<ActionRecit>();
  const [erreur, setErreur] = useState<string>();
  useEffect(() => {
    if (id) void base.actionsRecit.get(id).then((x) => (x ? setA(x) : setErreur(t('ar.introuvable'))));
  }, [id]);

  if (erreur) {
    return (
      <Ecran titre={t('ar.titre')}>
        <p class="alerte">{erreur}</p>
        <Bouton discret icone="retour" onClick={onTermine}>
          {t('commun.retour')}
        </Bouton>
      </Ecran>
    );
  }
  if (!id && !a) return <NouvelleAction onOuverte={setA} onAnnuler={onTermine} onErreur={setErreur} />;
  if (!a) return null;
  return <JouerAction a={a} setA={setA} onTermine={onTermine} />;
}

function NouvelleAction({ onOuverte, onAnnuler, onErreur }: { onOuverte: (a: ActionRecit) => void; onAnnuler: () => void; onErreur: (e: string) => void }) {
  const [titre, setTitre] = useState('');
  const [defi, setDefi] = useState(false);
  const [reussites, setReussites] = useState(3);
  const [echecs, setEchecs] = useState(2);
  return (
    <Ecran titre={t('ar.titre')}>
      <p class="champ-titre">{t('ar.nouvelle')}</p>
      <input class="saisie" value={titre} placeholder={t('ar.nouvelleInvite')} onInput={(e) => setTitre((e.target as HTMLInputElement).value)} />
      <p class="contexte">{t('ar.nouvelleAide')}</p>
      <label class="case">
        <input type="checkbox" checked={defi} onChange={(e) => setDefi((e.target as HTMLInputElement).checked)} />
        {t('ar.defi')}
      </label>
      {defi && (
        <div class="carte">
          <p class="contexte">{t('ar.defiAide')}</p>
          <Compteur libelle={t('ar.reussitesVoulues')} valeur={reussites} onChange={setReussites} />
          <Compteur libelle={t('ar.echecsPermis')} valeur={echecs} onChange={setEchecs} />
        </div>
      )}
      <div class="rangee">
        <Bouton
          onClick={async () => {
            try {
              onOuverte(await ouvrirAction(base, titre, defi ? { reussites, echecs } : undefined));
            } catch (e) {
              onErreur(e instanceof Error ? e.message : String(e));
            }
          }}
        >
          {t('ar.commencer')}
        </Bouton>
        <Bouton discret onClick={onAnnuler}>
          {t('commun.annuler')}
        </Bouton>
      </div>
    </Ecran>
  );
}

function Compteur({ libelle, valeur, onChange, min = 1, max = 9 }: { libelle: string; valeur: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div class="ar-compteur">
      <span>{libelle}</span>
      <button class="choix" aria-label="−" onClick={() => onChange(Math.max(min, valeur - 1))}>
        −
      </button>
      <strong>{valeur}</strong>
      <button class="choix" aria-label="+" onClick={() => onChange(Math.min(max, valeur + 1))}>
        +
      </button>
    </div>
  );
}

function JouerAction({ a, setA, onTermine }: { a: ActionRecit; setA: (a: ActionRecit) => void; onTermine: () => void }) {
  const [onglet, setOnglet] = useState<'test' | 'recit' | 'consequence'>('test');
  const [clore, setClore] = useState(false);
  const [effacer, setEffacer] = useState(false);
  const [heros, setHeros] = useState<Heros[]>([]);
  useEffect(() => {
    void listerHeros(base).then((hs) => setHeros(hs.filter((h) => h.actif)));
  }, [a.etapes.length]);
  const b = bilan(a);
  const close = Boolean(a.fermeeLe);

  return (
    // 6.31 : une Action a son cadre, comme un événement : une photo ou une courte vidéo.
    <Ecran titre={a.titre} photo={<PortraitDe famille="moment" cibleId={a.entreeId} nom={a.titre} />}>
      {a.defi && (
        <div class="ar-defi" aria-label={t('ar.compteDefi', { r: b.reussites, rmax: a.defi.reussites, e: b.echecs, emax: a.defi.echecs })}>
          <span class="ar-pips">
            {Array.from({ length: a.defi.reussites }, (_, i) => (
              <span key={i} class={i < b.reussites ? 'pip reussi' : 'pip'}>
                ✓
              </span>
            ))}
          </span>
          <span class="ar-pips">
            {Array.from({ length: a.defi.echecs }, (_, i) => (
              <span key={i} class={i < b.echecs ? 'pip rate' : 'pip'}>
                ✗
              </span>
            ))}
          </span>
        </div>
      )}
      {b.verdict && !close && <p class={b.verdict === 'reussie' ? 'carte info' : 'alerte'}>{t(b.verdict === 'reussie' ? 'ar.defiGagne' : 'ar.defiPerdu')}</p>}

      <div class="bloc ar-etapes">
        {a.etapes.length === 0 && <p class="contexte">{t('ar.aucune')}</p>}
        {a.etapes.map((e, i) => (
          <div key={i} class={`ar-etape ar-${e.sorte}`}>
            <p>{texteEtape(e)}</p>
            {e.sorte === 'test' && e.reussi === undefined && !close && (
              <div class="rangee">
                <span class="contexte">{t('ar.trancherQ')}</span>
                <button class="choix" onClick={async () => setA(await trancherTest(base, a.id, i, true))}>
                  {t('ar.reussiBouton')}
                </button>
                <button class="choix" onClick={async () => setA(await trancherTest(base, a.id, i, false))}>
                  {t('ar.rateBouton')}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {close ? (
        <p class="contexte">{t('ar.close')}</p>
      ) : (
        <>
          <div class="ar-onglets" role="tablist">
            {(['test', 'recit', 'consequence'] as const).map((o) => (
              <button key={o} role="tab" aria-selected={onglet === o} class={onglet === o ? 'choix actif' : 'choix'} onClick={() => setOnglet(o)}>
                {t(`ar.onglet.${o}`)}
              </button>
            ))}
          </div>
          {onglet === 'test' && <PanneauTest a={a} heros={heros} setA={setA} />}
          {onglet === 'recit' && <PanneauRecit a={a} setA={setA} />}
          {onglet === 'consequence' && <PanneauConsequence a={a} heros={heros} setA={setA} />}

          {a.etapes.length > 0 && (
            <Bouton discret onClick={async () => setA(await retirerDerniereEtape(base, a.id))}>
              {t('ar.retirer')}
            </Bouton>
          )}
          {clore ? (
            <div class="carte">
              <p>{t('ar.cloreQ')}</p>
              <div class="rangee">
                {(['reussie', 'ratee', 'finie'] as Issue[]).map((i) => (
                  <Bouton key={i} discret={b.verdict ? b.verdict !== i : i !== 'finie'} onClick={async () => setA(await fermerAction(base, a.id, i))}>
                    {t(`ar.issue.${i}`)}
                  </Bouton>
                ))}
              </div>
            </div>
          ) : (
            <Bouton onClick={() => setClore(true)}>{t('ar.clore')}</Bouton>
          )}
        </>
      )}
      {effacer ? (
        <div class="carte">
          <p>{t('ar.effacerQ', { titre: a.titre })}</p>
          <div class="rangee">
            <Bouton
              onClick={async () => {
                await effacerEntree(base, a.entreeId);
                onTermine();
              }}
            >
              {t('ar.effacerOui')}
            </Bouton>
            <Bouton discret onClick={() => setEffacer(false)}>
              {t('commun.garder')}
            </Bouton>
          </div>
        </div>
      ) : (
        <Bouton discret icone="effacer" onClick={() => setEffacer(true)}>
          {t('ar.effacer')}
        </Bouton>
      )}
      <Bouton discret icone="retour" onClick={onTermine}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}

function PanneauTest({ a, heros, setA }: { a: ActionRecit; heros: Heros[]; setA: (a: ActionRecit) => void }) {
  const des = useDes();
  const [herosId, setHerosId] = useState<Id>();
  const [quoi, setQuoi] = useState('c:Athlétisme');
  const [dd, setDd] = useState('');
  const [bonus, setBonus] = useState(0);
  const h = heros.find((x) => x.id === herosId) ?? heros[0];
  if (!h) return <p class="contexte">{t('compagnie.personne')}</p>;
  const v = calculer(h);
  const q = quoiDeCle(quoi);
  const mod = 'competence' in q ? (v.comp[q.competence] ?? 0) : v.mod[q.carac];
  const ddNum = dd.trim() ? Math.max(1, Math.min(40, Number(dd) || 0)) : undefined;
  return (
    <div class="carte ar-panneau">
      <p class="champ-titre">{t('ar.qui')}</p>
      <div class="rangee ar-heros">
        {heros.map((x) => (
          <button key={x.id} class={x.id === h.id ? 'choix actif' : 'choix'} onClick={() => setHerosId(x.id)}>
            {x.nom}
          </button>
        ))}
      </div>
      <p class="champ-titre">{t('ar.quoi')}</p>
      <select class="saisie" value={quoi} onChange={(e) => setQuoi((e.target as HTMLSelectElement).value)}>
        {COMPETENCES.map((c) => (
          <option key={c.nom} value={cleQuoi({ competence: c.nom })}>
            {nomCompetence(c.nom)} ({signe(v.comp[c.nom] ?? 0)})
          </option>
        ))}
        {CARACS.map((k) => (
          <option key={k} value={cleQuoi({ carac: k })}>
            {libelleQuoi({ carac: k })} ({signe(v.mod[k])})
          </option>
        ))}
      </select>
      <div class="ar-ligne">
        <label class="ar-dd">
          <span>{t('ar.ddFacultatif')}</span>
          <input class="saisie" inputMode="numeric" value={dd} onInput={(e) => setDd((e.target as HTMLInputElement).value.replace(/[^0-9]/g, '').slice(0, 2))} />
        </label>
        <Compteur libelle={t('ar.bonus')} valeur={bonus} onChange={setBonus} min={-10} max={10} />
      </div>
      <div class="plateau-actions">
        {(['desavantage', 'normal', 'avantage'] as const).map((m) => (
          <button key={m} class={des.mode === m ? 'choix actif' : 'choix'} onClick={() => choisirMode(m)}>
            {t(`des.${m}`)}
          </button>
        ))}
      </div>
      <Bouton
        icone="des"
        onClick={async () => {
          const libelle = libelleQuoi(q);
          const l = jeterD20(`${h.nom} : ${libelle}`, mod + bonus);
          const reussi = trancher(l.total, ddNum);
          setA(
            await ajouterEtape(base, a.id, {
              sorte: 'test',
              heros: h.nom,
              quoi: q,
              libelle: bonus ? `${libelle} (${signe(bonus)})` : libelle,
              total: l.total,
              ...(ddNum !== undefined ? { dd: ddNum } : {}),
              ...(reussi !== undefined ? { reussi } : {}),
            }),
          );
        }}
      >
        {t('ar.lancer')} ({signe(mod + bonus)})
      </Bouton>
    </div>
  );
}

function PanneauRecit({ a, setA }: { a: ActionRecit; setA: (a: ActionRecit) => void }) {
  const [texte, setTexte] = useState('');
  const oracle = derniereReponseOracle();
  return (
    <div class="carte ar-panneau">
      <textarea class="saisie" rows={3} placeholder={t('ar.recitInvite')} value={texte} onInput={(e) => setTexte((e.target as HTMLTextAreaElement).value)} />
      <Bouton
        desactive={!texte.trim()}
        onClick={async () => {
          setA(await ajouterEtape(base, a.id, { sorte: 'recit', texte: texte.trim() }));
          setTexte('');
        }}
      >
        {t('ar.noter')}
      </Bouton>
      {oracle && (
        <Bouton discret onClick={async () => setA(await ajouterEtape(base, a.id, { sorte: 'oracle', texte: oracle }))}>
          {t('ar.oracle')}
        </Bouton>
      )}
    </div>
  );
}

function PanneauConsequence({ a, heros, setA }: { a: ActionRecit; heros: Heros[]; setA: (a: ActionRecit) => void }) {
  const [herosId, setHerosId] = useState<Id>();
  const [n, setN] = useState(5);
  const [perte, setPerte] = useState(true);
  const [heures, setHeures] = useState(1);
  const h = heros.find((x) => x.id === herosId) ?? heros[0];
  return (
    <div class="carte ar-panneau">
      {h && (
        <>
          <p class="champ-titre">{t('ar.surQui')}</p>
          <div class="rangee ar-heros">
            {heros.map((x) => (
              <button key={x.id} class={x.id === h.id ? 'choix actif' : 'choix'} onClick={() => setHerosId(x.id)}>
                {x.nom} · {x.pv.actuels}/{calculer(x).pvMax}
              </button>
            ))}
          </div>
          <div class="rangee">
            <button class={perte ? 'choix actif' : 'choix'} onClick={() => setPerte(true)}>
              {t('ar.perd')}
            </button>
            <button class={!perte ? 'choix actif' : 'choix'} onClick={() => setPerte(false)}>
              {t('ar.regagne')}
            </button>
          </div>
          <Compteur libelle="PV" valeur={n} onChange={setN} min={1} max={200} />
          <Bouton
            onClick={async () => {
              const delta = perte ? -n : n;
              await changerPv(base, h.id, delta);
              signalerHeros();
              setA(await ajouterEtape(base, a.id, { sorte: 'pv', heros: h.nom, delta }));
            }}
          >
            {t('ar.pvPoser', { sens: perte ? t('ar.perd') : t('ar.regagne'), n })}
          </Bouton>
        </>
      )}
      <p class="champ-titre">{t('ar.temps')}</p>
      <Compteur libelle="h" valeur={heures} onChange={setHeures} min={1} max={24} />
      <Bouton discret onClick={async () => setA(await ajouterEtape(base, a.id, { sorte: 'temps', heures }))}>
        {tp('ar.tempsPoser', heures)}
      </Bouton>
    </div>
  );
}
