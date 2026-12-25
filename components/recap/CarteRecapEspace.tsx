import { titreDePeriode } from './libelles';
import { Lien } from '@/components/i18n/Langue';
import { formaterKm } from '@/lib/domain/formats';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesRecap } from '@/lib/i18n/textes/recap';
import { lireRecapPropose } from '@/lib/serveur/recap';

/** Mon espace : le récap du moment, le mois passé pendant sa première semaine ; rien sans course à y montrer. */
export async function CarteRecapEspace({ usagerId, langue }: { usagerId: string; langue: Locale }) {
  const propose = await lireRecapPropose(usagerId);
  if (!propose) return null;
  const { periode, metres, sorties } = propose;
  const t = textesRecap[langue].carte;
  return (
    <article className="seance-jour pile">
      <h2>{t.titre}</h2>
      <p>
        {remplir(accorder(t.ligne, sorties, langue), {
          periode: titreDePeriode(periode, langue),
          km: formaterKm(metres, langue),
        })}
      </p>
      <div className="btn-row">
        <Lien className="btn btn--ghost" href={`/mon-espace/recap/${periode.cle}`}>
          {t.lien}
        </Lien>
      </div>
    </article>
  );
}
