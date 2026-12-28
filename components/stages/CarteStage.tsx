import { ecrit, libellePhase, periodeDuStage } from './libelles';
import { Lien } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { libelleNiveau } from '@/lib/domain/camps-interet';
import type { Locale } from '@/lib/i18n/locales';
import { accorder } from '@/lib/i18n/remplir';
import { textesStages } from '@/lib/i18n/textes/stages';
import type { CarteStage as Stage } from '@/lib/serveur/stages';

/** Un stage dans le catalogue. Le nombre de demandes n'est jamais public. */
export function CarteStage({ stage, langue }: { stage: Stage; langue: Locale }) {
  const faits = [
    ecrit(stage, 'lieu', langue),
    libelleNiveau(stage.niveau, langue),
    ...(stage.places === null ? [] : [accorder(textesStages[langue].places, stage.places, langue)]),
  ];
  return (
    <article className="card card--link carte-challenge">
      <p className="carte-challenge__etat">
        <Badge variant={stage.phase === 'ouvert' ? 'solid' : 'neutral'}>{libellePhase(stage.phase, langue)}</Badge>
      </p>
      <h3>
        <Lien className="stretched" href={`/espaces/camps/${stage.slug}`}>
          {ecrit(stage, 'titre', langue)}
        </Lien>
      </h3>
      <p>{ecrit(stage, 'resume', langue)}</p>
      <p className="carte-challenge__dates">{periodeDuStage(stage, langue)}</p>
      <p className="carte-challenge__dates">{faits.join(' · ')}</p>
    </article>
  );
}
