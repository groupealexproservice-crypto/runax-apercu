import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';
import { CookieSettingsButton } from '@/components/layout/CookieBanner';
import { config } from '@/lib/config';
import { getT } from '@/lib/i18n/messages';

const t = getT('fr');

const colonnes: { titre: string; liens: { href: string; label: string }[] }[] = [
  {
    titre: t('nav.learn'),
    liens: [
      { href: '/apprendre', label: 'Cours et parcours' },
      { href: '/videos', label: 'Vidéothèque' },
      { href: '/apprendre/methodes-du-monde', label: 'Méthodes du monde' },
      { href: '/sante', label: 'Santé du coureur' },
    ],
  },
  {
    titre: t('nav.train'),
    liens: [
      { href: '/entrainement/plans', label: 'Créer un plan (exemple)' },
      { href: '/outils', label: 'Outils' },
      { href: '/outils/import', label: 'Importer une sortie' },
    ],
  },
  {
    titre: 'RUNAX',
    liens: [
      { href: '/athlete-et-coach', label: 'Athlète et coach' },
      { href: '/communaute/sortie-montreal', label: 'Sortie gratuite à Montréal' },
      { href: '/abonnement', label: t('nav.subscription') },
      { href: '/faq', label: 'Questions fréquentes' },
      { href: '/contact', label: 'Contact' },
    ],
  },
  {
    titre: t('footer.legal'),
    liens: [
      { href: '/legal/confidentialite', label: 'Confidentialité' },
      { href: '/legal/conditions', label: "Conditions d'utilisation" },
      { href: '/legal/avertissement-sante', label: 'Avertissement santé' },
      { href: '/legal/licences', label: 'Licences et crédits' },
      { href: '/plan-du-site', label: 'Plan du site' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr__top">
          <div className="ftr__brand">
            <Logo width={170} alt="RUNAX" />
            <p className="ftr__tag">Beyond your limits</p>
            <p>{t('footer.pitch')}</p>
          </div>
          {colonnes.map((col) => (
            <nav className="ftr__col" key={col.titre} aria-label={col.titre}>
              <h2>{col.titre}</h2>
              <ul>
                {col.liens.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="ftr__bot">
          <span>
            © {new Date().getFullYear()} {t('footer.rights')}
          </span>
          <CookieSettingsButton />
          {config.indexable ? null : <span>{t('footer.preview')}</span>}
          <span>{t('footer.language')}</span>
        </div>
      </div>
    </footer>
  );
}
