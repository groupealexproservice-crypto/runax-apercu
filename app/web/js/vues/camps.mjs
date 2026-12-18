import { api } from '../api.mjs';
import { entete, esc, erreurBloc } from '../ui.mjs';
import { dateHeure } from '../../../shared/format.mjs';

export default async function vue() {
  const haut = entete('CAMPS', { retour: '#/vous' });
  try {
    const stages = (await api('/api/evenements')).filter(e => e.type === 'stage' && !e.annule && e.debut > Date.now());
    return { html: `${haut}<div class="contenu pile"><h2>Stages à venir</h2>
      ${stages.map(e => `<a class="bloc pile" href="#/evenement/${encodeURIComponent(e.id)}">
        <strong>${esc(e.titre)}</strong><span>${esc(e.lieu)} · ${dateHeure(e.debut)}</span>
        <span class="petit">${e.reserveClub ? 'Club · ' : ''}${e.monStatut === 'inscrit' ? 'Inscription confirmée' : e.monStatut === 'attente' ? 'En liste d’attente' : e.places && e.inscrits >= e.places ? 'Complet · liste d’attente' : 'Voir le stage et s’inscrire'}</span></a>`).join('') || '<p>Aucun stage programmé pour le moment.</p>'}
      <a class="btn secondaire" href="#/club/evenements">Calendrier du Club</a></div>` };
  } catch (err) { return { html: haut + erreurBloc(err) }; }
}
