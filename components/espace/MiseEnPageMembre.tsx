import type { ReactNode } from 'react';
import { MenuEspace, PlusSansScript } from '@/components/espace/MenuEspace';
import { careerTrialAccount } from '@/lib/career/private-trial';
import { estCoach } from '@/lib/serveur/coaching';
import { usagerConnecte } from '@/lib/serveur/vue';

/**
 * Menu des membres autour d'une page. Il ne filtre rien : chaque page vérifie elle-même la session et les droits.
 * `publique` : la page est ouverte aux visiteurs (communauté, clubs, challenges, stages). Sans session, elle s'affiche seule ;
 * une personne connectée y garde son menu.
 */
export async function MiseEnPageMembre({ publique = false, children }: { publique?: boolean; children: ReactNode }) {
  const usager = await usagerConnecte();
  if (publique && !usager) return children;
  const reservees = {
    coach: usager !== null && (await estCoach(usager.id)),
    carriere: usager !== null && careerTrialAccount(process.env, usager.courriel),
    administration: usager !== null && usager.estAdmin,
  };
  return (
    <div className="espace espace--runax">
      <div className="espace__menu">
        <div className="wrap">
          <MenuEspace {...reservees} />
        </div>
      </div>
      <div className="espace__page">
        {children}
        <PlusSansScript {...reservees} />
      </div>
    </div>
  );
}
