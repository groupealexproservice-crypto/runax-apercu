import type { Metadata } from 'next';
import { Intervalles } from '@/components/outils/Intervalles';
import { PageOutil } from '@/components/outils/PageOutil';

export const metadata: Metadata = {
  title: "Minuteur d'intervalles",
  description: "Minuteur d'efforts et de récupérations répétés, avec le temps restant de chaque phase.",
  alternates: { canonical: '/outils/intervalles' },
};

export default function Page() {
  return (
    <PageOutil
      titre="Minuteur d'intervalles"
      lead="Efforts et récupérations répétés, avec le temps restant de chaque phase."
    >
      <Intervalles />
    </PageOutil>
  );
}
