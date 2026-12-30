'use client';

import { useActionState, useId } from 'react';
import { Lien, useT } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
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
  /** Date lisible de cette version, dans la langue de la page. */
  dateVersion: string;
  /** Chemin interne où revenir après l'accord. */
  suite: string;
}) {
  const [etat, action, enCours] = useActionState(accepterNouvellePolitique, {});
  const t = useT();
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
        label={texteRiche(t('account.consent.newVersion', { date: dateVersion }), {
          privacy: (texte) => <Lien href="/legal/confidentialite">{texte}</Lien>,
          terms: (texte) => <Lien href="/legal/conditions">{texte}</Lien>,
        })}
        defaut={etat.valeurs?.politique === 'on'}
        erreur={e.politique}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? t('account.policy.pending') : t('account.policy.submit')}
        </button>
      </div>
    </form>
  );
}
