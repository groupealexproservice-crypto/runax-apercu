import { Lien } from '@/components/i18n/Langue';
import { Marque } from '@/components/ui/Marque';
import { CookieSettingsButton } from '@/components/layout/CookieBanner';
import { config } from '@/lib/config';
import { dateDuJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT, type MessageKey } from '@/lib/i18n/messages';

const colonnes: { titre: MessageKey; liens: { href: string; cle: MessageKey }[] }[] = [
  {
    titre: 'nav.learn',
    liens: [
      { href: '/apprendre', cle: 'footer.links.courses' },
      { href: '/videos', cle: 'footer.links.videos' },
      { href: '/apprendre/methodes-du-monde', cle: 'footer.links.methods' },
      { href: '/sante', cle: 'footer.links.health' },
    ],
  },
  {
    titre: 'nav.train',
    liens: [
      { href: '/entrainement/plans', cle: 'footer.links.plan' },
      { href: '/outils', cle: 'footer.links.tools' },
      { href: '/outils/import', cle: 'footer.links.import' },
      { href: '/challenges', cle: 'footer.links.challenges' },
    ],
  },
  {
    titre: 'footer.runax',
    liens: [
      { href: '/athlete-et-coach', cle: 'footer.links.coach' },
      { href: '/communaute/sortie-montreal', cle: 'footer.links.montreal' },
      { href: '/espaces', cle: 'footer.links.spaces' },
      { href: '/abonnement', cle: 'nav.subscription' },
      { href: '/faq', cle: 'footer.links.faq' },
      { href: '/partenaires', cle: 'footer.links.partners' },
      { href: '/contact', cle: 'footer.links.contact' },
    ],
  },
  {
    titre: 'footer.legal',
    liens: [
      { href: '/legal/confidentialite', cle: 'footer.links.privacy' },
      { href: '/legal/conditions', cle: 'footer.links.terms' },
      { href: '/legal/avertissement-sante', cle: 'footer.links.healthNotice' },
      { href: '/legal/licences', cle: 'footer.links.licences' },
      { href: '/plan-du-site', cle: 'footer.links.sitemap' },
    ],
  },
];

/** `langue` vient de la mise en page racine (lib/i18n/serveur.ts). */
export function SiteFooter({ langue, publicApercu = false }: { langue: Locale; publicApercu?: boolean }) {
  const t = getT(langue);
  // Année en cours à Montréal : à l'heure UTC du serveur, elle changerait dès 19 h le 31 décembre.
  const annee = dateDuJour(new Date()).slice(0, 4);
  return (
    <footer className="ftr sur-graphite">
      <div className="wrap">
        <div className="ftr__top">
          <div className="ftr__brand">
            <Marque />
            <p className="ftr__tag">{t('meta.tagline')}</p>
            <p>{t('footer.pitch')}</p>
          </div>
          {(publicApercu
            ? [{ titre: 'footer.runax' as const, liens: [{ href: '/espaces', cle: 'footer.links.spaces' as const }] }]
            : colonnes
          ).map((col) => (
            <nav className="ftr__col" key={col.titre} aria-label={t(col.titre)}>
              <h2>{t(col.titre)}</h2>
              <ul>
                {col.liens.map((l) => (
                  <li key={l.href}>
                    <Lien href={l.href}>{t(l.cle)}</Lien>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="ftr__bot">
          <span>
            © {annee} {t('footer.rights')}
          </span>
          {publicApercu ? null : <CookieSettingsButton />}
          {config.indexable ? null : <span>{t('footer.preview')}</span>}
        </div>
      </div>
    </footer>
  );
}
