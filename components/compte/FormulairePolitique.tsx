'use client';

import Link from 'next/link';
import { useActionState, useId } from 'react';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { accepterNouvellePolitique } from '@/lib/actions/compte';

/** Nouvel accord à la version en vigueur de la politique, avec la même case qu'à l'inscription. */
export function FormulairePolitique({
  version,
  dateVersion,
  suite,
}: {
  /** Version affichée sur la page : l'action refuse l'accord si elle n'est plus celle en vigueur. */
  version: string;
  /** Date lisible de cette version. */
  dateVersion: string;
  /** Chemin interne où revenir après l'accord. */
  suite: string;
}) {
  const [etat, action, enCours] = useActionState(accepterNouvellePolitique, {});
  const id = useId();
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="suite" value={suite} />
      <ChampCase
        id={`${id}-politique`}
        nom="politique"
        label={
          <>
            J’ai lu la <Link href="/legal/confidentialite">politique de confidentialité</Link> du {dateVersion} et
            j’accepte les <Link href="/legal/conditions">conditions d’utilisation</Link>.
          </>
        }
        erreur={e.politique}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? 'Enregistrement…' : 'Accepter et continuer'}
        </button>
      </div>
    </form>
  );
}
