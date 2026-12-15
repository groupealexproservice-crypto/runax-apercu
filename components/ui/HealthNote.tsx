'use client';

import { Lien, useT } from '@/components/i18n/Langue';

/**
 * Mention santé obligatoire sur chaque plan et chaque contenu de prévention, dans la langue de la page. Le lien mène à
 * l'avertissement santé dans cette langue s'il y est traduit, sinon à la page française.
 */
export function HealthNote({ physio = false }: { physio?: boolean }) {
  const t = useT();
  return (
    <p className="callout callout--warn" role="note">
      <strong>{t('health.short')}</strong> {physio ? `${t('health.physio')} ` : ''}
      <Lien href="/legal/avertissement-sante">{t('health.link')}</Lien>
    </p>
  );
}
