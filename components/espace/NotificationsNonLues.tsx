import { Lien } from '@/components/i18n/Langue';
import type { Locale } from '@/lib/i18n/locales';
import { accorder } from '@/lib/i18n/remplir';
import { textesAvis } from '@/lib/i18n/textes/avis';
import { avisDe } from '@/lib/serveur/avis';

/** En tête de Mon espace : combien de notifications attendent, clubs et challenges confondus. Rien si tout est lu. */
export async function NotificationsNonLues({ usagerId, langue }: { usagerId: string; langue: Locale }) {
  const t = textesAvis[langue];
  const nonLues = (await avisDe(usagerId)).filter((avis) => !avis.lu).length;
  if (nonLues === 0) return null;
  return (
    <p className="callout">
      <strong className="insecable">{accorder(t.nonLues, nonLues, langue)}</strong>{' '}
      <Lien className="insecable" href="/mon-espace/notifications">
        {t.lire}
      </Lien>
    </p>
  );
}
