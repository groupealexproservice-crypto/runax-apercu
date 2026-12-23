import { headers } from 'next/headers';
import { CLE_THEME, COULEUR_BARRE, ID_COULEUR_BARRE } from '@/lib/theme';

/** Lit le choix gardé dans ce navigateur et l'applique : fond de page et barre du navigateur. Sans choix, rien ne change. */
const SCRIPT = `try{var c=${JSON.stringify(COULEUR_BARRE)},t=localStorage.getItem(${JSON.stringify(CLE_THEME)});if(c.hasOwnProperty(t)){document.documentElement.dataset.theme=t;var m=document.createElement('meta');m.id=${JSON.stringify(ID_COULEUR_BARRE)};m.name='theme-color';m.content=c[t];document.head.prepend(m)}}catch(e){}`;

/** Applique le thème choisi avant le premier affichage. Le thème de départ est posé par le serveur (app/layout.tsx). */
export async function ThemeInitial() {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
