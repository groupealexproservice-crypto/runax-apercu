import type { ReactNode } from 'react';
import Link from 'next/link';
import { MenuEspace } from '@/components/espace/MenuEspace';
import { estCoach } from '@/lib/serveur/coaching';
import { usagerConnecte } from '@/lib/serveur/vue';

/** Espace membre : chaque page vérifie elle-même la session. Ce layout pose la navigation produit. */
export default async function LayoutEspace({ children }: { children: ReactNode }) {
  const usager = await usagerConnecte();
  const coach = usager ? await estCoach(usager.id) : false;
  return (
    <div className="espace">
      <div className="espace__menu">
        <div className="wrap">
          <MenuEspace coach={coach} />
        </div>
      </div>
      <div>
        {children}
        <nav className="espace-plus-mobile wrap" aria-label="Autres pages de l’espace">
          <p className="small">
            <Link href="/mon-espace/pilotage">Poste de pilotage</Link>
            {' · '}
            <Link href="/mon-espace/profil">Profil</Link>
            {' · '}
            <Link href="/mon-espace/securite">Sécurité</Link>
            {' · '}
            <Link href="/mon-espace/academie">Académie</Link>
            {' · '}
            <Link href="/mon-espace/plans">Plans enregistrés</Link>
            {' · '}
            <Link href="/mon-espace/onboarding">Profil de coureur</Link>
            {' · '}
            <Link href="/mon-espace/connexions">Connexions</Link>
            {' · '}
            <Link href="/mon-espace/confidentialite">Confidentialité</Link>
            {' · '}
            <Link href="/mon-espace/moderation">Modération</Link>
            {' · '}
            <Link href="/communaute">Communauté</Link>
            {coach ? (
              <>
                {' · '}
                <Link href="/mon-espace/coach">Espace coach</Link>
              </>
            ) : null}
          </p>
        </nav>
      </div>
    </div>
  );
}
