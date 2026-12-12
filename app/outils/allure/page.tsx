import type { Metadata } from 'next';
import { CalculAllure } from '@/components/outils/CalculAllure';
import { PageOutil } from '@/components/outils/PageOutil';

export const metadata: Metadata = {
  title: "Calculateur d'allure et prédiction",
  description:
    "Allure à partir d'un temps réalisé, et estimations de temps sur d'autres distances (méthode de Riegel).",
  alternates: { canonical: '/outils/allure' },
};

export default function Page() {
  return (
    <PageOutil
      titre="Calculateur d'allure"
      lead="Allure à partir d'un temps réalisé, puis estimations sur d'autres distances. Ce sont des estimations, pas des promesses."
    >
      <CalculAllure />
    </PageOutil>
  );
}
