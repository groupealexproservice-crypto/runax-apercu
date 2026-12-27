import type { Metadata } from 'next';
import { AjouterPaire, AttribuerPaire } from '@/components/equipement/FormulairesEquipement';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { PageHero } from '@/components/ui/PageHero';
import { rangerPaire, supprimerPaire } from '@/lib/actions/equipement';
import { formaterKm } from '@/lib/domain/formats';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEquipement } from '@/lib/i18n/textes/equipement';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { equipementDe, type Chaussure } from '@/lib/serveur/equipement';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesEquipement[await langueDeLaRequete()].metaTitre,
    robots: { index: false, follow: false },
  };
}

function Paires({ paires, langue }: { paires: Chaussure[]; langue: Locale }) {
  const t = textesEquipement[langue];
  return (
    <ul className="pile">
      {paires.map((paire) => (
        <li key={paire.id} className="pile">
          <p>
            <strong>{paire.nom}</strong> · {formaterKm(paire.distanceM, langue)} km ·{' '}
            {paire.sorties === 0
              ? t.usage.aucune
              : remplir(paire.sorties === 1 ? t.usage.un : t.usage.plusieurs, { nombre: paire.sorties })}
          </p>
          <form action={rangerPaire}>
            <input type="hidden" name="id" value={paire.id} />
            <input type="hidden" name="ranger" value={paire.rangee ? 'non' : 'oui'} />
            <button
              className="btn btn--sm btn--ghost"
              type="submit"
              aria-label={`${paire.rangee ? t.reprendre : t.ranger} : ${paire.nom}`}
            >
              {paire.rangee ? t.reprendre : t.ranger}
            </button>
          </form>
          <GesteConfirme
            action={supprimerPaire}
            champs={{ id: paire.id }}
            titre={remplir(t.supprimer, { nom: paire.nom })}
            avertissement={t.supprimerIndice}
            bouton={t.supprimerBouton}
          />
        </li>
      ))}
    </ul>
  );
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/equipement');
  const langue = await langueDeLaRequete();
  const t = textesEquipement[langue];
  const { chaussures, sansPaire } = await equipementDe(usager.id);
  const enService = chaussures.filter((paire) => !paire.rangee);
  const rangees = chaussures.filter((paire) => paire.rangee);
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <section aria-labelledby="paires-titre" className="pile">
            <h2 id="paires-titre">{t.paires}</h2>
            {enService.length === 0 ? <p>{t.vide}</p> : <Paires paires={enService} langue={langue} />}
          </section>
          {enService.length > 0 && sansPaire.length > 0 ? (
            <section aria-labelledby="sans-paire-titre" className="pile">
              <h2 id="sans-paire-titre">{t.sansPaire}</h2>
              <AttribuerPaire
                sorties={sansPaire.map((sortie) => ({
                  valeur: sortie.id,
                  libelle: `${formaterDateLongue(sortie.date, langue)} · ${sortie.titre} · ${formaterKm(sortie.distanceM, langue)} km`,
                }))}
                paires={enService.map((paire) => ({ valeur: paire.id, libelle: paire.nom }))}
              />
            </section>
          ) : null}
          <section aria-labelledby="ajouter-titre" className="pile">
            <h2 id="ajouter-titre">{t.ajouter}</h2>
            <AjouterPaire />
          </section>
          {rangees.length > 0 ? (
            <section aria-labelledby="rangees-titre" className="pile">
              <h2 id="rangees-titre">{t.rangees}</h2>
              <Paires paires={rangees} langue={langue} />
            </section>
          ) : null}
          <p className="small">{t.note}</p>
        </div>
      </section>
    </>
  );
}
