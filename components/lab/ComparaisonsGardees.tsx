'use client';

import { useActionState } from 'react';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { ChampZone } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { garderMaComparaison, retirerMaComparaison } from '@/lib/actions/lab';
import { NOTE_COMPARAISON_MAX } from '@/lib/domain/comparateur';
import { textesLab } from '@/lib/i18n/textes/lab';

/** Garde la paire affichée, avec ce que la personne en retient. La garder de nouveau change sa note. */
export function GarderComparaison({ a, b, note }: { a: string; b: string; note: string }) {
  const t = textesLab[useLangue()].comparer.garder;
  const { cadre, id, v, e } = useFormulaire(garderMaComparaison, { note });
  return (
    <Cadre cadre={cadre} libelle={t.bouton}>
      <input type="hidden" name="a" value={a} />
      <input type="hidden" name="b" value={b} />
      <ChampZone
        id={`${id}-note`}
        nom="note"
        label={t.note}
        indice={t.noteIndice}
        erreur={e.note}
        defaut={v.note}
        rows={3}
        maxLength={NOTE_COMPARAISON_MAX}
      />
    </Cadre>
  );
}

export interface PaireGardee {
  id: string;
  href: string;
  /** Les deux sorties, la plus ancienne d'abord. */
  sorties: readonly [string, string];
  niveau: string;
  note: string;
}

export function ComparaisonsGardees({ paires }: { paires: readonly PaireGardee[] }) {
  const t = textesLab[useLangue()].comparer.gardees;
  const [etat, retirer, enCours] = useActionState(retirerMaComparaison, {});
  return (
    <>
      <ReponseDeListe etat={etat} />
      {paires.length === 0 ? <p>{t.vide}</p> : null}
      <ul className="liste-lab">
        {paires.map((paire) => (
          <li key={paire.id}>
            <p>
              <Lien href={paire.href}>
                {paire.sorties[0]}
                <br />
                {paire.sorties[1]}
              </Lien>
            </p>
            <p className="muted">{paire.niveau}</p>
            {paire.note ? <p className="texte-libre">{paire.note}</p> : null}
            <VoletDeGeste
              envoyer={retirer}
              enCours={enCours}
              champs={{ comparaisonId: paire.id }}
              titre={t.retirer.titre}
              avertissement={t.retirer.texte}
              bouton={t.retirer.bouton}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
