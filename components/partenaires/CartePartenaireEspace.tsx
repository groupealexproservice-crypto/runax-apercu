import { Lien } from '@/components/i18n/Langue';
import type { Locale } from '@/lib/i18n/locales';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';
import { espacePartenaire } from '@/lib/serveur/partenaires';

/** Mon espace : l'entrée de l'espace partenaire, pour un compte à qui une marque est ouverte ; rien pour les autres. */
export async function CartePartenaireEspace({ usagerId, langue }: { usagerId: string; langue: Locale }) {
  if ((await espacePartenaire(usagerId)).length === 0) return null;
  const t = textesPartenaires[langue].espace.carte;
  return (
    <article className="seance-jour pile">
      <h2>{t.titre}</h2>
      <p>{t.texte}</p>
      <div className="btn-row">
        <Lien className="btn btn--ghost" href="/mon-espace/partenaire">
          {t.lien}
        </Lien>
      </div>
    </article>
  );
}
