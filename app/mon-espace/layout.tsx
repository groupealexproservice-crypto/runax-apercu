import type { ReactNode } from 'react';
import { MenuEspace } from '@/components/espace/MenuEspace';

/** Espace membre : chaque page vérifie elle-même la session. Ce layout ne fait que le menu. */
export default function LayoutEspace({ children }: { children: ReactNode }) {
  return (
    <div className="espace">
      <div className="espace__menu">
        <div className="wrap">
          <MenuEspace />
        </div>
      </div>
      {children}
    </div>
  );
}
