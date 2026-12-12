import Link from 'next/link';

/** Mention santé obligatoire sur chaque plan et chaque contenu de prévention. */
export function HealthNote({ physio = false }: { physio?: boolean }) {
  return (
    <p className="callout callout--warn" role="note">
      <strong>Information générale ; en cas de douleur ou de blessure, consultez un professionnel de la santé.</strong>{' '}
      {physio ? 'Contenu à valider par un kinésithérapeute. ' : ''}
      <Link href="/legal/avertissement-sante">Lire l&apos;avertissement santé</Link>
    </p>
  );
}
