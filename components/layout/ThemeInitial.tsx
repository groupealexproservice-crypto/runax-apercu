import { headers } from 'next/headers';

const SCRIPT =
  "try{if(localStorage.getItem('benex-theme')==='sombre')document.documentElement.dataset.theme='sombre';}catch(e){}";

/** Applique le thème sombre avant l'affichage, seulement si ce navigateur l'a déjà choisi. */
export async function ThemeInitial() {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
