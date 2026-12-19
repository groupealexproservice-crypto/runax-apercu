import type { Metadata } from 'next';
import Link from 'next/link';
import { BandeauSemaine } from '@/components/espace/BandeauSemaine';
import { TexteMarkdown } from '@/components/contenu/TexteMarkdown';
import { formaterKm } from '@/lib/domain/formats';
import { semainesDe } from '@/lib/domain/fenetres';
import { dateDuJour } from '@/lib/domain/validation';
import { programmesPubliesPour } from '@/lib/serveur/coaching';
import { journalDe } from '@/lib/serveur/journal';
import { posteDe } from '@/lib/serveur/pilotage';
import { profilDe } from '@/lib/serveur/comptes';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { decisionsPourAuteur } from '@/lib/serveur/moderation';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Aujourd’hui',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace');
  const sorties = await journalDe(usager.id);
  const aujourdhui = dateDuJour(new Date());
  const seances = sorties.map((s) => ({ date: s.date, distanceM: s.distanceM, dureeS: s.dureeS, rpe: s.rpe }));
  const semaine = semainesDe(seances, aujourdhui, 1)[0];
  const programmes = await programmesPubliesPour(usager.id);
  const programme = programmes[0];
  const poste = await posteDe(usager.id);
  const profil = await profilDe(usager.id);
  const enVigueur = (await decisionsPourAuteur(usager.id)).filter((x) => x.etat === 'en-vigueur');
  const masques = enVigueur.filter((x) => x.contenu.type !== 'membre').length;
  const surProfil = enVigueur.length - masques;
  const duJour = sorties.filter((sortie) => sortie.date === aujourdhui);
  const coureur = await profilCoureurDe(usager.id);
  const minutesFaites = Math.round((semaine?.dureeS ?? 0) / 60);
  const minutesVisees = coureur?.volumeHebdoMin ?? null;
  const volumePct =
    minutesVisees && minutesVisees > 0 ? Math.min(100, Math.round((minutesFaites / minutesVisees) * 100)) : null;

  return (
    <section className="sec sec--tight">
      <div className="wrap">
        <p className="kicker">Aujourd’hui</p>
        <h1>Bonjour, {usager.pseudo}</h1>
        {profil && profil.courrielVerifieLe === null ? (
          <p className="callout callout--warn" role="note">
            <strong>Confirmez votre adresse courriel</strong> pour partager vos sorties et commenter.{' '}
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

        <BandeauSemaine aujourdhui={aujourdhui} datesCourues={sorties.map((sortie) => sortie.date)} />

        <article className="seance-jour" style={{ marginTop: 20 }}>
          <p className="kicker">Séance du jour</p>
          {programme ? (
            <>
              <h2>{programme.titre}</h2>
              <p className="small">
                Programme publié par {programme.coachPseudo}. Le texte ci-dessous est celui du coach.
              </p>
              <TexteMarkdown source={programme.contenu} />
            </>
          ) : duJour.length > 0 ? (
            <>
              <h2>{duJour[0]?.titre}</h2>
              <p>
                {formaterKm(duJour[0]?.distanceM ?? 0)} km déjà au journal aujourd’hui. Aucun programme publié ne décrit
                une séance pour ce jour.
              </p>
            </>
          ) : (
            <>
              <h2>Aucune séance prescrite</h2>
              <p>Aucun programme publié. Enregistrez une sortie, ou importez un fichier de montre.</p>
              <div className="btn-row">
                <Link className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                  Enregistrer une sortie
                </Link>
                <Link className="btn btn--ghost" href="/outils/import">
                  Importer GPX / FIT
                </Link>
              </div>
            </>
          )}
        </article>

        <article className="seance-jour" style={{ marginTop: 16 }}>
          <p className="kicker">Volume des 7 derniers jours</p>
          <p className="chiffre" style={{ fontSize: '2rem', fontWeight: 800, margin: '4px 0' }}>
            {formaterKm(semaine?.distanceM ?? 0)} km
          </p>
          {volumePct !== null ? (
            <div className="volume-piste" aria-hidden="true">
              <span style={{ width: `${volumePct}%` }} />
            </div>
          ) : null}
          <p className="small">
            {minutesVisees === null
              ? `${minutesFaites} min enregistrées. Aucun volume hebdomadaire n’est déclaré.`
              : `${minutesFaites} min sur ${minutesVisees} min déclarées.`}{' '}
            {semaine?.seances ?? 0} séance{(semaine?.seances ?? 0) > 1 ? 's' : ''} dans le journal.{' '}
            {poste.synthese.suffisant
              ? `Synthèse RPE : ${poste.synthese.seancesRpe} séances notées, charge ${poste.synthese.charge}.`
              : 'Données insuffisantes pour la synthèse RPE.'}{' '}
            <Link href="/mon-espace/pilotage">Ouvrir la synthèse RPE</Link>
          </p>
        </article>
      </div>
    </section>
  );
}
