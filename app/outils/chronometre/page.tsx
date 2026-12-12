import type { Metadata } from 'next';
import { Chronometre } from '@/components/outils/Chronometre';
import { PageOutil } from '@/components/outils/PageOutil';

export const metadata: Metadata = {
  title: 'Chronomètre',
  description: "Chronomètre d'entraînement avec tours et écarts, qui fonctionne dans votre navigateur.",
  alternates: { canonical: '/outils/chronometre' },
};

export default function Page() {
  return (
    <PageOutil titre="Chronomètre" lead="Départ, pause, tours et écarts entre tours. Fonctionne dans votre navigateur.">
      <Chronometre />
    </PageOutil>
  );
}
