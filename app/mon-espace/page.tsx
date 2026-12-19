import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ui/PageHero';
import { alertesFatigue, chargeSeance } from '@/lib/domain/charge';
import { formaterKm } from '@/lib/domain/formats';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import { estCoach } from '@/lib/serveur/coaching';
import { profilDe } from '@/lib/serveur/comptes';
import { journalDe } from '@/lib/serveur/journal';
import { decisionsPourAuteur } from '@/lib/serveur/moderation';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Mon espace',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace');
  const sorties = await journalDe(usager.id);
  const distanceTotaleM = sorties.reduce((somme, s) => somme + s.distanceM, 0);
  const partagees = sorties.filter((s) => s.partage === 'membres').length;
  const derniere = sorties[0];
  const aujourdhui = dateDuJour(new Date());
  const seuil = ajouterJoursIso(aujourdhui, -7);
  const alertes = alertesFatigue(
    sorties.map((s) => ({ date: s.date, rpe: s.rpe, dureeS: s.dureeS })),
    aujourdhui,
  );
  const charge7 = sorties.reduce((total, s) => {
    if (s.date <= seuil || s.date > aujourdhui) return total;
    return total + (chargeSeance(s.rpe, s.dureeS) ?? 0);
  }, 0);
  const coach = await estCoach(usager.id);
  const profil = await profilDe(usager.id);
  const enVigueur = (await decisionsPourAuteur(usager.id)).filter((x) => x.etat === 'en-vigueur');
  const masques = enVigueur.filter((x) => x.contenu.type !== 'membre').length;
  const surProfil = enVigueur.length - masques;

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title={`Bonjour, ${usager.pseudo}`}
        lead="Votre journal, votre profil et vos réglages de confidentialité."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Mon espace' }]}
      />
      <section className="sec">
        <div className="wrap">
          {profil && profil.courrielVerifieLe === null ? (
            <p className="callout callout--warn" role="note">
              <strong>Confirmez votre adresse courriel</strong> pour partager vos sorties et commenter dans la
              communauté : ouvrez le lien reçu à l’inscription.{' '}
              <Link href="/mon-espace/securite">Recevoir un nouveau lien</Link>
            </p>
          ) : null}
          {enVigueur.length > 0 ? (
            <p className="callout callout--warn" role="note">
              {masques > 0 ? (
                <>
                  <strong>
                    {masques === 1 ? 'Un de vos contenus est masqué' : `${masques} de vos contenus sont masqués`}
                  </strong>{' '}
                  par l’équipe BENEX ATHLETIC.{' '}
                </>
              ) : null}
              {surProfil > 0 ? (
                <>
                  <strong>
                    {surProfil === 1
                      ? 'Une mesure s’applique à votre profil'
                      : `${surProfil} mesures s’appliquent à votre profil`}
                  </strong>{' '}
                  par décision de l’équipe BENEX ATHLETIC.{' '}
                </>
              ) : null}
              <Link href="/mon-espace/moderation">
                {enVigueur.length === 1 ? 'Lire la décision et la contester' : 'Lire les décisions et les contester'}
              </Link>
            </p>
          ) : null}
          {alertes.length > 0 ? (
            <div className="callout callout--warn" role="status">
              <p>
                <strong>Charge à surveiller</strong>
              </p>
              <ul>
                {alertes.map((alerte) => (
                  <li key={alerte.code}>{alerte.message}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="grid grid--3">
            <article className="card carte-suivi">
              <h2 className="carte-titre">Sorties au journal</h2>
              <p className="num">{sorties.length}</p>
              <p className="small">{partagees} partagée(s) avec les membres</p>
            </article>
            <article className="card carte-suivi">
              <h2 className="carte-titre">Charge sur 7 jours</h2>
              <p className="num">{charge7}</p>
              <p className="small">Points : effort ressenti × minutes. Les séances sans effort ne comptent pas.</p>
            </article>
            <article className="card carte-suivi">
              <h2 className="carte-titre">Distance totale</h2>
              <p className="num">{formaterKm(distanceTotaleM)} km</p>
            </article>
            <article className="card">
              <h2 className="carte-titre">Dernière sortie</h2>
              {derniere ? (
                <>
                  <p>
                    <Link href={`/mon-espace/sorties/${derniere.id}`}>{derniere.titre}</Link>
                  </p>
                  <p className="small">{formaterDateLongue(derniere.date)}</p>
                </>
              ) : (
                <p>Aucune sortie pour l’instant.</p>
              )}
            </article>
          </div>
          <div className="btn-row">
            <Link className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
              Ajouter une sortie
            </Link>
            <Link className="btn btn--ghost" href="/outils/import">
              Importer un fichier
            </Link>
            <Link className="btn btn--ghost" href="/mon-espace/plans">
              Mes plans enregistrés
            </Link>
            <Link className="btn btn--ghost" href="/mon-espace/coaching">
              Mon coaching
            </Link>
            <Link className="btn btn--ghost" href="/mon-espace/onboarding">
              Profil de coureur
            </Link>
            <Link className="btn btn--ghost" href="/mon-espace/messages">
              Messages
            </Link>
            {coach ? (
              <Link className="btn btn--ghost" href="/mon-espace/coach">
                Espace coach
              </Link>
            ) : null}
          </div>
          <p className="small">
            La communauté ne voit que les sorties que vous partagez explicitement, avec votre accord.
          </p>
        </div>
      </section>
    </>
  );
}
