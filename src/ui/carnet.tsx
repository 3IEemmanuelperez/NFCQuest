// Carnet de lieux : tous les lieux, visités ou préparés à l'avance (6.65), toutes quêtes confondues, avec leurs notes.
import { useEffect, useState } from 'preact/hooks';
import { acheterLieu, listerLieux, modifierLieu, preparerLieu } from '../domaine/jeu';
import { nomTypeLieu, TYPES_LIEU, type Lieu, type TypeLieu } from '../domaine/lieux';
import type { TailleIle } from '../domaine/navigation';
import { ChoixAspectPlanete, ChoixTailleIle } from './lieu';
import type { AspectPlanete, MondePlanete } from '../domaine/lieux';
import { CineSpatiale, preparerSonsVoyage, sceneHorsQuete, type SonsVoyage } from './voyageSpatial';
import { CLIMATS, nomClimat, type Climat } from '../domaine/meteo';
import type { Quete } from '../domaine/types';
import { base } from '../donnees/base';
import { delierLieu, donjonsLiables, lierDonjon, nomChoixEntree, type ChoixEntree } from '../domaine/donjon';
import { Bouton, Ecran } from './commun';
import { PortraitDe } from './portrait';
import { t, tp } from '../i18n';

export function EcranCarnet({ onTermine }: { onTermine: () => void }) {
  const [lieux, setLieux] = useState<Lieu[]>();
  const [quetes, setQuetes] = useState(new Map<string, Quete>());
  const [ouvert, setOuvert] = useState<Lieu>();
  const [preparer, setPreparer] = useState(false);

  const charger = async () => {
    setLieux(await listerLieux(base));
    setQuetes(new Map((await base.quetes.toArray()).map((q) => [q.id, q])));
  };
  useEffect(() => {
    charger();
  }, []);

  if (!lieux) return null;

  if (preparer) {
    return (
      <PreparerLieu
        onAnnuler={() => setPreparer(false)}
        onPrepare={async (lieu) => {
          setPreparer(false);
          await charger();
          setOuvert(lieu);
        }}
      />
    );
  }

  if (ouvert) {
    return (
      <FicheLieu
        lieu={ouvert}
        quetes={quetes}
        onFermer={async () => {
          setOuvert(undefined);
          await charger();
        }}
      />
    );
  }

  return (
    <Ecran titre={t('carnetL.titre')}>
      <Bouton discret icone="ajouter" onClick={() => setPreparer(true)}>
        {t('carnetL.preparer')}
      </Bouton>
      {lieux.length === 0 ? (
        <p class="contexte">{t('carnetL.vide')}</p>
      ) : (
        <div class="bloc">
          {lieux.map((l) => (
            <button key={l.id} class="ligne" onClick={() => setOuvert(l)}>
              <span class="pastille b-lieu" aria-hidden="true" />
              <span class="ligne-texte">
                <span class="ligne-resume">{l.nom}</span>
                <span class="ligne-joueur">
                  {(() => {
                    const type = l.type === 'ile' && l.taille ? `${nomTypeLieu(l.type)} (${t(`ile.taille.${l.taille}`)})` : nomTypeLieu(l.type);
                    return l.visites.length === 0 ? t('carnetL.jamais', { type }) : tp('carnetL.visites', l.visites.length, { type });
                  })()}
                  {l.proprietaire === 'compagnie' ? ' · ♛' : ''}
                  {l.achetable ? ` · ${t('carnetL.aVendre')}` : ''}
                </span>
              </span>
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

/** 6.65 : un lieu préparé à l'avance (nom, type, eau, climat) ; le reste se complète dans sa fiche. */
function PreparerLieu({ onAnnuler, onPrepare }: { onAnnuler: () => void; onPrepare: (lieu: Lieu) => void }) {
  const [nom, setNom] = useState('');
  const [type, setType] = useState<TypeLieu>('village');
  const [taille, setTaille] = useState<TailleIle>('moyenne');
  const [climat, setClimat] = useState<Climat | ''>('');
  const [eau, setEau] = useState(false);
  const [achetable, setAchetable] = useState(false);
  const [aspect, setAspect] = useState<AspectPlanete>('tellurique');
  const [monde, setMonde] = useState<MondePlanete>();
  const valider = async () => {
    if (!nom.trim()) return;
    onPrepare(await preparerLieu(base, { nom, type, eau, ...(climat ? { climat } : {}), ...(type === 'ile' ? { taille } : {}), ...(achetable ? { achetable } : {}), ...(type === 'planete' ? { planete: aspect, ...(monde ? { monde } : {}) } : {}) }));
  };
  return (
    <Ecran titre={t('carnetL.preparer')}>
      <p class="contexte">{t('carnetL.preparerAide')}</p>
      <input class="saisie" placeholder={t('lieu.nom')} value={nom} onInput={(e) => setNom((e.target as HTMLInputElement).value)} />
      <div class="grille-choix">
        {TYPES_LIEU.map((x) => (
          <button key={x} class={x === type ? 'choix actif' : 'choix'} onClick={() => setType(x)}>
            {nomTypeLieu(x)}
          </button>
        ))}
      </div>
      {type === 'ile' && <ChoixTailleIle valeur={taille} onChange={setTaille} />}
      {type === 'planete' && <ChoixAspectPlanete valeur={aspect} onChange={setAspect} monde={monde} onMonde={setMonde} nom={nom} />}
      <label class="case">
        <input type="checkbox" checked={eau} onChange={(e) => setEau((e.target as HTMLInputElement).checked)} />
        {t('carnetL.eau')}
      </label>
      <label class="case">
        <input type="checkbox" checked={achetable} onChange={(e) => setAchetable((e.target as HTMLInputElement).checked)} />
        {t('lieu.achetable')}
      </label>
      <label class="champ">
        {t('carnetL.climat')}
        <select class="saisie" value={climat} onChange={(e) => setClimat((e.target as HTMLSelectElement).value as Climat | '')}>
          <option value="">{t('carnetL.climatQuete')}</option>
          {CLIMATS.map((c) => (
            <option key={c} value={c}>
              {nomClimat(c)}
            </option>
          ))}
        </select>
      </label>
      <Bouton desactive={!nom.trim()} onClick={valider}>
        {t('carnetL.preparerOk')}
      </Bouton>
      <Bouton discret onClick={onAnnuler}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}

function FicheLieu({
  lieu,
  quetes,
  onFermer,
}: {
  lieu: Lieu;
  quetes: Map<string, Quete>;
  onFermer: () => void;
}) {
  const [nom, setNom] = useState(lieu.nom);
  const [type, setType] = useState<TypeLieu>(lieu.type);
  const [taille, setTaille] = useState<TailleIle>(lieu.taille ?? 'moyenne');
  const [climat, setClimat] = useState<Climat | ''>(lieu.climat ?? '');
  const [eau, setEau] = useState(lieu.eau);
  const [achetable, setAchetable] = useState(!!lieu.achetable);
  const [aspect, setAspect] = useState<AspectPlanete>(lieu.planete ?? 'tellurique');
  const [monde, setMonde] = useState<MondePlanete | undefined>(lieu.monde);
  /** 6.68 : revoir l'atterrissage de la Questaberge sur cette planète. */
  const [revoir, setRevoir] = useState<SonsVoyage>();
  const [notes, setNotes] = useState(lieu.notes ?? '');
  const [habitants, setHabitants] = useState<string[]>([]);
  /** 5.6 : son donjon (un de ceux de la liste des donjons). */
  const [donjons, setDonjons] = useState<ChoixEntree[]>([]);
  const [donjonId, setDonjonId] = useState('');
  useEffect(() => {
    base.pnjs.where('lieuId').equals(lieu.id).toArray().then((p) => setHabitants(p.map((x) => x.nom)));
    void (async () => {
      const choix = await donjonsLiables(base, lieu.id);
      setDonjons(choix);
      const sienne = choix.find((c) => c.porte.lieuId === lieu.id);
      setDonjonId(sienne ? `${sienne.d.id}|${sienne.porte.i}` : '');
    })();
  }, [lieu.id]);

  const enregistrer = async () => {
    await modifierLieu(base, lieu.id, {
      nom: nom.trim() || lieu.nom, // 5.6 : un lieu garde toujours un nom
      type,
      eau,
      climat: climat || undefined,
      notes,
      taille: type === 'ile' ? taille : undefined,
      achetable,
      planete: type === 'planete' ? aspect : undefined,
      monde: type === 'planete' ? monde : undefined,
    });
    if (donjonId) {
      const [id, i] = donjonId.split('|');
      await lierDonjon(base, id!, lieu.id, Number(i));
    }
    else await delierLieu(base, lieu.id);
    onFermer();
  };

  return (
    <Ecran titre={lieu.nom} photo={<PortraitDe famille="lieu" cibleId={lieu.id} nom={lieu.nom} />}>
      <input class="saisie" value={nom} onInput={(e) => setNom((e.target as HTMLInputElement).value)} />
      <div class="grille-choix">
        {TYPES_LIEU.map((x) => (
          <button key={x} class={x === type ? 'choix actif' : 'choix'} onClick={() => setType(x)}>
            {nomTypeLieu(x)}
          </button>
        ))}
      </div>
      {type === 'ile' && <ChoixTailleIle valeur={taille} onChange={setTaille} />}
      {type === 'planete' && <ChoixAspectPlanete valeur={aspect} onChange={setAspect} monde={monde} onMonde={setMonde} nom={nom || lieu.nom} />}
      {type === 'ile' && lieu.proprietaire && (
        <p class="contexte">{lieu.proprietaire === 'compagnie' ? t('marine.aLaCompagnie') : t('marine.appartient', { qui: t(`pavillon.${lieu.proprietaire}`) })}</p>
      )}
      <label class="case">
        <input type="checkbox" checked={eau} onChange={(e) => setEau((e.target as HTMLInputElement).checked)} />
        {t('carnetL.eau')}
      </label>
      <label class="case">
        <input type="checkbox" checked={achetable} onChange={(e) => setAchetable((e.target as HTMLInputElement).checked)} />
        {t('lieu.achetable')}
      </label>
      <label class="champ">
        {t('carnetL.climat')}
        <select
          class="saisie"
          value={climat}
          onChange={(e) => setClimat((e.target as HTMLSelectElement).value as Climat | '')}
        >
          <option value="">{t('carnetL.climatQuete')}</option>
          {CLIMATS.map((c) => (
            <option key={c} value={c}>
              {nomClimat(c)}
            </option>
          ))}
        </select>
      </label>
      {donjons.length > 0 && (
        <label class="champ">
          {t('carnetL.donjon')}
          <select class="saisie" value={donjonId} onChange={(e) => setDonjonId((e.target as HTMLSelectElement).value)}>
            <option value="">{t('carnetL.aucun')}</option>
            {donjons.map((c) => (
              <option key={`${c.d.id}|${c.porte.i}`} value={`${c.d.id}|${c.porte.i}`}>
                {nomChoixEntree(c)}
              </option>
            ))}
          </select>
        </label>
      )}
      <textarea
        class="saisie"
        rows={4}
        placeholder={t('carnetL.notes')}
        value={notes}
        onInput={(e) => setNotes((e.target as HTMLTextAreaElement).value)}
      />
      {type === 'planete' && lieu.type === 'planete' && (
        <Bouton discret onClick={() => setRevoir(preparerSonsVoyage(true))}>
          {t('carnetL.revoir')}
        </Bouton>
      )}
      {revoir && (
        <CineSpatiale sens="arrivee" nom={nom.trim() || lieu.nom} aspect={aspect} monde={monde} scene={sceneHorsQuete(lieu.nom)} sons={revoir} onFin={() => setRevoir(undefined)} />
      )}
      {achetable && lieu.achetable && lieu.proprietaire !== 'compagnie' && (
        <Bouton
          discret
          onClick={async () => {
            await acheterLieu(base, lieu.id);
            onFermer();
          }}
        >
          {t('carnetL.acheter')}
        </Bouton>
      )}
      {lieu.proprietaire === 'compagnie' && type !== 'ile' && <p class="contexte">{t('carnetL.aLaCompagnie')}</p>}
      <Bouton onClick={enregistrer}>{t('carnetL.enregistrer')}</Bouton>
      {habitants.length > 0 && (
        <div class="bloc">
          <h3>{t('carnetL.habitants')}</h3>
          <p class="ligne-joueur">{habitants.join(', ')}</p>
        </div>
      )}
      <div class="bloc">
        <h3>{t('carnetL.visitesTitre')}</h3>
        {lieu.visites.length === 0 && <p class="ligne-joueur">{t('carnetL.pasEncore')}</p>}
        {lieu.visites.map((v) => (
          <p key={v.le} class="ligne-joueur">
            {t('carnetL.visite', { quete: quetes.get(v.queteId)?.titre ?? t('carnetL.quete'), jour: v.jour })}
          </p>
        ))}
      </div>
      <Bouton discret onClick={onFermer}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}
