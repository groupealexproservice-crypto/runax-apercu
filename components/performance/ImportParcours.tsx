'use client';

/** Lit un parcours dans le navigateur et remplit le formulaire qui l'entoure. Le fichier n'est ni envoyé, ni gardé. */
import { useId, useRef, useState, useSyncExternalStore } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ProfilParcours } from '@/components/performance/ProfilParcours';
import { useDerniereDemande } from '@/components/ui/useDerniereDemande';
import { formaterEntier } from '@/lib/domain/formats';
import { TAILLE_MAX_MO } from '@/lib/domain/import-journal';
import { lireKmLab } from '@/lib/domain/saisie-lab';
import { DISTANCE_MAX_KM } from '@/lib/domain/sorties';
import { remplir } from '@/lib/i18n/remplir';
import { textesStrategie } from '@/lib/i18n/textes/strategie';
import { ErreurParcours, lireParcours, type ParcoursLu } from '@/lib/performance-lab/parcours';
import { champsDuParcours } from '@/lib/performance-lab/strategies-gardees';

const sansAbonnement = () => () => {};

export function ImportParcours() {
  const id = useId();
  const langue = useLangue();
  const t = textesStrategie[langue].form.fichier;
  // Avant que la page soit active, un fichier choisi ne serait pas lu.
  const pret = useSyncExternalStore(
    sansAbonnement,
    () => true,
    () => false,
  );
  const champ = useRef<HTMLInputElement>(null);
  const commencerLecture = useDerniereDemande();
  const [lu, setLu] = useState<ParcoursLu | null>(null);
  const [refus, setRefus] = useState<keyof typeof t.refus | null>(null);
  const km = (metres: number) => String(metres / 1000).replace('.', langue === 'fr' ? ',' : '.');

  const charger = async (fichier: File | undefined) => {
    const elements = champ.current?.form?.elements;
    if (!fichier || !elements) return;
    const saisie = (nom: string) => {
      const element = elements.namedItem(nom);
      return element instanceof HTMLInputElement ? element : null;
    };
    // Un autre fichier choisi pendant la lecture : celui-ci ne remplit plus rien.
    const toujoursChoisi = commencerLecture();
    setLu(null);
    setRefus(null);
    if (fichier.size > TAILLE_MAX_MO * 1024 * 1024) return setRefus('tropGros');
    try {
      const texte = await fichier.text();
      if (!toujoursChoisi()) return;
      const parcours = lireParcours(texte, lireKmLab(saisie('distance')?.value ?? ''));
      for (const [nom, valeur] of Object.entries(champsDuParcours(parcours, km))) {
        const element = saisie(nom);
        if (element) element.value = valeur;
      }
      setLu(parcours);
    } catch (erreur) {
      if (toujoursChoisi()) setRefus(erreur instanceof ErreurParcours ? erreur.raison : 'illisible');
    }
  };

  const mesureM = Math.round((lu?.mesureM ?? 0) / 10) * 10;
  return (
    <div className="field">
      <label htmlFor={id}>{t.champ}</label>
      <p id={`${id}-indice`} className="field__hint">
        {t.aide}
      </p>
      {/* Sans nom : le formulaire n'envoie pas ce champ. */}
      <input
        ref={champ}
        id={id}
        type="file"
        accept=".gpx,application/gpx+xml"
        disabled={!pret}
        aria-invalid={refus ? true : undefined}
        aria-describedby={`${id}-indice${refus ? ` ${id}-erreur` : ''}`}
        onChange={(evenement) => void charger(evenement.target.files?.[0])}
      />
      <div role="status">
        {refus ? (
          <p id={`${id}-erreur`} className="field__error">
            {remplir(t.refus[refus], { max: refus === 'tropGros' ? TAILLE_MAX_MO : DISTANCE_MAX_KM })}
          </p>
        ) : null}
        {lu ? (
          <p>
            {remplir(t.lu, {
              km: km(lu.distanceM),
              montee: formaterEntier(
                lu.troncons.reduce((somme, { monteeM }) => somme + monteeM, 0),
                langue,
              ),
              n: lu.troncons.length,
            })}
            {Math.abs(lu.mesureM - lu.distanceM) < 10 ? null : ` ${remplir(t.mesure, { mesure: km(mesureM) })}`}
          </p>
        ) : null}
      </div>
      {lu ? <ProfilParcours profil={lu.profil} troncons={lu.troncons} langue={langue} /> : null}
    </div>
  );
}
