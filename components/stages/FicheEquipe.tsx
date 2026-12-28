import Link from 'next/link';
import { jourDuStage, libellePhase } from './libelles';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { gererStage } from '@/lib/actions/stages-equipe';
import { formaterEntier } from '@/lib/domain/formats';
import type { MotifFermeture } from '@/lib/domain/stages';
import { nomsDesManques, type FicheStageEquipe, type LigneStage } from '@/lib/serveur/stages';

/** Parties de la fiche d'un stage, pour l'équipe (app/administration/stages/[id]). En français seulement. */

/** « Brouillon, à relire », « Publié, demandes ouvertes », « Archivé ». */
export function etatPourEquipe({ statut, phase, reluLe }: Pick<LigneStage, 'statut' | 'phase' | 'reluLe'>): string {
  if (statut === 'brouillon') return reluLe ? 'Brouillon relu' : 'Brouillon à relire';
  return statut === 'archive' ? 'Archivé' : `Publié, ${libellePhase(phase, 'fr').toLowerCase()}`;
}

const FERMETURES: Record<MotifFermeture, { titre: string; avertissement: string; bouton: string }> = {
  closes: {
    titre: 'Fermer les demandes',
    avertissement: 'La page reste publique et ne prend plus de demande. Vous pourrez rouvrir jusqu’au premier jour.',
    bouton: 'Fermer les demandes',
  },
  complet: {
    titre: 'Annoncer le stage complet',
    avertissement: 'La page dit « Complet » et ne prend plus de demande. Vous pourrez rouvrir jusqu’au premier jour.',
    bouton: 'Annoncer complet',
  },
  annule: {
    titre: 'Annuler le stage',
    avertissement:
      'La page dit « Annulé » et le stage quitte le catalogue. Personne n’est prévenu par la plateforme : écrivez vous-même aux personnes de la liste. Ce geste ne s’annule pas.',
    bouton: 'Annuler ce stage',
  },
};

export function RelectureEtEtat({ stage }: { stage: FicheStageEquipe }) {
  const brouillon = stage.statut === 'brouillon';
  // Publié, un stage peut avoir commencé : sa date n'est plus un manque.
  const manques = stage.manques.filter((manque) => brouillon || manque !== 'dates');
  const champs = { stageId: stage.id, vuLe: stage.modifieLe };
  return (
    <section aria-labelledby="etat-titre">
      <h2 id="etat-titre">{brouillon ? 'Avant de publier' : 'Relecture'}</h2>
      {manques.length > 0 ? <p className="callout">Il manque {nomsDesManques(manques)}.</p> : null}
      {stage.reluLe ? (
        <p>
          Relu le {jourDuStage(stage.reluLe, stage, 'fr')}
          {stage.reluPar ? ` par ${stage.reluPar}` : null}.
        </p>
      ) : (
        <p className={brouillon ? undefined : 'callout callout--warn'}>
          {brouillon
            ? 'Ce contenu n’a pas encore été relu.'
            : 'Ce stage est public, et son contenu a changé depuis la dernière relecture.'}
        </p>
      )}
      {manques.length === 0 && !stage.reluLe && stage.statut !== 'archive' ? (
        <GesteConfirme
          action={gererStage}
          champs={{ ...champs, geste: 'relire' }}
          titre="Confirmer la relecture"
          avertissement="Vous avez lu la page en français et en anglais : les dates, le lieu, le programme, l’encadrement et les conditions sont exacts. Votre pseudo est gardé avec la date."
          bouton="J’ai relu ce stage"
        />
      ) : null}
      {brouillon && manques.length === 0 && stage.reluLe ? (
        <GesteConfirme
          action={gererStage}
          champs={{ ...champs, geste: 'publier' }}
          titre="Publier le stage"
          avertissement="La page s’ouvre à tous et les demandes d’intérêt commencent. Son adresse ne changera plus."
          bouton="Publier maintenant"
        />
      ) : null}
    </section>
  );
}

export function DemandesEtFermeture({ stage }: { stage: FicheStageEquipe }) {
  const champs = { stageId: stage.id };
  const motifs: MotifFermeture[] = stage.motifFermeture === 'annule' ? [] : ['closes', 'complet', 'annule'];
  return (
    <section aria-labelledby="demandes-titre">
      <h2 id="demandes-titre">Demandes d’intérêt</h2>
      <p>
        {stage.demandes === 0 ? 'Aucune demande.' : `${formaterEntier(stage.demandes, 'fr')} à ce jour. `}
        {stage.demandes > 0 ? (
          // Ouvrir la liste s'inscrit au journal : la page ne se précharge pas.
          <Link href={`/administration/stages/${stage.id}/demandes`} prefetch={false}>
            Voir les personnes
          </Link>
        ) : null}
      </p>
      {stage.fermeLe ? <p className="small">Fermé le {jourDuStage(stage.fermeLe, stage, 'fr')}.</p> : null}
      {stage.statut === 'ferme' && stage.motifFermeture !== 'annule' && stage.phase !== 'commence' ? (
        <GesteConfirme
          action={gererStage}
          champs={{ ...champs, geste: 'rouvrir' }}
          titre="Rouvrir les demandes"
          avertissement="La page reprend les demandes d’intérêt."
          bouton="Rouvrir"
        />
      ) : null}
      {stage.phase === 'termine'
        ? null
        : motifs
            .filter((motif) => motif !== stage.motifFermeture)
            .map((motif) => (
              <GesteConfirme
                key={motif}
                action={gererStage}
                champs={{ ...champs, geste: 'fermer', motif }}
                {...FERMETURES[motif]}
              />
            ))}
      {stage.statut === 'ferme' || stage.phase === 'termine' ? (
        <GesteConfirme
          action={gererStage}
          champs={{ ...champs, geste: 'archiver' }}
          titre="Archiver le stage"
          avertissement="La page quitte le site. Les personnes gardent le droit de retirer leur demande, puis les demandes s’effacent après 90 jours. Ce geste ne s’annule pas."
          bouton="Archiver ce stage"
        />
      ) : null}
    </section>
  );
}
