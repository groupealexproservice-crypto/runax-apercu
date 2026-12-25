import { MARQUE } from '@/lib/ecosysteme/marque';
import { COULEURS_IMAGE } from '@/lib/ecosysteme/couleurs-image';
import { texteAffichable } from '@/lib/serveur/image-partage';

/** Taille lue par les messageries et les réseaux pour un grand aperçu. */
export const TAILLE_APERCU = { width: 1200, height: 630 } as const;

/** Le titre remplit la largeur : plus il est long, plus il est petit. */
function corpsDuTitre(titre: string): number {
  if (titre.length <= 24) return 132;
  return titre.length <= 48 ? 100 : 78;
}

/**
 * Aperçu d'un challenge : titre, accroche, dates, et la piste de sa page. Aucun nombre : une image partagée reste des
 * semaines dans une conversation, le total serait faux dès la sortie suivante.
 */
export function ImageDuChallenge({ titre, accroche, periode }: { titre: string; accroche: string; periode: string }) {
  const nom = texteAffichable(titre);
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: COULEURS_IMAGE.fond,
        color: COULEURS_IMAGE.texte,
        fontFamily: 'Barlow Condensed',
        fontWeight: 700,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', padding: '52px 64px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 34 }}>
          <div>{MARQUE}</div>
          <div style={{ color: COULEURS_IMAGE.discret, fontWeight: 600 }}>{texteAffichable(periode)}</div>
        </div>
        <div style={{ marginTop: 40, fontSize: corpsDuTitre(nom), lineHeight: 0.98, textTransform: 'uppercase' }}>
          {nom}
        </div>
        <div
          style={{
            marginTop: 24,
            fontSize: 38,
            lineHeight: 1.2,
            fontWeight: 600,
            color: COULEURS_IMAGE.discret,
            display: 'block',
            lineClamp: 2,
          }}
        >
          {texteAffichable(accroche)}
        </div>
      </div>
      <div style={{ display: 'flex', height: 112, background: COULEURS_IMAGE.tartan }}>
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
          {[1, 2, 3, 4, 5, 6].map((couloir) => (
            <div
              key={couloir}
              style={{ display: 'flex', flexGrow: 1, borderTop: '2px solid rgba(255, 255, 255, 0.5)' }}
            />
          ))}
        </div>
        {[1, 2].map((ligne) => (
          <div key={ligne} style={{ display: 'flex', width: 6, marginRight: 8, background: COULEURS_IMAGE.texte }} />
        ))}
        <div style={{ display: 'flex', width: 56, background: COULEURS_IMAGE.fond }} />
      </div>
    </div>
  );
}
