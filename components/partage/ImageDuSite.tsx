import { COULEURS_IMAGE } from '@/lib/ecosysteme/couleurs-image';
import { LOGO, TRACES_LOGO } from '@/lib/ecosysteme/logo-officiel';
import { phrasesDeLaSignature, positionnementDe } from '@/lib/ecosysteme/marque';
import type { Locale } from '@/lib/i18n/locales';
import { texteAffichable } from '@/lib/serveur/image-partage';

/** Le logo officiel dans une image dessinée par le serveur : les tracés d'origine, à la couleur du texte. */
export function LogoDImage({ largeur }: { largeur: number }) {
  const { largeur: l, hauteur: h } = LOGO;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l} ${h}">${TRACES_LOGO.replaceAll('currentColor', COULEURS_IMAGE.texte)}</svg>`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- dessin du serveur, pas une page : next/image n'y existe pas.
    <img
      src={`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`}
      width={largeur}
      height={(largeur * h) / l}
      alt=""
    />
  );
}

/** Aperçu d'une page partagée qui n'a pas sa propre image : le logo, la signature et ce qu'est la plateforme. */
export function ImageDuSite({ langue }: { langue: Locale }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '56px 72px 44px',
        background: COULEURS_IMAGE.fond,
        borderBottom: `20px solid ${COULEURS_IMAGE.tartan}`,
        color: COULEURS_IMAGE.texte,
        fontFamily: 'Barlow Condensed',
        fontWeight: 700,
      }}
    >
      <LogoDImage largeur={360} />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {phrasesDeLaSignature(langue).map((phrase) => (
          <div key={phrase} style={{ fontSize: 104, lineHeight: 1.04, textTransform: 'uppercase' }}>
            {texteAffichable(phrase)}
          </div>
        ))}
        <div style={{ marginTop: 18, fontSize: 38, fontWeight: 600, color: COULEURS_IMAGE.discret }}>
          {texteAffichable(positionnementDe(langue))}
        </div>
      </div>
    </div>
  );
}
