export type ChoixMigrationApercu =
  | { action: 'rien'; message: string }
  | { action: 'refus'; message: string }
  | { action: 'migrer'; url: string };

export function choixMigrationApercu(env: Record<string, string | undefined>): ChoixMigrationApercu;
