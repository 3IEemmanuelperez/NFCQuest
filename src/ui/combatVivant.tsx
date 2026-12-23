// 6.53 : les combats vivants. Le choix des médias d'une action (les plans des films du banc, avec leurs
// réglages, ou les photos et vidéos des fiches), et le panneau qui montre ce que l'action a reçu.
import { useEffect, useState } from 'preact/hooks';
import { ajouterTexte, changerFois, ecrireTexte, retirerTexte, type CombatVivant } from '../domaine/combatVivant';
import { dureePlan, FOIS, listerMontages, type Montage, type PlanMontage } from '../domaine/montage';
import { MAX_SOUS_TITRE } from '../domaine/sousTitres';
import type { Photo } from '../domaine/questadex';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { Bouton } from './commun';
import { ChoixPlans, Miniature, useVideos } from './montage';
import { cle } from './montagePrets';
import { chargerFigures } from './songe';

/** Un plan touche les fiches du combat : son média (ou le second) en vient. */
const duCombat = (p: PlanMontage, fiches: ReadonlySet<string>) => fiches.has(cle(p)) || (!!p.second && fiches.has(cle(p.second)));

/**
 * Choisir une ou plusieurs séquences ou photos, dans l'ordre où on les touche. 6.53.1 : seulement celles des
 * fiches du combat (`fiches` : « famille:cibleId ») ; « Tout voir » ouvre toute la photothèque.
 */
export function ChoixMedias({ onFini, fiches }: { onFini: (l: PlanMontage[]) => void; fiches?: ReadonlySet<string> }) {
  const [tout, setTout] = useState(false);
  const filtre = fiches && !tout ? fiches : undefined;
  const videos = useVideos();
  const [figures, setFigures] = useState<Photo[]>();
  const [films, setFilms] = useState<Montage[]>();
  const [onglet, setOnglet] = useState<'films' | 'photos'>('films');
  const [pris, setPris] = useState<PlanMontage[]>([]);
  useEffect(() => {
    void chargerFigures().then(setFigures);
    void listerMontages(base).then((l) => {
      setFilms(l);
      if (!l.some((m) => m.plans.some((p) => !fiches || duCombat(p, fiches)))) setOnglet('photos');
    });
  }, []);
  const onglets = (
    <div class="univers-filtre cv-onglets">
      <button class={onglet === 'films' ? 'puce actif' : 'puce'} onClick={() => setOnglet('films')}>
        {t('vivant.plansFilms')}
      </button>
      <button class={onglet === 'photos' ? 'puce actif' : 'puce'} onClick={() => setOnglet('photos')}>
        {t('vivant.photos')}
      </button>
      {fiches && (
        <button class={tout ? 'puce actif' : 'puce'} aria-pressed={tout} onClick={() => setTout(!tout)}>
          {t('vivant.toutVoir')}
        </button>
      )}
    </div>
  );
  const aide = filtre && <p class="contexte cv-aide">{t('vivant.seulementCombat')}</p>;
  if (!videos || !figures || !films)
    return (
      <div class="cv-choix" role="dialog" aria-modal="true">
        <p class="contexte">…</p>
      </div>
    );
  if (onglet === 'photos')
    return (
      <div class="cv-choix" role="dialog" aria-modal="true">
        {onglets}
        {aide}
        <ChoixPlans
          key={String(tout)}
          figures={filtre ? figures.filter((f) => filtre.has(cle(f))) : figures}
          videos={videos}
          onFini={(l) => onFini(l.length ? [...pris, ...l] : pris)}
        />
      </div>
    );
  const avecPlans = films.map((m) => ({ ...m, plans: filtre ? m.plans.filter((p) => duCombat(p, filtre)) : m.plans })).filter((m) => m.plans.length);
  const rang = (p: PlanMontage) => pris.findIndex((x) => x.id === p.id);
  return (
    <div class="cv-choix" role="dialog" aria-modal="true">
      {onglets}
      {aide}
      <section class="editeur-songe choix-plans">
        <h1>{t('vivant.choisir')}</h1>
        {!avecPlans.length && <p class="contexte">{t(filtre ? 'vivant.aucunPlanCombat' : 'vivant.aucunFilm')}</p>}
        {avecPlans.map((m) => (
          <div key={m.id}>
            <h2 class="cv-film">{m.nom}</h2>
            <div class="mt-grille cv-grille">
              {m.plans.map((p) => {
                const r = rang(p);
                const v = p.sorte === 'video' ? videos.get(cle(p)) : undefined;
                return (
                  <button key={p.id} class={r >= 0 ? 'mt-tuile actif' : 'mt-tuile'} aria-pressed={r >= 0} onClick={() => setPris((l) => (r >= 0 ? l.filter((_, i) => i !== r) : [...l, p]))}>
                    <Miniature f={p} {...(v ? { video: v } : {})} />
                    <span class="mt-tuile-nom">{p.nom}</span>
                    {r >= 0 && <span class="mt-ordre-pris">{r + 1}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div class="rangee mt-pied">
          <Bouton icone="ajouter" desactive={!pris.length} onClick={() => onFini(pris)}>
            {t('montage.ajouterN', { n: pris.length })}
          </Bouton>
          <Bouton discret onClick={() => onFini([])}>
            {t('commun.annuler')}
          </Bouton>
        </div>
      </section>
    </div>
  );
}

const secondes = (s: number) => `${Math.round(s * 10) / 10} s`;

/**
 * Ce que la dernière action a reçu, et le bouton pour en poser d'autres. 6.54 : − et + sous chaque séquence
 * (combien de fois elle boucle), et les sous-titres de l'ensemble des plans, un « + » pour chacun.
 */
export function PanneauVivant({
  cv,
  onPoser,
  onRetirer,
  onMaj,
}: {
  cv: CombatVivant;
  onPoser: () => void;
  onRetirer: (tempsId: string, planId: string) => void;
  onMaj: (f: (c: CombatVivant) => CombatVivant) => void;
}) {
  const videos = useVideos();
  const dernier = cv.temps.at(-1);
  if (!dernier) return null;
  const textes = dernier.textes ?? [];
  return (
    <div class="cv-panneau">
      <p class="champ-titre">{t(dernier.sorte === 'fin' ? 'vivant.pourFin' : 'vivant.pourAction')}</p>
      {dernier.plans.length ? (
        <div class="cv-poses">
          {dernier.plans.map((p) => {
            const v = p.sorte === 'video' ? videos?.get(cle(p)) : undefined;
            return (
              <span key={p.id} class="cv-pose">
                <Miniature f={p} {...(v ? { video: v } : {})} />
                <button class="cv-retirer" aria-label={t('vivant.retirer')} onClick={() => onRetirer(dernier.id, p.id)}>
                  ✕
                </button>
                {p.sorte === 'video' && (
                  <span class="cv-fois">
                    <button class="choix mini" disabled={p.fois <= FOIS.min} aria-label={t('montage.moins')} onClick={() => onMaj((c) => changerFois(c, dernier.id, p.id, -1))}>
                      −
                    </button>
                    <strong title={v ? secondes(dureePlan(p, v)) : undefined}>×{p.fois}</strong>
                    <button class="choix mini" disabled={p.fois >= FOIS.max} aria-label={t('montage.plus')} onClick={() => onMaj((c) => changerFois(c, dernier.id, p.id, 1))}>
                      +
                    </button>
                  </span>
                )}
              </span>
            );
          })}
        </div>
      ) : (
        <p class="contexte">{t('vivant.rien')}</p>
      )}
      <Bouton icone="ajouter" onClick={onPoser}>
        {t('vivant.poser')}
      </Bouton>
      <div class="cv-textes">
        <p class="champ-titre">{t('vivant.sousTitres')}</p>
        {!textes.length && <p class="contexte">{t('vivant.sousTitresAide')}</p>}
        {textes.map((x, i) => (
          <div key={i} class="cv-texte">
            <textarea
              class="saisie"
              rows={2}
              maxLength={MAX_SOUS_TITRE}
              aria-label={t('vivant.sousTitreN', { n: i + 1 })}
              placeholder={t('vivant.sousTitreN', { n: i + 1 })}
              value={x}
              onInput={(e) => {
                const v = (e.target as HTMLTextAreaElement).value;
                onMaj((c) => ecrireTexte(c, dernier.id, i, v));
              }}
            />
            <button class="choix mini" aria-label={t('vivant.retirerTexte')} onClick={() => onMaj((c) => retirerTexte(c, dernier.id, i))}>
              ✕
            </button>
          </div>
        ))}
        <button class="choix mini cv-plus-texte" aria-label={t('vivant.ajouterTexte')} onClick={() => onMaj((c) => ajouterTexte(c, dernier.id))}>
          + {t('vivant.texte')}
        </button>
      </div>
    </div>
  );
}
