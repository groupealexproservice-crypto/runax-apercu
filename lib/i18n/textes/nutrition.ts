import { textesParLangue } from '@/lib/i18n/typographie';

/** Garder et reprendre une liste d'étiquettes sur son appareil (components/outils/EtiquettesNutrition.tsx). */
const fr = {
  titre: 'Garder cette liste',
  explication:
    'Enregistrez vos étiquettes dans un fichier, sur votre appareil, pour ne pas les recopier la prochaine fois. Le site ne reçoit pas ce fichier et n’en garde aucune copie.',
  enregistrer: 'Enregistrer la liste',
  nomFichier: 'etiquettes-{date}.csv',
  enregistree: 'Liste enregistrée sur votre appareil : {nombre}.',
  rien: 'Écrivez d’abord au moins un aliment.',
  reprendre: 'Reprendre une liste enregistrée ici',
  aide: 'Ses aliments s’ajoutent à ceux de la page, 20 au plus.',
  reprise: 'Liste reprise : {nombre}.',
  aliment: { un: '1 aliment', plusieurs: '{n} aliments' },
  refus: {
    illisible: 'Ce fichier n’est pas une liste enregistrée ici, ou il a été modifié. Rien n’a changé dans la page.',
    vide: 'Cette liste ne contient aucun aliment.',
    trop: 'La page garde 20 aliments au plus. Retirez-en, puis reprenez la liste. Rien n’a changé dans la page.',
  },
};

const en: typeof fr = {
  titre: 'Keep this list',
  explication:
    'Save your labels to a file on your device, so you do not have to copy them again next time. The site does not receive this file and keeps no copy of it.',
  enregistrer: 'Save the list',
  nomFichier: 'labels-{date}.csv',
  enregistree: 'List saved on your device: {nombre}.',
  rien: 'Enter at least one food first.',
  reprendre: 'Open a list saved here',
  aide: 'Its foods are added to those on the page, 20 at most.',
  reprise: 'List opened: {nombre}.',
  aliment: { un: '1 food', plusieurs: '{n} foods' },
  refus: {
    illisible: 'This file is not a list saved here, or it has been changed. Nothing changed on the page.',
    vide: 'This list contains no food.',
    trop: 'The page holds 20 foods at most. Remove some, then open the list again. Nothing changed on the page.',
  },
};

export const textesNutrition = textesParLangue({ fr, en });
