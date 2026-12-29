/**
 * Lecture du code du site pour la carte des lectures (tests/securite/carte-lectures.test.ts) : ce que les pages, les
 * composants, les actions et les routes appellent dans lib/serveur, et d'où vient l'identité qu'ils y donnent.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const RACINE = path.resolve(import.meta.dirname, '../..');
const SERVEUR = 'lib/serveur/';
/** Les trois façons de lire la personne connectée dans son cookie de session (lib/serveur/vue.ts). */
const SESSION = ['usagerCourant', 'usagerConnecte', 'exigerUsager'];
/** Lancés une fois au démarrage du serveur, sans personne qui demande. */
const DEMARRAGE = 'instrumentation.ts';

/** Une fonction de lib/serveur appelée hors de ce dossier. */
export interface Appel {
  /** Fichier de lib/serveur et nom, comme « journal.journalDe ». */
  fonction: string;
  ou: string;
  noeud: ts.CallExpression;
}

function analyser(fichier: string, texte = readFileSync(path.join(RACINE, fichier), 'utf8')): ts.SourceFile {
  return ts.createSourceFile(fichier, texte, ts.ScriptTarget.Latest, true);
}

function fichiersDe(dossier: string): string[] {
  return readdirSync(path.join(RACINE, dossier), { withFileTypes: true }).flatMap((entree) => {
    const chemin = `${dossier}/${entree.name}`;
    if (entree.isDirectory()) return fichiersDe(chemin);
    return /(?<!\.d)\.tsx?$/.test(entree.name) ? [chemin] : [];
  });
}

/** Le fichier que désigne un import du projet ; null pour une dépendance. */
function cible(depuis: string, module: string): string | null {
  if (!/^(@\/|\.)/.test(module)) return null;
  const chemin = module.startsWith('@/') ? module.slice(2) : path.posix.join(path.posix.dirname(depuis), module);
  const essais = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((fin) => chemin + fin);
  return essais.find((essai) => /\.tsx?$/.test(essai) && existsSync(path.join(RACINE, essai))) ?? null;
}

function parcourir(noeud: ts.Node, voir: (n: ts.Node) => void): void {
  voir(noeud);
  ts.forEachChild(noeud, (enfant) => parcourir(enfant, voir));
}

/** La valeur d'un champ dans un objet écrit sur place. */
function champDe(objet: ts.ObjectLiteralExpression, nom: string): ts.Expression | undefined {
  const champ = objet.properties.find((p) => p.name?.getText() === nom);
  if (champ && ts.isPropertyAssignment(champ)) return champ.initializer;
  return champ && ts.isShorthandPropertyAssignment(champ) ? champ.name : undefined;
}

function appelsDans(ou: ts.Node, nom: string): ts.CallExpression[] {
  const trouves: ts.CallExpression[] = [];
  parcourir(ou, (n) => {
    if (ts.isCallExpression(n) && n.expression.getText() === nom) trouves.push(n);
  });
  return trouves;
}

const nomDans = (fichier: string, nom: string) => `${fichier.slice(SERVEUR.length).replace(/\.tsx?$/, '')}.${nom}`;

/** Le code du site hors de lib/serveur, relu à chaque passage. */
export class Site {
  readonly fichiers = new Map<string, ts.SourceFile>();
  /** Par fichier : le nom local de chaque valeur importée du projet, son fichier et son nom d'origine. */
  readonly imports = new Map<string, Map<string, { fichier: string; nom: string }>>();
  /** Fonctions, classes et valeurs de lib/serveur importées, avec les fichiers qui les importent. */
  readonly surface = new Map<string, string[]>();
  /** Imports de lib/serveur que cette lecture ne sait pas suivre : il ne doit pas y en avoir. */
  readonly illisibles: string[] = [];
  readonly #serveur = new Map<string, ts.SourceFile>();

  /** `ajouts` : des fichiers imaginés par un test, par chemin. */
  constructor(ajouts: Readonly<Record<string, string>> = {}) {
    const racine = readdirSync(RACINE).filter((nom) => /(?<!\.d)\.ts$/.test(nom));
    const tous = [...racine, ...['app', 'components', 'lib'].flatMap(fichiersDe)];
    for (const fichier of tous.filter((nom) => !nom.startsWith(SERVEUR))) this.#lire(fichier, analyser(fichier));
    for (const [fichier, texte] of Object.entries(ajouts)) this.#lire(fichier, analyser(fichier, texte));
  }

  #lire(fichier: string, source: ts.SourceFile): void {
    const locaux = new Map<string, { fichier: string; nom: string }>();
    this.fichiers.set(fichier, source);
    this.imports.set(fichier, locaux);
    parcourir(source, (n) => {
      const dynamique = ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword;
      const ecrit = ts.isImportDeclaration(n) || ts.isExportDeclaration(n) ? n.moduleSpecifier : undefined;
      const demande = dynamique ? n.arguments[0] : ecrit;
      if (!demande || !ts.isStringLiteralLike(demande)) return;
      const vers = cible(fichier, demande.text);
      if (!vers || (ts.isImportDeclaration(n) && n.importClause?.isTypeOnly)) return;
      const noms = ts.isImportDeclaration(n) ? n.importClause?.namedBindings : undefined;
      const duServeur = vers.startsWith(SERVEUR);
      if (duServeur && !(noms && ts.isNamedImports(noms)) && fichier !== DEMARRAGE) {
        this.illisibles.push(`${fichier} : ${n.getText().slice(0, 80)}`);
      }
      if (ts.isImportDeclaration(n) && n.importClause?.name) {
        locaux.set(n.importClause.name.text, { fichier: vers, nom: 'default' });
      }
      if (!noms || !ts.isNamedImports(noms)) return;
      for (const element of noms.elements) {
        if (element.isTypeOnly) continue;
        const nom = (element.propertyName ?? element.name).text;
        locaux.set(element.name.text, { fichier: vers, nom });
        if (!duServeur) continue;
        const cle = nomDans(vers, nom);
        this.surface.set(cle, [...(this.surface.get(cle) ?? []), fichier]);
      }
    });
  }

  /** La déclaration d'une fonction de lib/serveur (« journal.journalDe »). */
  declaration(fonction: string): ts.FunctionDeclaration | null {
    const point = fonction.lastIndexOf('.');
    const fichier = cible('', `@/${SERVEUR}${fonction.slice(0, point)}`);
    if (!fichier) return null;
    const source = this.#serveur.get(fichier) ?? analyser(fichier);
    this.#serveur.set(fichier, source);
    const nom = fonction.slice(point + 1);
    return source.statements.filter(ts.isFunctionDeclaration).find((f) => f.name?.text === nom && f.body) ?? null;
  }

  /** Tous les appels faits à ces fonctions de lib/serveur, y compris par l'aide à qui une fonction est confiée. */
  appels(voulues: ReadonlySet<string>): { appels: Appel[]; perdus: string[] } {
    const appels: Appel[] = [];
    const perdus: string[] = [];
    for (const [fichier, source] of this.fichiers) {
      const locaux = this.imports.get(fichier)!;
      parcourir(source, (n) => {
        if (!ts.isIdentifier(n) || ts.isImportSpecifier(n.parent)) return;
        const importe = locaux.get(n.text);
        if (!importe?.fichier.startsWith(SERVEUR) || !voulues.has(nomDans(importe.fichier, importe.nom))) return;
        // Un champ du même nom, ou le type de la fonction : rien n'est appelé.
        if (ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) return;
        if (ts.isTypeQueryNode(n.parent) || ts.isPropertyAssignment(n.parent)) return;
        const fonction = nomDans(importe.fichier, importe.nom);
        const ou = `${fichier}:${source.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
        const direct = ts.isCallExpression(n.parent) && n.parent.expression === n;
        const noeuds = direct ? [n.parent as ts.CallExpression] : this.#appelsConfies(n);
        appels.push(...noeuds.map((noeud) => ({ fonction, ou, noeud })));
        if (noeuds.length === 0) perdus.push(`${fonction} (${ou})`);
      });
    }
    return { appels, perdus };
  }

  #tous: Appel[] | undefined;
  #tousLesAppels(): Appel[] {
    return (this.#tous ??= this.appels(new Set(this.surface.keys())).appels);
  }

  /** const lire = cache(quizPour), puis lire(…) ; ou geste(formData, cle, annulerSortie), qui l'appelle elle-même. */
  #appelsConfies(n: ts.Identifier): ts.CallExpression[] {
    const appel = n.parent;
    if (!ts.isCallExpression(appel)) return [];
    const variable = ts.isVariableDeclaration(appel.parent) ? appel.parent.name.getText() : undefined;
    if (appel.expression.getText() === 'cache' && variable) return appelsDans(appel.getSourceFile(), variable);
    const aide = this.#fonctionNommee(appel.getSourceFile().fileName, appel.expression.getText());
    const recue = aide?.parameters[appel.arguments.indexOf(n)]?.name.getText();
    return aide && recue ? appelsDans(aide, recue) : [];
  }

  /** Chaque endroit qui donne le droit de l'équipe à lib/serveur : le champ d'une vue, ou un paramètre de ce nom. */
  droitsDonnes(): { ou: string; juste: boolean }[] {
    const donnes: { ou: string; juste: boolean }[] = [];
    for (const [fichier, source] of this.fichiers) {
      const noter = (n: ts.Expression | undefined) => {
        const juste = n?.kind === ts.SyntaxKind.FalseKeyword || (n !== undefined && this.#droitDeLaSession(n));
        const ligne = source.getLineAndCharacterOfPosition(n?.getStart() ?? 0).line + 1;
        donnes.push({ ou: `${fichier}:${ligne}`, juste });
      };
      parcourir(source, (n) => {
        if (ts.isPropertyAssignment(n) && n.name.getText() === 'estAdmin') noter(n.initializer);
      });
    }
    for (const { fonction, noeud, ou } of this.#tousLesAppels()) {
      const rang = this.declaration(fonction)?.parameters.findIndex((p) => p.name.getText() === 'estAdmin') ?? -1;
      const donne = noeud.arguments[rang];
      if (rang >= 0) donnes.push({ ou, juste: donne !== undefined && this.#droitDeLaSession(donne) });
    }
    return donnes;
  }

  #droitDeLaSession(e: ts.Expression): boolean {
    return ts.isPropertyAccessExpression(e) && e.name.text === 'estAdmin' && this.deLaSession(e.expression);
  }

  /** Dans une page, ce qu'elle appelle de lib/serveur avant d'avoir refusé une personne qui n'est pas de l'équipe. */
  avantLaGarde(page: string): string[] {
    const source = this.fichiers.get(page)!;
    const fonction = source.statements.filter(ts.isFunctionDeclaration).find((f) => f.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)); // prettier-ignore
    const garde = fonction?.body?.statements.find((s) => s.getText() === 'if (!usager.estAdmin) notFound();');
    if (!garde) return ['aucune garde'];
    const ici = this.#tousLesAppels().filter(
      ({ ou, fonction: nom }) => ou.startsWith(`${page}:`) && !nom.startsWith('vue.'),
    );
    return ici.filter(({ noeud }) => noeud.getStart() < garde.end).map(({ fonction: nom }) => nom);
  }

  /** Vrai si cette expression désigne la personne de la session, ou un visiteur sans compte. */
  deLaSession(e: ts.Node | undefined, vus: readonly ts.Node[] = []): boolean {
    if (!e || vus.includes(e)) return false;
    const suite = (n: ts.Node | undefined) => this.deLaSession(n, [...vus, e]);
    if (e.kind === ts.SyntaxKind.NullKeyword) return true;
    if (ts.isAwaitExpression(e) || ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) {
      return suite(e.expression);
    }
    if (ts.isPropertyAccessExpression(e)) return e.name.text === 'id' && suite(e.expression);
    if (ts.isBinaryExpression(e)) {
      return e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken && suite(e.left) && suite(e.right);
    }
    if (ts.isConditionalExpression(e)) return suite(e.whenTrue) && suite(e.whenFalse);
    if (ts.isObjectLiteralExpression(e)) return suite(champDe(e, 'usagerId') ?? champDe(e, 'id'));
    if (ts.isCallExpression(e)) {
      const nom = e.expression.getText();
      if (SESSION.includes(nom)) return true;
      if (nom === 'vueDe') return suite(e.arguments[0]);
      // Une aide du projet qui rend elle-même la personne de la session : equipe(), compteOuConnexion().
      const rendues = this.#retours(e);
      return rendues.length > 0 && rendues.every(suite);
    }
    return ts.isIdentifier(e) && this.#identifiant(e, [...vus, e]);
  }

  #identifiant(id: ts.Identifier, vus: readonly ts.Node[]): boolean {
    for (let ou: ts.Node = id.parent; ou; ou = ou.parent) {
      if (ts.isFunctionLike(ou)) {
        for (const [rang, parametre] of ou.parameters.entries()) {
          if (ts.isIdentifier(parametre.name) && parametre.name.text === id.text) return this.#parametre(ou, rang, vus);
          if (!ts.isObjectBindingPattern(parametre.name)) continue;
          const champ = parametre.name.elements.find((x) => x.name.getText() === id.text);
          if (champ) return this.#propriete(ou, (champ.propertyName ?? champ.name).getText(), vus);
        }
      }
      if (!ts.isBlock(ou) && !ts.isSourceFile(ou)) continue;
      const variables = ou.statements
        .filter(ts.isVariableStatement)
        .flatMap((s) => [...s.declarationList.declarations]);
      for (const { name, initializer } of variables) {
        if (ts.isIdentifier(name) && name.text === id.text) return this.deLaSession(initializer, vus);
        const attendu = initializer && ts.isAwaitExpression(initializer) ? initializer.expression : initializer;
        if (ts.isObjectBindingPattern(name)) {
          // const { compte, lecteurId } = await lire(slug)
          const champ = name.elements.find((x) => x.name.getText() === id.text);
          if (!champ) continue;
          const cle = (champ.propertyName ?? champ.name).getText();
          const rendues = attendu && ts.isCallExpression(attendu) ? this.#retours(attendu) : [];
          const valeurs = rendues.map((x) => (ts.isObjectLiteralExpression(x) ? champDe(x, cle) : undefined));
          return valeurs.length > 0 && valeurs.every((x) => this.deLaSession(x, vus));
        }
        if (!ts.isArrayBindingPattern(name)) continue;
        // const [usager, langue] = await Promise.all([usagerCourant(), …])
        const rang = name.elements.findIndex((x) => ts.isBindingElement(x) && x.name.getText() === id.text);
        if (rang < 0) continue;
        const tous = attendu && ts.isCallExpression(attendu) ? attendu.arguments[0] : attendu;
        return !!tous && ts.isArrayLiteralExpression(tous) && this.deLaSession(tous.elements[rang], vus);
      }
    }
    return false;
  }

  /** Un paramètre vient de la session si chaque appel de sa fonction le lui donne ainsi, et s'il y en a au moins un. */
  #parametre(fonction: ts.SignatureDeclaration, rang: number, vus: readonly ts.Node[]): boolean {
    const appelant = fonction.parent;
    if (ts.isCallExpression(appelant)) {
      // Fonction confiée à une aide du projet : geste(formData, async (usagerId) => …), qui l'appelle elle-même.
      const place = appelant.arguments.findIndex((x) => (x as ts.Node) === fonction);
      const aide = this.#fonctionNommee(appelant.getSourceFile().fileName, appelant.expression.getText());
      const recue = aide?.parameters[place]?.name.getText();
      const donnes = aide && recue ? appelsDans(aide, recue).map((n) => n.arguments[rang]) : [];
      return donnes.length > 0 && donnes.every((x) => this.deLaSession(x, vus));
    }
    const donnes = this.#usages(fonction).flatMap((n) => (ts.isCallExpression(n) ? [n.arguments[rang]] : []));
    return donnes.length > 0 && donnes.every((x) => this.deLaSession(x, vus));
  }

  /** De même pour la propriété d'un composant : <Carte usagerId={usager.id} />. */
  #propriete(fonction: ts.SignatureDeclaration, nom: string, vus: readonly ts.Node[]): boolean {
    const donnees = this.#usages(fonction).map((n) => {
      if (!ts.isJsxOpeningLikeElement(n)) return undefined;
      const attribut = n.attributes.properties.filter(ts.isJsxAttribute).find((a) => a.name.getText() === nom);
      const valeur = attribut?.initializer;
      return valeur && ts.isJsxExpression(valeur) ? valeur.expression : undefined;
    });
    return donnees.length > 0 && donnees.every((x) => this.deLaSession(x, vus));
  }

  /** Les appels et les balises d'une fonction du site, dans tous ses fichiers. */
  #usages(fonction: ts.SignatureDeclaration): (ts.CallExpression | ts.JsxOpeningLikeElement)[] {
    const chez = fonction.getSourceFile().fileName;
    const variable = ts.isVariableDeclaration(fonction.parent) ? fonction.parent.name.getText() : undefined;
    const nom = fonction.name?.getText() ?? variable;
    const usages: (ts.CallExpression | ts.JsxOpeningLikeElement)[] = [];
    for (const [fichier, source] of this.fichiers) {
      const locaux = [...this.imports.get(fichier)!]
        .filter(([, x]) => x.fichier === chez && (x.nom === nom || x.nom === 'default'))
        .map(([local]) => local);
      if (fichier === chez && nom) locaux.push(nom);
      if (locaux.length === 0) continue;
      parcourir(source, (n) => {
        if (ts.isCallExpression(n) && locaux.includes(n.expression.getText())) usages.push(n);
        if (ts.isJsxOpeningLikeElement(n) && locaux.includes(n.tagName.getText())) usages.push(n);
      });
    }
    return usages;
  }

  /** Une fonction du projet, déclarée ou gardée dans une constante, y compris sous cache(…). */
  #fonctionNommee(fichier: string, nom: string): ts.FunctionLikeDeclaration | null {
    const importe = this.imports.get(fichier)?.get(nom) ?? { fichier, nom };
    for (const instruction of this.fichiers.get(importe.fichier)?.statements ?? []) {
      if (ts.isFunctionDeclaration(instruction) && instruction.name?.text === importe.nom) return instruction;
      if (!ts.isVariableStatement(instruction)) continue;
      const variable = instruction.declarationList.declarations.find((x) => x.name.getText() === importe.nom);
      const valeur = variable?.initializer;
      const fonction = valeur && ts.isCallExpression(valeur) ? valeur.arguments[0] : valeur;
      if (fonction && ts.isArrowFunction(fonction)) return fonction;
    }
    return null;
  }

  /** Tout ce que peut rendre la fonction du projet appelée ici. */
  #retours(appel: ts.CallExpression): ts.Expression[] {
    const fonction = this.#fonctionNommee(appel.getSourceFile().fileName, appel.expression.getText());
    if (!fonction?.body) return [];
    if (!ts.isBlock(fonction.body)) return [fonction.body];
    const rendues: ts.Expression[] = [];
    const chercher = (n: ts.Node): void => {
      if (ts.isReturnStatement(n) && n.expression) rendues.push(n.expression);
      if (!ts.isFunctionLike(n)) ts.forEachChild(n, chercher);
    };
    ts.forEachChild(fonction.body, chercher);
    return rendues;
  }
}
