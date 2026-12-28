import type { ReactNode } from 'react';
import './runax-espace.css';
import { AutresPagesEspace, MenuEspace } from '@/components/espace/MenuEspace';
import { estCoach } from '@/lib/serveur/coaching';
import { usagerConnecte } from '@/lib/serveur/vue';

/** Espace membre : menu commun aux pages. Chaque page vérifie elle-même la session : cette mise en page ne filtre rien. */
export default async function LayoutEspace({ children }: { children: ReactNode }) {
  const usager = await usagerConnecte();
  const coach = usager ? await estCoach(usager.id) : false;
  return (
    <div className="espace espace--runax">
      <div className="espace__menu">
        <div className="wrap">
          <MenuEspace coach={coach} />
        </div>
      </div>
      <div className="espace__page">
        {children}
        <AutresPagesEspace coach={coach} />
      </div>
    </div>
  );
}
