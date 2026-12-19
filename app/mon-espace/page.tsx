import type { Metadata } from 'next';
import Link from 'next/link';
import { BandeauSemaine } from '@/components/espace/BandeauSemaine';
import { FormulaireBilan } from '@/components/espace/FormulaireBilan';
import { TexteMarkdown } from '@/components/contenu/TexteMarkdown';
import { formaterKm } from '@/lib/domain/formats';
import { semainesDe } from '@/lib/domain/fenetres';
import { libelleSommeil } from '@/lib/domain/recuperation';
import { dateDuJour } from '@/lib/domain/validation';
import { programmesPubliesPour } from '@/lib/serveur/coaching';
import { stockageDe } from '@/lib/serveur/depots';
import { journalDe } from '@/lib/serveur/journal';
import { posteDe } from '@/lib/serveur/pilotage';
import { salutation } from '@/lib/domain/comptes';
import { profilDe } from '@/lib/serveur/comptes';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { decisionsPourAuteur } from '@/lib/serveur/moderation';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Aujourd’hui',
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ bilan?: string | string[] }> }) {
  const usager = await exigerUsager('/mon-espace');
  const { bilan } = await searchParams;
  const messagesBilan = new Set([
    'Le bilan contient une valeur hors des bornes.',
    'La note ne doit pas dépasser 300 caractères.',
    'Indiquez au moins une valeur, ou laissez le bilan vide.',
  ]);
  const erreurBilan = typeof bilan === 'string' && messagesBilan.has(bilan) ? bilan : null;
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
  const bilans = await stockageDe().lire((d) => d.bilansRecuperation.deAthlete(usager.id));
  const bilanDuJour = bilans.find((bilan) => bilan.dateBilan === aujourdhui);

  return (
    <section className="sec sec--tight">
      <div className="wrap">
        <p className="kicker">Aujourd’hui</p>
        <h1>{salutation(profil?.prenom)}</h1>
        <p className="small">
          <Link href="/mon-espace/profil">Profil</Link>
        </p>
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
          <p className="kicker">Entraînement du jour</p>
          {duJour.length > 0 ? (
            <>
              <h2>{duJour[0]?.titre}</h2>
              <p>{formaterKm(duJour[0]?.distanceM ?? 0)} km déjà au journal aujourd’hui.</p>
            </>
          ) : (
            <>
              <h2>Aucune séance planifiée aujourd’hui.</h2>
              <p>Votre coach prépare votre semaine après votre bilan initial.</p>
            </>
          )}
          <div className="btn-row">
            <Link className="btn btn--primary btn--plein" href="/mon-espace/sorties/nouvelle">
              Enregistrer
            </Link>
            <Link className="btn btn--ghost" href="/outils/import">
              Importer GPX / FIT
            </Link>
          </div>
        </article>

        {programme ? (
          <article className="seance-jour" style={{ marginTop: 16 }}>
            <p className="kicker">Programme publié</p>
            <h2>{programme.titre}</h2>
            <p className="small">Texte du coach {programme.coachPseudo}. Ce n’est pas une séance datée.</p>
            <TexteMarkdown source={programme.contenu} />
          </article>
        ) : null}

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

        <article className="seance-jour" style={{ marginTop: 16 }}>
          <p className="kicker">Bilan de récupération</p>
          {bilanDuJour ? (
            <p>
              Bilan du jour enregistré.
              {bilanDuJour.fatigue !== null ? ` Fatigue ${bilanDuJour.fatigue}/5.` : ''}
              {bilanDuJour.qualiteSommeil !== null ? ` Sommeil ${bilanDuJour.qualiteSommeil}/5.` : ''}
            </p>
          ) : (
            <>
              {erreurBilan ? (
                <p className="form-status form-status--error" role="alert">
                  {erreurBilan}
                </p>
              ) : null}
              <FormulaireBilan date={aujourdhui} />
            </>
          )}
          <p className="small">
            Sommeil :{' '}
            {libelleSommeil(
              bilans.map((bilan) => ({
                date: bilan.dateBilan,
                fatigue: bilan.fatigue,
                sommeilMin: bilan.sommeilMin,
                qualiteSommeil: bilan.qualiteSommeil,
                note: bilan.note,
              })),
              aujourdhui,
            )}
          </p>
          <p className="small">
            Repères indicatifs d’entraînement — ne remplacent pas un avis médical. Votre coach valide tout ajustement.
          </p>
        </article>
      </div>
    </section>
  );
}
