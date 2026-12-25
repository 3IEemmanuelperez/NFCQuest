// 6.79 : le générateur de planètes. Une fenêtre à part : un globe tiré au hasard (n'importe quel monde) ou d'après
// un aspect (ses couleurs changées, la mer qui monte ou descend, des glaces, des anneaux…) ; on en tire d'autres à
// volonté, on revient à la précédente, et on garde celle qui plaît pour le lieu.
import { useEffect, useRef, useState } from 'preact/hooks';
import { ASPECTS_PLANETE, type AspectPlanete, type MondePlanete } from '../domaine/lieux';
import { genererMonde, peindreMonde } from './monde';
import { Bouton } from './commun';
import { t } from '../i18n';

export function GenerateurPlanete({
  nom,
  depart,
  aspectDepart,
  onGarder,
  onFermer,
}: {
  /** Le nom du lieu (pour le titre). */
  nom: string;
  /** La planète sur mesure déjà gardée, s'il y en a une. */
  depart?: MondePlanete | undefined;
  /** L'aspect choisi jusque-là (on part de lui si l'on n'avait pas encore de planète sur mesure). */
  aspectDepart: AspectPlanete;
  onGarder: (m: MondePlanete) => void;
  onFermer: () => void;
}) {
  const [depuis, setDepuis] = useState<AspectPlanete | 'hasard'>(depart ? 'hasard' : aspectDepart);
  const [monde, setMonde] = useState<MondePlanete>(() => depart ?? genererMonde(Math.random, aspectDepart));
  const [avant, setAvant] = useState<MondePlanete[]>([]);
  const [peint, setPeint] = useState(false);
  const toile = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    let annule = false;
    setPeint(false);
    void peindreMonde(c, monde.base, nom, 320, () => annule, monde).then(() => !annule && setPeint(true));
    return () => {
      annule = true;
    };
  }, [monde]);

  const tirer = (d: AspectPlanete | 'hasard' = depuis) => {
    setAvant((a) => [...a.slice(-19), monde]);
    setMonde(genererMonde(Math.random, d === 'hasard' ? undefined : d));
  };
  const precedente = () => {
    const p = avant.at(-1);
    if (!p) return;
    setAvant((a) => a.slice(0, -1));
    setMonde(p);
  };

  return (
    <div class="generateur-fond" role="dialog" aria-modal="true" aria-label={t('planete.generateur')}>
      <div class="generateur carte">
        <h2>{t('planete.generateur')}</h2>
        {nom.trim() && <p class="contexte">{nom}</p>}
        <div class="generateur-cadre">
          <canvas ref={toile} class={peint ? 'generateur-globe' : 'generateur-globe en-cours'} width={320} height={320} role="img" aria-label={t('planete.apercu')} />
        </div>
        <p class="contexte">{t('planete.paysage', { aspect: t(`planete.${monde.base}`) })}</p>
        <p class="generateur-legende">{t('planete.depuis')}</p>
        <div class="univers-filtre" role="group" aria-label={t('planete.depuis')}>
          {(['hasard', ...ASPECTS_PLANETE] as const).map((x) => (
            <button
              key={x}
              class={x === depuis ? 'puce actif' : 'puce'}
              onClick={() => {
                setDepuis(x);
                tirer(x);
              }}
            >
              {x === 'hasard' ? `🎲 ${t('planete.auHasard')}` : t(`planete.${x}`)}
            </button>
          ))}
        </div>
        <div class="rangee">
          <Bouton discret onClick={precedente} desactive={!avant.length}>
            ↶ {t('planete.precedente')}
          </Bouton>
          <Bouton onClick={() => tirer()}>🎲 {t('planete.uneAutre')}</Bouton>
        </div>
        <div class="rangee">
          <Bouton discret onClick={onFermer}>
            {t('commun.annuler')}
          </Bouton>
          <Bouton onClick={() => onGarder(monde)}>✓ {t('planete.garder')}</Bouton>
        </div>
      </div>
    </div>
  );
}

/** 6.79 : un petit globe (la planète sur mesure du lieu), peint une fois. */
export function PetitGlobe({ monde, nom, cote = 56 }: { monde: MondePlanete; nom: string; cote?: number }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let annule = false;
    if (toile.current) void peindreMonde(toile.current, monde.base, nom, cote * 2, () => annule, monde);
    return () => {
      annule = true;
    };
  }, [monde]);
  return <canvas ref={toile} class="petit-globe" style={{ width: `${cote}px`, height: `${cote}px` }} aria-hidden="true" />;
}
