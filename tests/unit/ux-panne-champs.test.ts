/**
 * Une action rend la saisie ; encore faut-il que le champ la reprenne. React vide un formulaire envoyé : chaque champ
 * visible d'un composant qui envoie une action part donc de ce qu'elle a rendu (« etat.valeurs », ou « v » de
 * useFormulaire), ou garde sa valeur dans l'état du composant (« onChange »). Un mot de passe et un code ne reviennent pas.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const RACINE = process.cwd();
const CHAMPS = new Set(['ChampTexte', 'ChampZone', 'ChampChoix', 'ChampCase', 'input', 'select', 'textarea']);
const DEPARTS = ['defaut', 'defaultValue', 'defaultChecked'];
/** Confirmation voulue, à donner de nouveau après une panne : elle ne revient pas cochée. */
const A_REDONNER = new Set(['"validationAthlete"']);

type Element = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

interface Bilan {
  /** Champs visibles contrôlés. */
  vus: number;
  oublis: string[];
}

/** Champs d'un composant qui ne reprennent pas la saisie rendue. */
function champsOublieux(code: string, fichier: string): Bilan {
  const source = ts.createSourceFile(fichier, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const elements: Element[] = [];
  const departs = new Map<string, ts.Node[]>();
  /** Propriétés reçues par un composant du fichier : leur valeur se lit là où il est utilisé. */
  const recues = new Map<string, string[]>();
  const noter = (nom: string, noeud: ts.Node) => departs.set(nom, [...(departs.get(nom) ?? []), noeud]);
  const visiter = (noeud: ts.Node): void => {
    if (ts.isJsxOpeningElement(noeud) || ts.isJsxSelfClosingElement(noeud)) elements.push(noeud);
    if (ts.isVariableDeclaration(noeud) && noeud.initializer) {
      if (ts.isIdentifier(noeud.name)) noter(noeud.name.text, noeud.initializer);
      else {
        for (const partie of noeud.name.elements) {
          if (ts.isBindingElement(partie)) noter(partie.name.getText(), noeud.initializer);
        }
      }
    }
    if (ts.isFunctionDeclaration(noeud) && noeud.name) {
      for (const { name } of noeud.parameters) {
        if (!ts.isObjectBindingPattern(name)) continue;
        for (const partie of name.elements) {
          const cle = partie.name.getText();
          recues.set(cle, [...(recues.get(cle) ?? []), noeud.name.text]);
        }
      }
    }
    ts.forEachChild(noeud, visiter);
  };
  visiter(source);

  const attribut = (element: Element, nom: string) =>
    element.attributes.properties.find(
      (propriete): propriete is ts.JsxAttribute => ts.isJsxAttribute(propriete) && propriete.name.getText() === nom,
    );
  const valeurDe = (element: Element, nom: string) => attribut(element, nom)?.initializer?.getText() ?? '';

  /** Vrai si l'expression vient de la saisie rendue, directement, par une constante ou par une propriété. */
  const reprend = (noeud: ts.Node, connus: ReadonlySet<string> = new Set()): boolean => {
    if (/\.valeurs\b/u.test(noeud.getText())) return true;
    if (ts.isCallExpression(noeud) && noeud.expression.getText() === 'useFormulaire') return true;
    const noms = new Set<string>();
    const relever = (n: ts.Node): void => {
      if (ts.isIdentifier(n) && !connus.has(n.text)) noms.add(n.text);
      ts.forEachChild(n, relever);
    };
    relever(noeud);
    const suite = new Set([...connus, ...noms]);
    return [...noms].some((nom) => {
      if (departs.get(nom)?.some((depart) => reprend(depart, suite))) return true;
      const usages = elements.filter((element) => recues.get(nom)?.includes(element.tagName.getText()));
      return (
        usages.length > 0 &&
        usages.every((usage) => {
          const passee = attribut(usage, nom)?.initializer;
          return passee !== undefined && reprend(passee, suite);
        })
      );
    });
  };

  const bilan: Bilan = { vus: 0, oublis: [] };
  for (const element of elements) {
    if (!CHAMPS.has(element.tagName.getText())) continue;
    const nom = valeurDe(element, 'nom') || valeurDe(element, 'name');
    if (nom === '' || /"(?:hidden|submit|password)"/u.test(valeurDe(element, 'type')) || nom === '"code"') continue;
    bilan.vus += 1;
    if (attribut(element, 'onChange') || A_REDONNER.has(nom)) continue;
    const depart = DEPARTS.map((cle) => attribut(element, cle)?.initializer).find((valeur) => valeur !== undefined);
    if (depart && reprend(depart)) continue;
    const { line } = source.getLineAndCharacterOfPosition(element.getStart());
    bilan.oublis.push(`${fichier}:${line + 1} ${nom}`);
  }
  return bilan;
}

function composants(): { fichier: string; code: string }[] {
  const trouves: { fichier: string; code: string }[] = [];
  const parcourir = (dossier: string) => {
    for (const entree of readdirSync(dossier, { withFileTypes: true })) {
      const complet = join(dossier, entree.name);
      if (entree.isDirectory()) parcourir(complet);
      else if (entree.name.endsWith('.tsx')) {
        const code = readFileSync(complet, 'utf8');
        if (/\buse(?:ActionState|Formulaire)\(/u.test(code)) trouves.push({ fichier: relative(RACINE, complet), code });
      }
    }
  };
  for (const partie of ['app', 'components']) parcourir(join(RACINE, partie));
  return trouves;
}

describe('la saisie rendue par une action revient dans son champ', () => {
  it('chaque champ visible la reprend', () => {
    const bilans = composants().map(({ fichier, code }) => champsOublieux(code, fichier));
    const oublis = bilans.flatMap((bilan) => bilan.oublis);
    expect(oublis, oublis.join('\n')).toEqual([]);
    expect(bilans.reduce((total, { vus }) => total + vus, 0)).toBeGreaterThan(150);
  });

  it('un champ oublieux est vu, même derrière un composant du fichier', () => {
    const formulaire = (champ: string, reste = '') =>
      `function F() { const [etat, envoyer] = useActionState(a, {}); const { v } = useFormulaire(a, {}); return <form action={envoyer}>${champ}</form>; }\n${reste}`;
    const oublis = (champ: string, reste?: string) => champsOublieux(formulaire(champ, reste), 'essai.tsx').oublis;
    const relais = 'function Note({ defaut }: { defaut: string }) { return <ChampZone nom="note" defaut={defaut} />; }';
    for (const juste of [
      '<ChampTexte nom="titre" defaut={etat.valeurs?.titre} />',
      '<ChampTexte nom="titre" defaut={v.titre} />',
      '<input name="titre" value={titre} onChange={changer} />',
      '<ChampTexte nom="actuel" type="password" />',
      '<input type="hidden" name="id" value={id} />',
    ]) {
      expect(oublis(juste), juste).toEqual([]);
    }
    expect(oublis('<Note defaut={v.note} />', relais)).toEqual([]);
    expect(oublis('<ChampTexte nom="titre" />')).toEqual(['essai.tsx:1 "titre"']);
    expect(oublis('<ChampChoix nom="role" defaut={membre.role} />')).toEqual(['essai.tsx:1 "role"']);
    expect(oublis('<Note defaut={note} />', relais)).toEqual(['essai.tsx:2 "note"']);
  });
});
