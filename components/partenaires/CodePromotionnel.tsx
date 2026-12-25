'use client';

import { useActionState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ACopier } from '@/components/ui/ACopier';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { lireMonCode } from '@/lib/actions/partenaires';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';

/** Un code : le bouton qui le demande, puis le code lui-même. Le serveur ne l'envoie à la page qu'après ce geste. */
export function CodePromotionnel({
  avantageId,
  slug,
  titre,
  code,
}: {
  avantageId: string;
  slug: string;
  titre: string;
  code: string | null;
}) {
  const [etat, envoyer, enCours] = useActionState(lireMonCode, {});
  const t = textesPartenaires[useLangue()].challenge.codes;
  return (
    <>
      <ReponseDeListe etat={etat} />
      {code === null ? (
        <form action={envoyer}>
          <input type="hidden" name="avantageId" value={avantageId} />
          <input type="hidden" name="slug" value={slug} />
          <button className="btn btn--primary" type="submit" disabled={enCours} aria-label={`${t.bouton} (${titre})`}>
            {t.bouton}
          </button>
        </form>
      ) : (
        <ACopier valeur={code} libelle={t.votreCode} textes={t} />
      )}
    </>
  );
}
