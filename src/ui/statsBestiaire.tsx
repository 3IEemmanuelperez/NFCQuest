// 6.54 : la page 2 des Statistiques : le Bestiaire en chiffres. Combien de monstres et d'antagonistes, d'où ils
// viennent, le bilan des combats en anneau, les fiches par FP (un toucher ouvre la fiche), et les créatures
// rencontrées. Comme la page des combats : des chiffres qui montent, des anneaux qui se remplissent.
import { useEffect, useState } from 'preact/hooks';
import { FPS, libelleFp, type Fp } from '../domaine/combat';
import { listerAntagonistes } from '../domaine/compagnie';
import { statistiquesBestiaire, type EntreeBestiaire, type StatsBestiaire } from '../domaine/statistiques';
import { chargerBestiaireComplet, estAntagonisteCreature, SRD, universDe } from '../domaine/univers';
import { base } from '../donnees/base';
import { t, tp } from '../i18n';
import { Pastille } from './creatures';
import { allerA } from './navigation';
import { Anneau, Carte, Chiffre, nf, Rien } from './statistiques';

/** Un anneau en parts de couleur, qui se remplissent l'une après l'autre sur un fond. */
function AnneauParts({ parts, fond, children }: { parts: { valeur: number; couleur: string }[]; fond: string; children?: preact.ComponentChildren }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const total = parts.reduce((s, p) => s + p.valeur, 0);
  let deja = 0;
  return (
    <div class="sb-anneau">
      <svg viewBox="0 0 128 128" role="img">
        <circle cx="64" cy="64" r={r} class="sb-anneau-fond" style={{ stroke: fond }} />
        {total > 0 &&
          parts.map((p, i) => {
            const l = (p.valeur / total) * c;
            const el = (
              <circle
                key={i}
                cx="64"
                cy="64"
                r={r}
                class="sb-part"
                style={{ stroke: p.couleur, animationDelay: `${250 + i * 450}ms` }}
                stroke-dasharray={`${Math.max(0, l - (parts.length > 1 && l > 3 ? 1.5 : 0))} ${c}`}
                stroke-dashoffset={-deja}
                transform="rotate(-90 64 64)"
              />
            );
            deja += l;
            return p.valeur > 0 ? el : null;
          })}
      </svg>
      <div class="sb-anneau-centre">{children}</div>
    </div>
  );
}

function Legende({ lignes }: { lignes: { couleur: string; nom: string; n: number; part?: number }[] }) {
  return (
    <ul class="sb-legende">
      {lignes.map((l, i) => (
        <li key={l.nom} style={{ animationDelay: `${300 + i * 90}ms` }}>
          <span class="sb-puce" style={{ background: l.couleur }} />
          <span class="sb-legende-nom">{l.nom}</span>
          <strong>
            <Chiffre n={l.n} />
          </strong>
          {l.part !== undefined && (
            <span class="sb-pc">
              <Chiffre n={l.part * 100} /> %
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const ouvrir = (e: EntreeBestiaire) =>
  allerA(e.sorte === 'heros' ? { onglet: 'grimoire', haut: 'bestiaire', ficheAntagoniste: e.id } : { onglet: 'grimoire', haut: 'bestiaire', ficheCreature: e.id });

function LigneFiche({ e, couleur, droite, i }: { e: EntreeBestiaire; couleur: string; droite?: preact.ComponentChildren; i: number }) {
  return (
    <button class="ligne sb-fiche" style={{ animationDelay: `${Math.min(i, 20) * 35}ms` }} onClick={() => ouvrir(e)}>
      <Pastille couleur={couleur} />
      <span class="ligne-texte">
        <span class="ligne-resume">
          {e.antagoniste && (
            <span class="ico" aria-hidden="true">
              ⚜︎
            </span>
          )}
          {e.nom}
        </span>
      </span>
      {droite && <span class="ligne-heure">{droite}</span>}
    </button>
  );
}

// Retrouvés au retour d'une fiche : le palier choisi.
let fpChoisi: number | undefined;

/** Les fiches par FP : des colonnes qui poussent (racine carrée, pour voir aussi les rares grands FP). Un toucher choisit un palier. */
function ParFp({ s, couleurs }: { s: StatsBestiaire; couleurs: Map<string, string> }) {
  const plusGros = s.parFp.reduce((m, p, i) => (p.fiches.length > (s.parFp[m]?.fiches.length ?? 0) ? i : m), 0);
  const [i, setI] = useState(fpChoisi ?? plusGros);
  const choisir = (k: number) => {
    fpChoisi = k;
    setI(k);
  };
  const max = Math.max(1, ...s.parFp.map((p) => p.fiches.length));
  const p = s.parFp[i]!;
  const reperes = new Set(['0', '1', '5', '10', '15', '20', '25', '30']);
  return (
    <Carte icone="◭" titre={t('sb.parFp')}>
      <div class="sb-histo" role="listbox" aria-label={t('sb.parFp')}>
        {s.parFp.map((x, k) => (
          <button
            key={x.fp}
            role="option"
            aria-selected={k === i}
            aria-label={`${t('bestiaire.fpN', { fp: libelleFp(x.fp as Fp) })} : ${x.fiches.length}`}
            class={k === i ? 'sb-col actif' : 'sb-col'}
            onClick={() => choisir(k)}
          >
            <span class="sb-col-barre" style={{ height: `${x.fiches.length ? 6 + (Math.sqrt(x.fiches.length) / Math.sqrt(max)) * 94 : 0}%`, animationDelay: `${k * 25}ms` }} />
            <span class="sb-col-fp">{reperes.has(x.fp) ? libelleFp(x.fp as Fp) : ''}</span>
          </button>
        ))}
      </div>
      <div class="sb-choix">
        <button class="choix mini" disabled={i === 0} aria-label={t('sb.fpAvant')} onClick={() => choisir(i - 1)}>
          ‹
        </button>
        <p class="sb-choix-titre">
          {t('bestiaire.fpN', { fp: libelleFp(p.fp as Fp) })} · <strong key={p.fp}>{tp('sb.fiches', p.fiches.length)}</strong>
        </p>
        <button class="choix mini" disabled={i === s.parFp.length - 1} aria-label={t('sb.fpApres')} onClick={() => choisir(i + 1)}>
          ›
        </button>
      </div>
      {p.fiches.length ? (
        <div class="bloc sb-liste" key={p.fp}>
          {p.fiches.map((e, k) => (
            <LigneFiche key={e.id} e={e} i={k} couleur={couleurs.get(e.universId) ?? SRD.couleur} />
          ))}
        </div>
      ) : (
        <Rien texte={t('sb.aucuneFp')} />
      )}
    </Carte>
  );
}

function Rencontrees({ s, couleurs }: { s: StatsBestiaire; couleurs: Map<string, string> }) {
  const [tout, setTout] = useState(false);
  const l = tout ? s.rencontrees : s.rencontrees.slice(0, 10);
  const max = Math.max(1, ...s.rencontrees.map((r) => r.fois));
  return (
    <Carte icone="👁" titre={t('sb.rencontrees')}>
      <div class="stat-tuile-anneau">
        <p class="stat-grand">
          <Chiffre n={s.rencontrees.length} />
          <small> / {nf(s.total)}</small>
        </p>
        <Anneau part={s.total ? s.rencontrees.length / s.total : 0} />
      </div>
      {s.rencontrees.length ? (
        <>
          <p class="stat-phrase">{t('sb.rencontreesPart', { p: nf(s.total ? (s.rencontrees.length / s.total) * 100 : 0, 1) })}</p>
          <div class="bloc sb-liste">
            {l.map((e, k) => (
              <LigneFiche
                key={e.id}
                e={e}
                i={k}
                couleur={couleurs.get(e.universId) ?? SRD.couleur}
                droite={
                  <span class="sb-fois">
                    <span class="sb-fois-barre" style={{ width: `${(e.fois / max) * 100}%`, animationDelay: `${Math.min(k, 20) * 50}ms` }} />
                    <span>×{e.fois}</span>
                  </span>
                }
              />
            ))}
          </div>
          {s.rencontrees.length > 10 && (
            <button class="choix mini sb-tout" onClick={() => setTout(!tout)}>
              {tout ? t('sb.moins') : t('sb.toutVoir', { n: s.rencontrees.length })}
            </button>
          )}
        </>
      ) : (
        <Rien texte={t('sb.aucuneRencontre')} />
      )}
    </Carte>
  );
}

const valeurFp = (f: string) => (f.includes('/') ? 1 / Number(f.split('/')[1]) : Number(f));

const VERT = '#5bbf6a';
const ORANGE = '#f0932b';
const ROUGE = '#e8573a';
const JAUNE = 'rgba(246, 195, 91, 0.28)';

export function PageBestiaire() {
  const [s, setS] = useState<StatsBestiaire>();
  const [couleurs, setCouleurs] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    void Promise.all([chargerBestiaireComplet(base), listerAntagonistes(base), base.combats.toArray()]).then(([b, heros, combats]) => {
      setCouleurs(new Map(b.univers.map((u) => [u.id, u.couleur])));
      setS(
        statistiquesBestiaire({
          creatures: b.creatures.map((c) => ({ id: c.id, nom: c.nom, fp: c.fp, universId: universDe(c), antagoniste: estAntagonisteCreature(c) })),
          heros: heros.map((h) => ({ id: h.id, nom: h.nom, fp: h.antagoniste!.fp, universId: h.antagoniste!.universId })),
          univers: b.univers.map((u) => ({ id: u.id, nom: u.nom, couleur: u.couleur })),
          combats,
          // Les clés « 1/8 », « 1/4 », « 1/2 » ne sont pas des nombres : on les remet à leur place, après 0.
          paliers: [...FPS].sort((a, b) => valeurFp(a) - valeurFp(b)),
        }),
      );
    });
  }, []);
  if (!s) return <p class="contexte">…</p>;
  const c = s.combats;
  const pc = (n: number) => (c.total ? n / c.total : 0);
  const anta = s.antagonistes.creatures + s.antagonistes.heros;
  return (
    <div class="stats sb">
      <header class="stat-entete">
        <p class="stat-lieu">{t('sb.bestiaire')}</p>
        <p class="stat-enorme">
          <Chiffre n={s.total} />
        </p>
        <p class="stat-sous">{t('sb.resume', { m: nf(s.monstres), a: nf(anta) })}</p>
      </header>

      <div class="stat-tuiles">
        <Carte icone="☠" titre={t('sb.monstres')} large={false}>
          <p class="stat-grand">
            <Chiffre n={s.monstres} />
          </p>
          <p class="stat-petit">{t('sb.horsAntagonistes')}</p>
        </Carte>
        <Carte icone="⚜" titre={t('sb.antagonistes')} large={false}>
          <div class="stat-tuile-anneau">
            <p class="stat-grand">
              <Chiffre n={anta} />
            </p>
            <Anneau part={s.total ? anta / s.total : 0} />
          </div>
          <p class="stat-petit">{t('sb.antaDetail', { h: s.antagonistes.heros, c: s.antagonistes.creatures, p: nf(s.total ? (anta / s.total) * 100 : 0) })}</p>
        </Carte>
      </div>

      <Carte icone="⚑" titre={t('sb.bilan')}>
        {c.total ? (
          <div class="sb-duo">
            <AnneauParts
              fond={JAUNE}
              parts={[
                { valeur: c.victoires, couleur: VERT },
                { valeur: c.fuites, couleur: ORANGE },
                { valeur: c.defaites, couleur: ROUGE },
              ]}
            >
              <strong>
                <Chiffre n={c.total} />
              </strong>
              <small>{tp('sb.combats', c.total)}</small>
            </AnneauParts>
            <Legende
              lignes={[
                { couleur: VERT, nom: t('sb.victoires'), n: c.victoires, part: pc(c.victoires) },
                { couleur: ORANGE, nom: t('sb.fuites'), n: c.fuites, part: pc(c.fuites) },
                { couleur: ROUGE, nom: t('sb.defaites'), n: c.defaites, part: pc(c.defaites) },
              ]}
            />
          </div>
        ) : (
          <Rien texte={t('stats.vide')} />
        )}
        <p class="stat-legende">{t('sb.bilanLegende')}</p>
      </Carte>

      <Carte icone="◍" titre={t('sb.univers')}>
        <div class="sb-duo">
          <AnneauParts fond="rgba(255,255,255,0.08)" parts={s.parUnivers.map((u) => ({ valeur: u.nombre, couleur: u.couleur }))}>
            <strong>{s.parUnivers.length}</strong>
            <small>{tp('sb.nbUnivers', s.parUnivers.length)}</small>
          </AnneauParts>
          <Legende lignes={s.parUnivers.map((u) => ({ couleur: u.couleur, nom: u.nom, n: u.nombre, part: s.total ? u.nombre / s.total : 0 }))} />
        </div>
      </Carte>

      <ParFp s={s} couleurs={couleurs} />
      <Rencontrees s={s} couleurs={couleurs} />
    </div>
  );
}
