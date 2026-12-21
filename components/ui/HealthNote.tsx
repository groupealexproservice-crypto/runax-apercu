'use client';

import { Lien, useT } from '@/components/i18n/Langue';

/**
 * Mention santé obligatoire sur chaque plan et chaque contenu de prévention, dans la langue de la page. Le lien mène à
 * l'avertissement santé dans cette langue s'il y est traduit, sinon à la page française. `lang` marque la mention quand
 * elle est placée dans un bloc d'une autre langue (plan gardé en français sur une page anglaise).
 */
export function HealthNote({ physio = false, lang }: { physio?: boolean; lang?: string }) {
  const t = useT();
  return (
    <p className="callout callout--warn" role="note" lang={lang}>
      <strong>{t('health.short')}</strong> {physio ? `${t('health.physio')} ` : ''}
      <Lien href="/legal/avertissement-sante">{t('health.link')}</Lien>
    </p>
  );
}
