// Tableau de bord de l'équipe RUNAX : chiffres agrégés, sans aucune donnée personnelle.
// Comptes réels et comptes de test séparés (les comptes de test ne gonflent jamais les chiffres).

export function routesTableau(r, h) {
  const { base, conf } = h;
  r.get('/api/admin/tableau', (ctx) => {
    h.exigerRole(ctx, 'admin');
    const maintenant = h.maintenant();
    const semaine = maintenant - 7 * 86400e3, mois = maintenant - 30 * 86400e3;
    const filtre = `lower(courriel) ${ctx.url.searchParams.get('test') === '1' ? '' : 'NOT '}LIKE '%@' || ?`;
    const d = conf.domaineTest;
    const n = (sql, ...p) => base.get(sql, ...p).n;
    const ids = `SELECT id FROM utilisateurs WHERE ${filtre}`;
    const acts = (depuis) => base.get(`SELECT COUNT(*) n, COALESCE(SUM(json_extract(resume, '$.distanceM')), 0) m, COUNT(DISTINCT utilisateur_id) u
      FROM activites WHERE debut >= ? AND doublon_de IS NULL AND utilisateur_id IN (${ids})`, depuis, d);
    const s7 = acts(semaine), s30 = acts(mois);
    return {
      comptesDeTest: ctx.url.searchParams.get('test') === '1',
      membres: {
        total: n(`SELECT COUNT(*) n FROM utilisateurs WHERE ${filtre}`, d),
        nouveaux7j: n(`SELECT COUNT(*) n FROM utilisateurs WHERE cree_le >= ? AND ${filtre}`, semaine, d),
        actifs7j: s7.u, actifs30j: s30.u,
        courrielConfirme: n(`SELECT COUNT(*) n FROM utilisateurs WHERE courriel_verifie = 1 AND ${filtre}`, d),
        profilPublic: n(`SELECT COUNT(*) n FROM utilisateurs WHERE json_extract(profil, '$.profilPublic') = 1 AND ${filtre}`, d),
      },
      sorties: { semaine: s7.n, distanceSemaineM: Math.round(s7.m), mois: s30.n, distanceMoisM: Math.round(s30.m),
        publiees7j: n(`SELECT COUNT(*) n FROM activites WHERE publie_le >= ? AND utilisateur_id IN (${ids})`, semaine, d) },
      plans: { actifs: n(`SELECT COUNT(*) n FROM plans WHERE actif = 1 AND utilisateur_id IN (${ids})`, d) },
      coaching: {
        actifs: n(`SELECT COUNT(*) n FROM coaching_dossiers WHERE statut = 'actif' AND athlete_id IN (${ids})`, d),
        payes: n(`SELECT COUNT(*) n FROM coaching_dossiers WHERE statut = 'actif' AND source = 'paiement' AND athlete_id IN (${ids})`, d),
        sansCoach: n(`SELECT COUNT(*) n FROM coaching_dossiers WHERE statut = 'actif' AND coach_id IS NULL AND athlete_id IN (${ids})`, d),
        demandesEnAttente: n(`SELECT COUNT(*) n FROM plan_changements WHERE statut = 'en_attente_coach' AND utilisateur_id IN (${ids})`, d),
      },
      club: {
        membres: n(`SELECT COUNT(*) n FROM club WHERE statut = 'membre' AND utilisateur_id IN (${ids})`, d),
        demandes: n(`SELECT COUNT(*) n FROM club WHERE statut = 'en_attente' AND utilisateur_id IN (${ids})`, d),
      },
      communaute: {
        evenementsAVenir: n('SELECT COUNT(*) n FROM evenements WHERE debut >= ? AND annule = 0', maintenant),
        signalementsOuverts: n('SELECT COUNT(*) n FROM signalements WHERE traite = 0'),
        segmentsPartages: n('SELECT COUNT(*) n FROM troncons WHERE public = 1 AND test = ?', ctx.url.searchParams.get('test') === '1' ? 1 : 0),
        notificationsTelephone: n(`SELECT COUNT(DISTINCT utilisateur_id) n FROM push_abonnements WHERE utilisateur_id IN (${ids})`, d),
      },
      genereLe: maintenant,
    };
  });
}
