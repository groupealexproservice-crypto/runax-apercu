import type { Metadata } from 'next';
import { Bibliotheque } from '@/components/videos/Bibliotheque';
import { PageHero } from '@/components/ui/PageHero';
import { videosCatalogue } from '@/lib/contenu/videos';

export const metadata: Metadata = {
  title: 'Vidéothèque',
  description:
    "Les vidéos RUNAX prévues, avec leur état réel : à produire, exemple ou publiée. Aucune vidéo n'est publiée à ce jour.",
  alternates: { canonical: '/videos' },
};

export default function Page() {
  return (
    <>
      <PageHero
        kicker="Apprendre · Vidéos"
        title="Vidéothèque"
        lead="Les vidéos prévues. Aucune n'est encore tournée : chaque fiche indique son état réel et renvoie à un contenu écrit."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/apprendre', label: 'Apprendre' }, { label: 'Vidéothèque' }]}
      />
      <section className="sec">
        <div className="wrap">
          <Bibliotheque items={videosCatalogue} />
        </div>
      </section>
    </>
  );
}
