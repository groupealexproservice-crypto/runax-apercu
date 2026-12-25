'use client';

import { Lien, useLangue } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { ChampCase, ChampTexte, ChampZone } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { demanderPartenariat } from '@/lib/actions/partenaires';
import { ACCORD_DEMANDE, ENTREPRISE_MAX, MESSAGE_DEMANDE_MAX, NOM_CONTACT_MAX } from '@/lib/domain/partenaires';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';

/** Demande d'une marque, sans compte. L'accord se lit en entier avant l'envoi, et la case part décochée. */
export function FormulaireDemande() {
  const { cadre, id, v, e } = useFormulaire(demanderPartenariat, {
    entreprise: '',
    nom: '',
    courriel: '',
    message: '',
    accord: '',
  });
  const langue = useLangue();
  const t = textesPartenaires[langue].page.demande;
  return (
    <Cadre cadre={cadre} libelle={t.bouton}>
      <ChampTexte
        id={`${id}-entreprise`}
        nom="entreprise"
        label={t.champs.entreprise}
        defaut={v.entreprise}
        erreur={e.entreprise}
        autoComplete="organization"
        maxLength={ENTREPRISE_MAX}
        requis
      />
      <ChampTexte
        id={`${id}-nom`}
        nom="nom"
        label={t.champs.nom}
        defaut={v.nom}
        erreur={e.nom}
        autoComplete="name"
        maxLength={NOM_CONTACT_MAX}
        requis
      />
      <ChampTexte
        id={`${id}-courriel`}
        nom="courriel"
        type="email"
        label={t.champs.courriel}
        defaut={v.courriel}
        erreur={e.courriel}
        autoComplete="email"
        requis
      />
      <ChampZone
        id={`${id}-message`}
        nom="message"
        label={t.champs.message}
        indice={t.indiceMessage}
        defaut={v.message}
        erreur={e.message}
        maxLength={MESSAGE_DEMANDE_MAX}
        rows={6}
        requis
      />
      <ChampCase
        id={`${id}-accord`}
        nom="accord"
        label={ACCORD_DEMANDE.textes[langue]}
        erreur={e.accord}
        defaut={v.accord === 'on'}
      />
      <p className="small">
        {texteRiche(t.politique, { lien: (contenu) => <Lien href="/legal/confidentialite">{contenu}</Lien> })}
      </p>
    </Cadre>
  );
}
