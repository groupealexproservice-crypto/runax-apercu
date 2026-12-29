import type { ReactNode } from 'react';
import { BandeauSemaine } from '@/components/espace/BandeauSemaine';
import { CarteSortie } from '@/components/espace/CarteSortie';
import { Icone } from '@/components/espace/Icone';
import { salutation } from '@/lib/domain/comptes';
import { formaterKm } from '@/lib/domain/formats';
import { nomJour } from '@/lib/domain/plan';
import { libelleType } from '@/lib/domain/sorties';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesAccueil } from '@/lib/i18n/textes/accueil';
import { textesCommunaute } from '@/lib/i18n/textes/communaute';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { textesPlans } from '@/lib/i18n/textes/plans';
import { ESPACES_MEMBRE, type CleEspaceMembre } from '@/lib/navigation-membre';
import type { SemaineDExemple, SortieExemple } from '@/lib/vitrine/exemple';

/**
 * Les cinq espaces du menu des membres, montrés tels qu'ils sont : mêmes noms, mêmes traits, mêmes cartes et mêmes textes
 * que Mon espace, avec une semaine fictive (lib/vitrine/exemple.ts). Un aperçu est une image : `inert` le retire du clavier
 * et des lecteurs d'écran, qui lisent la phrase écrite à côté, et rien n'y ressemble à un bouton.
 */

interface Exemple {
  langue: Locale;
  exemple: SemaineDExemple;
}

/** Un écran de Mon espace en image. */
function Ecran({ children }: { children: ReactNode }) {
  return (
    <div className="ecran" aria-hidden="true" inert>
      {children}
    </div>
  );
}

/** « Aujourd'hui » sur un téléphone, avec la barre des cinq espaces et la mention qui dit ses données fictives. */
export function EcranAujourdhui({ langue, exemple }: Exemple) {
  const { menu, tableau } = textesEspace[langue];
  const duree = textesPlans[langue].affichage.duree;
  const part = Math.min(100, Math.round((exemple.minutes / exemple.minutesVisees) * 100));
  return (
    <figure className="telephone">
      <Ecran>
        <div className="ecran__page">
          <p className="kicker">{tableau.metaTitre}</p>
          <p className="ecran__titre">{salutation(null, langue)}</p>
          <BandeauSemaine
            aujourdhui={exemple.aujourdhui}
            datesCourues={exemple.sorties.map(({ date }) => date)}
            langue={langue}
          />
          <div className="seance-jour ecran__seance">
            <p className="ecran__soustitre">{tableau.seance.titre}</p>
            <p>
              <strong>{exemple.seanceDuJour.titre}</strong> · {remplir(duree, { duree: exemple.seanceDuJour.dureeMin })}
            </p>
            <p className="small muted">{exemple.titrePlan}</p>
          </div>
          <div className="seance-jour">
            <p className="ecran__soustitre">{tableau.volume.titre}</p>
            <p className="chiffre chiffre--grand">{formaterKm(exemple.distanceM, langue)} km</p>
            <div className="volume-piste">
              <span style={{ width: `${part}%` }} />
            </div>
            <p className="small muted">
              {remplir(tableau.volume.avecObjectif, { minutes: exemple.minutes, vise: exemple.minutesVisees })}
            </p>
          </div>
        </div>
        <ul className="ecran__barre">
          {ESPACES_MEMBRE.map(({ cle }) => (
            <li key={cle} data-actuel={cle === 'aujourdhui' ? 'oui' : undefined}>
              <Icone de={cle} />
              {menu[cle]}
            </li>
          ))}
        </ul>
      </Ecran>
      <figcaption className="fine">{textesAccueil[langue].espaces.exemple}</figcaption>
    </figure>
  );
}

/** Le premier jour : les trois étapes que lit une personne qui vient de créer son compte. */
function PremiersPas({ langue }: { langue: Locale }) {
  const { seance, premierParcours: t } = textesEspace[langue].tableau;
  return (
    <div className="seance-jour ecran__seance">
      <p className="ecran__soustitre">{seance.titre}</p>
      <p>
        <strong>{t.titre}</strong>
      </p>
      <ol className="premiers-pas">
        <li>{t.profilAbsent}</li>
        <li>{t.sortieAbsente}</li>
        <li>{t.planFacultatif}</li>
      </ol>
    </div>
  );
}

function PlanDeLaSemaine({ langue, exemple }: Exemple) {
  const t = textesPlans[langue].affichage;
  return (
    <div className="seance-jour">
      <p className="ecran__soustitre">{exemple.titrePlan}</p>
      <ol className="ecran__seances">
        {exemple.seances.map(({ jour, titre, dureeMin }) => (
          <li key={jour}>
            <strong>{remplir(t.seance, { jour: nomJour(jour, langue), titre })}</strong>
            <span>{remplir(t.duree, { duree: dureeMin })}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Sortie({ langue, sortie, pied }: { langue: Locale; sortie: SortieExemple; pied: ReactNode }) {
  return (
    <CarteSortie
      niveau={3}
      titre={sortie.titre}
      type={libelleType(sortie.type, langue)}
      date={sortie.date}
      distanceM={sortie.distanceM}
      dureeS={sortie.dureeS}
      allure={sortie.allure}
      pied={<p className="carte-sortie__note">{pied}</p>}
      langue={langue}
    />
  );
}

/** Une barre par jour, du lundi au dimanche. Un jour sans sortie n'a pas de barre. */
function KilometresParJour({ langue, exemple }: Exemple) {
  const [largeur, hauteur, pas] = [308, 96, 44];
  const plusLongue = Math.max(...exemple.sorties.map(({ distanceM }) => distanceM));
  return (
    <div>
      <p className="ecran__soustitre">{textesPerformance[langue].kmParJour}</p>
      <svg className="histo" viewBox={`0 0 ${largeur} ${hauteur + 22}`}>
        {exemple.sorties.map(({ jour, distanceM }) => {
          const h = (distanceM / plusLongue) * (hauteur - 8);
          return <rect key={jour} x={jour * pas + 6} y={hauteur - h} width={pas - 12} height={h} />;
        })}
        <g className="axe axe--jours">
          {textesEspace[langue].tableau.semaine.jours.map((lettre, jour) => (
            <text key={jour} x={jour * pas + pas / 2} y={hauteur + 16} textAnchor="middle">
              {lettre}
            </text>
          ))}
        </g>
      </svg>
    </div>
  );
}

function apercuDe(cle: CleEspaceMembre, { langue, exemple }: Exemple): ReactNode {
  const derniere = exemple.sorties.at(-1)!;
  const { carte } = textesCommunaute[langue];
  switch (cle) {
    case 'aujourdhui':
      return <PremiersPas langue={langue} />;
    case 'entrainement':
      return <PlanDeLaSemaine langue={langue} exemple={exemple} />;
    case 'activites':
      return <Sortie langue={langue} sortie={derniere} pied={textesEspace[langue].journal.privee} />;
    case 'analyse':
      return <KilometresParJour langue={langue} exemple={exemple} />;
    case 'communaute':
      return (
        <Sortie
          langue={langue}
          sortie={derniere}
          pied={`${carte.par} ${textesAccueil[langue].espaces.pseudo} · ${accorder(carte.bravos, 0, langue)} · ${accorder(carte.commentaires, 0, langue)}`}
        />
      );
  }
}

/** Une carte par espace : son trait et son nom du menu, ce qu'on y fait, puis son écran. */
export function CinqEspaces({ langue, exemple }: Exemple) {
  const t = textesAccueil[langue].espaces;
  return (
    <ul className="cinq-espaces">
      {ESPACES_MEMBRE.map(({ cle }) => (
        <li key={cle}>
          <h3>
            <Icone de={cle} />
            {textesEspace[langue].menu[cle]}
          </h3>
          <p>{t.textes[cle]}</p>
          <Ecran>{apercuDe(cle, { langue, exemple })}</Ecran>
        </li>
      ))}
    </ul>
  );
}
