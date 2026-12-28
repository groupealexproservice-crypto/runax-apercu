'use client';

import { useActionState, useId } from 'react';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { ChampCase } from '@/components/ui/Champs';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { gererInteret } from '@/lib/actions/stages';
import { ACCORD_INTERET } from '@/lib/domain/stages';
import { textesStages } from '@/lib/i18n/textes/stages';

/** Demande déjà faite, avec ses dates dites dans la langue de la page. */
export interface DemandeLue {
  faite: string;
  contactee: string | null;
  aJour: boolean;
  suspendue: boolean;
}

/**
 * Signaler son intérêt, le confirmer après un changement, le retirer. Le composant reste en place quand la demande
 * apparaît ou disparaît : la réponse se lit là où la personne a cliqué.
 */
export function MonInteret({
  stage,
  moi,
  ouvert,
}: {
  stage: { id: string; slug: string; version: number };
  moi: DemandeLue | null;
  /** Faux quand les demandes sont fermées : il reste alors le retrait. */
  ouvert: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(gererInteret, {});
  const id = useId();
  const langue = useLangue();
  const t = textesStages[langue].demande;
  const accord = ACCORD_INTERET.textes[langue];
  const cible = { stageId: stage.id, slug: stage.slug };
  return (
    <>
      <ReponseDeListe etat={etat} />
      {moi && !etat.reussi ? <p>{moi.faite}</p> : null}
      {moi?.contactee ? <p>{moi.contactee}</p> : null}
      {moi && !moi.aJour ? (
        <p className="callout callout--warn" role="note">
          {moi.suspendue ? t.suspendue : t.changee}
        </p>
      ) : null}
      {ouvert && !moi?.aJour ? (
        <form action={envoyer} className="form" noValidate>
          {Object.entries({ ...cible, version: String(stage.version), accordVersion: ACCORD_INTERET.version }).map(
            ([nom, valeur]) => (
              <input key={nom} type="hidden" name={nom} value={valeur} />
            ),
          )}
          <ChampCase
            id={`${id}-accord`}
            nom="accord"
            label={accord.accord}
            defaut={etat.valeurs?.accord === 'on'}
            erreur={etat.erreurs?.accord}
          />
          <ChampCase
            id={`${id}-majorite`}
            nom="majorite"
            label={accord.majorite}
            defaut={etat.valeurs?.majorite === 'on'}
            erreur={etat.erreurs?.majorite}
          />
          <p className="field__hint">{t.mineur}</p>
          <div className="btn-row">
            <button className="btn btn--primary" type="submit" name="geste" value="signaler" disabled={enCours}>
              {moi ? t.reconfirmer : t.bouton}
            </button>
          </div>
        </form>
      ) : null}
      {moi ? (
        <VoletDeGeste
          envoyer={envoyer}
          enCours={enCours}
          champs={{ ...cible, geste: 'retirer' }}
          titre={t.retirer}
          avertissement={t.retirerTexte}
          bouton={t.retirerBouton}
        />
      ) : null}
    </>
  );
}

/** Demandes de la personne, dans le catalogue. Un stage retiré du site reste nommé, sans lien, et se retire ici. */
export function MesDemandes({
  demandes,
}: {
  demandes: readonly (DemandeLue & {
    stageId: string;
    slug: string;
    titre: string;
    periode: string;
    lisible: boolean;
  })[];
}) {
  const [etat, envoyer, enCours] = useActionState(gererInteret, {});
  const t = textesStages[useLangue()];
  if (demandes.length === 0 && !etat.message) return null;
  return (
    <section className="pile" aria-labelledby="demandes-titre">
      <h2 id="demandes-titre">{t.mesDemandes.titre}</h2>
      <ReponseDeListe etat={etat} />
      {demandes.length === 0 ? null : (
        <ul className="liste-simple">
          {demandes.map((demande) => (
            <li key={demande.stageId} className="pile">
              <h3>
                {demande.lisible ? <Lien href={`/espaces/camps/${demande.slug}`}>{demande.titre}</Lien> : demande.titre}
              </h3>
              <p>
                {demande.periode}. {demande.faite} {demande.contactee}
              </p>
              {demande.aJour ? null : <p>{demande.suspendue ? t.mesDemandes.suspendue : t.mesDemandes.relire}</p>}
              <VoletDeGeste
                envoyer={envoyer}
                enCours={enCours}
                champs={{ stageId: demande.stageId, slug: demande.slug, geste: 'retirer' }}
                titre={`${t.demande.retirer} (${demande.titre})`}
                avertissement={t.demande.retirerTexte}
                bouton={t.demande.retirerBouton}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
