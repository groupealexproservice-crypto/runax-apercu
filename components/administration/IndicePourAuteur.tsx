import type { LangueCourriel } from '@/lib/serveur/modele';

/**
 * Indice d'un texte que l'équipe adresse à l'auteur d'un contenu. L'administration est en français, mais ce texte est
 * montré à la personne tel qu'écrit : si elle reçoit ses courriels en anglais (langue de la page d'inscription, ou
 * choisie depuis dans Mon espace › Sécurité), l'indice demande de l'écrire en anglais, pour qu'elle comprenne la décision
 * et puisse la contester (docs/procedures/moderation.md, section 4).
 */
export function IndicePourAuteur({ texte, langue }: { texte: string; langue: LangueCourriel }) {
  if (langue !== 'en') return texte;
  return (
    <>
      {texte}{' '}
      <strong>
        Cette personne reçoit ses courriels en anglais. Votre texte lui est montré tel quel : écrivez-le en anglais.
      </strong>
    </>
  );
}
