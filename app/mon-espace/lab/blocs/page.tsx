import type { Metadata } from 'next';
import { BlocsCompares } from '@/components/lab/Blocs';
import { CHOIX_DE_SEMAINES } from '@/components/lab/libelles';
import { PageLab } from '@/components/lab/PageLab';
import { ChampChoix, ChampTexte } from '@/components/ui/Champs';
import { blocsParDefaut, validerBlocs } from '@/lib/domain/blocs';
import { reussi, dateDuJour } from '@/lib/domain/validation';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesLab } from '@/lib/i18n/textes/lab';
import { periodesDe } from '@/lib/serveur/lab';
import { exigerUsager } from '@/lib/serveur/vue';

const CHEMIN = '/mon-espace/lab/blocs';
const CHAMPS = ['debutA', 'debutB', 'semaines'] as const;

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const { nom, blocs } = textesLab[await langueDeLaRequete()];
  return { title: `${blocs.titre}, ${nom}`, robots: { index: false, follow: false } };
}

/** Deux périodes de même longueur. Sans choix dans l'adresse : les quatre dernières semaines finies, et celles d'avant. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const usager = await exigerUsager(CHEMIN);
  const langue = await langueDeLaRequete();
  const { blocs: t } = textesLab[langue];
  const demande = await searchParams;
  const aujourdhui = dateDuJour(new Date());
  const defaut = blocsParDefaut(aujourdhui);
  const choisi = CHAMPS.some((champ) => typeof demande[champ] === 'string');
  const saisie = Object.fromEntries(
    CHAMPS.map((champ) => [champ, choisi ? String(demande[champ] ?? '') : String(defaut[champ])]),
  ) as Record<(typeof CHAMPS)[number], string>;
  const lue = choisi ? validerBlocs(saisie, aujourdhui, langue) : reussi(defaut);
  const erreurs = Object.fromEntries(lue.ok ? [] : lue.erreurs.map(({ champ, message }) => [champ, message]));
  const periodes = lue.ok ? await periodesDe(usager.id, lue.valeur) : null;

  return (
    <PageLab langue={langue} titre={t.titre} lead={t.lead} fil={[{ label: t.fil }]}>
      <form method="get" className="form form--rangee" noValidate>
        <ChampTexte
          id="blocs-a"
          nom="debutA"
          type="date"
          label={t.debutA}
          erreur={erreurs.debutA}
          defaut={saisie.debutA}
        />
        <ChampTexte
          id="blocs-b"
          nom="debutB"
          type="date"
          label={t.debutB}
          erreur={erreurs.debutB}
          defaut={saisie.debutB}
        />
        <ChampChoix
          id="blocs-semaines"
          nom="semaines"
          label={t.semaines}
          erreur={erreurs.semaines}
          defaut={saisie.semaines}
          options={CHOIX_DE_SEMAINES}
        />
        <div className="btn-row">
          <button className="btn btn--primary" type="submit">
            {t.voir}
          </button>
        </div>
      </form>
      <p className="small">{t.indice}</p>
      {periodes ? (
        <BlocsCompares avant={periodes.avant} apres={periodes.apres} reserves={periodes.reserves} langue={langue} />
      ) : null}
    </PageLab>
  );
}
