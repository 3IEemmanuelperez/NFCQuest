// Les aptitudes de classe sur la fiche : ressources à cocher, dés de classe, textes du SRD.
import { useEffect, useState } from 'preact/hooks';
import {
  aptitudesDuHeros,
  chargerAptitudes,
  desDeClasse,
  LIBELLES_RECUP,
  ressourcesDuHeros,
  sousClasseConnue,
  type Aptitudes,
} from '../domaine/aptitudes';
import type { Heros } from '../domaine/heros';
import { RE_FORMULE } from '../domaine/sorts';
import { jeterFormule, Jet } from './des';
import { Termes } from './regles';
import { t } from '../i18n';

export function useAptitudes(): Aptitudes | undefined {
  const [a, setA] = useState<Aptitudes>();
  useEffect(() => {
    chargerAptitudes().then(setA);
  }, []);
  return a;
}

/** Un paragraphe des règles : **gras**, _italique_, et des dés qui se lancent d'un toucher. */
export function TexteVivant({ texte, libelle }: { texte: string; libelle: string }) {
  const gras = /^\*\*(.+?)\*\*\s*/.exec(texte);
  const reste = gras ? texte.slice(gras[0].length) : texte;
  const morceaux: preact.ComponentChildren[] = [];
  let dernier = 0;
  const re = new RegExp(`${RE_FORMULE.source}|_([^_]+)_`, 'g');
  for (const m of reste.matchAll(re)) {
    morceaux.push(<Termes key={`t${dernier}`} texte={reste.slice(dernier, m.index)} />);
    if (m[0].startsWith('_')) {
      morceaux.push(<em key={m.index}>{m[3] ?? m[0].slice(1, -1)} </em>);
    } else {
      const f = m[0];
      morceaux.push(
        <Jet key={m.index} titre={`Lancer ${f}`} onJet={() => jeterFormule(libelle, f.replace(/\s+/g, ' '))}>
          {f}
        </Jet>,
      );
    }
    dernier = m.index! + m[0].length;
  }
  morceaux.push(<Termes key={`t${dernier}`} texte={reste.slice(dernier)} />);
  return (
    <p class="fiche-entree">
      {gras && (
        <strong>
          <em>{gras[1]} </em>
        </strong>
      )}
      {morceaux}
    </p>
  );
}

export function BlocAptitudes({ h, garder }: { h: Heros; garder: (h: Heros) => void }) {
  const a = useAptitudes();
  if (!a) return <p class="contexte">{t('aptU.ouverture')}</p>;
  const ressources = ressourcesDuHeros(h, a);
  const des = desDeClasse(h, a);
  const liste = aptitudesDuHeros(h, a);
  const nom = h.nom || 'Héros';
  const utiliser = (cle: string, delta: number, max: number) => {
    const u = Math.max(0, Math.min(max, (h.ressourcesUtilisees[cle] ?? 0) + delta));
    const { [cle]: _, ...reste } = h.ressourcesUtilisees;
    garder({ ...h, ressourcesUtilisees: u ? { ...reste, [cle]: u } : reste });
  };
  return (
    <>
      {ressources.map((r) => {
        const restant = r.max - (h.ressourcesUtilisees[r.cle] ?? 0);
        const pas = r.unite ? 5 : 1;
        return (
          <div key={r.cle} class="capacite">
            <span>
              {r.nom}
              <span class="contexte"> · {LIBELLES_RECUP[r.recup]}</span>
            </span>
            <div class="compteur">
              <button class="choix" aria-label={`Utiliser ${r.nom}`} onClick={() => utiliser(r.cle, pas, r.max)}>
                −
              </button>
              <span>
                {restant}/{r.max}
                {r.unite ? ` ${r.unite}` : ''}
              </span>
              <button class="choix" aria-label={`Récupérer ${r.nom}`} onClick={() => utiliser(r.cle, -pas, r.max)}>
                +
              </button>
            </div>
          </div>
        );
      })}
      {des.length > 0 && (
        <p>
          {des.map((d) => (
            <span key={d.nom} class="de-classe">
              <strong>{d.nom}</strong>{' '}
              {d.formule ? (
                <Jet titre={d.nom} onJet={() => jeterFormule(`${nom} : ${d.nom}`, d.formule!)}>
                  {d.formule}
                </Jet>
              ) : (
                d.valeur
              )}
            </span>
          ))}
        </p>
      )}
      {h.sousClasse && !sousClasseConnue(h, a) && (
        <p class="contexte">
          Les aptitudes de « {h.sousClasse} » ne sont pas dans le SRD : saisis-les dans les capacités.
        </p>
      )}
      {liste.map((x) => (
        <details key={`${x.source}-${x.nom}-${x.niveau}`} class="aptitude">
          <summary>
            <span>{x.nom}</span>
            <span class="contexte">
              niv. {x.niveau}
              {x.source === 'sous-classe' ? ' · sous-classe' : ''}
            </span>
          </summary>
          {x.texte.map((t, i) => (
            <TexteVivant key={i} texte={t} libelle={`${nom} · ${x.nom}`} />
          ))}
        </details>
      ))}
      <p class="attribution">{a.attribution}</p>
    </>
  );
}
