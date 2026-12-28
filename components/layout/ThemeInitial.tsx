import { headers } from 'next/headers';
import { ANCIENNE_CLE_THEME, CLE_THEME, COULEUR_BARRE, ID_COULEUR_BARRE } from '@/lib/theme';

/**
 * Lit le choix gardé dans ce navigateur (comme `choixGarde`, lib/theme.ts) et l'applique : fond de page et barre du
 * navigateur. Sans choix, rien ne change.
 */
export const SCRIPT_THEME = `try{var c=${JSON.stringify(COULEUR_BARRE)},n=${JSON.stringify(CLE_THEME)},a=${JSON.stringify(ANCIENNE_CLE_THEME)},s=localStorage,t=s.getItem(n),v=s.getItem(a);if(v!==null){if(t===null&&c.hasOwnProperty(v))s.setItem(n,v);s.removeItem(a);if(t===null)t=v}if(c.hasOwnProperty(t)){document.documentElement.dataset.theme=t;var m=document.createElement('meta');m.id=${JSON.stringify(ID_COULEUR_BARRE)};m.name='theme-color';m.content=c[t];document.head.prepend(m)}}catch(e){}`;

/** Applique le thème choisi avant le premier affichage. Le thème de départ est posé par le serveur (app/layout.tsx). */
export async function ThemeInitial() {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />;
}
