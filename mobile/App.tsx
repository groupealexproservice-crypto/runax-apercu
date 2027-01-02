import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { creerClient, ErreurApi, type ClientMobile } from './src/api/client';
import { codeSecondFacteurValide, type EntreeCalendrierMobile, type SortieJournalMobile } from './src/api/contrat';
import { coffreAppareil } from './src/auth/stockage-securise';
import { urlApi } from './src/config';
import { etatAujourdhui, etatCalendrier, etatDepuisErreur, etatJournal, messagePourCause } from './src/ecrans/etats';
import { autreLangue, type Langue } from './src/i18n/langue';
import { remplir, textesDe } from './src/i18n/textes';
import { ONGLETS, type Onglet } from './src/navigation/onglets';
import { couleurs } from './src/theme';

type EcranAuth = { etape: 'connexion' } | { etape: 'second-facteur'; defi: string };

export default function App() {
  const [langue, setLangue] = useState<Langue>('fr');
  const t = textesDe(langue);
  const client = useMemo<ClientMobile>(() => creerClient({ baseUrl: urlApi(), coffre: coffreAppareil() }), []);
  const [session, setSession] = useState(false);
  const [auth, setAuth] = useState<EcranAuth>({ etape: 'connexion' });
  const [onglet, setOnglet] = useState<Onglet>('aujourdhui');
  const [courriel, setCourriel] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [sonde, setSonde] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    (async () => {
      try {
        const sante = await client.sonderSante();
        const contrat = await client.sonderContratMobile();
        if (!actif) return;
        setSonde(
          `${t.etats.apiExistante} (${sante.etat}). ${contrat === 'absent' ? t.etats.apiMobileAbsente : ''}`.trim(),
        );
      } catch {
        if (actif) setSonde(t.etats.horsLigne);
      }
    })();
    return () => {
      actif = false;
    };
  }, [client, t]);

  const connecter = useCallback(async () => {
    setOccupe(true);
    setMessage(null);
    try {
      const reponse = await client.connecter(courriel.trim(), motDePasse);
      setMotDePasse('');
      if (reponse.etape === 'second-facteur') {
        setAuth({ etape: 'second-facteur', defi: reponse.defi });
      } else {
        setSession(true);
      }
    } catch (erreur) {
      setMessage(erreur instanceof ErreurApi ? messagePourCause(erreur.causeEchec, t) : t.etats.serveur);
    } finally {
      setOccupe(false);
    }
  }, [client, courriel, motDePasse, t]);

  const confirmer = useCallback(async () => {
    if (auth.etape !== 'second-facteur') return;
    if (!codeSecondFacteurValide(code)) {
      setMessage(t.etats.codeRefuse);
      return;
    }
    setOccupe(true);
    setMessage(null);
    try {
      await client.confirmerSecondFacteur(auth.defi, code.trim());
      setCode('');
      setSession(true);
    } catch (erreur) {
      setMessage(erreur instanceof ErreurApi ? messagePourCause(erreur.causeEchec, t) : t.etats.serveur);
    } finally {
      setOccupe(false);
    }
  }, [auth, client, code, t]);

  const deconnecter = useCallback(async () => {
    await client.deconnecter();
    setSession(false);
    setAuth({ etape: 'connexion' });
  }, [client]);

  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="light" />
      <View style={styles.entete}>
        <Text style={styles.marque}>{t.marque}</Text>
        <Pressable onPress={() => setLangue(autreLangue(langue))} accessibilityRole="button">
          <Text style={styles.lienClair}>{t.basculerLangue}</Text>
        </Pressable>
      </View>
      {!session ? (
        <ScrollView contentContainerStyle={styles.corps}>
          <Text style={styles.titre}>
            {auth.etape === 'connexion' ? t.connexion.titre : t.connexion.secondFacteurTitre}
          </Text>
          <Text style={styles.lead}>
            {auth.etape === 'connexion' ? t.connexion.lead : t.connexion.secondFacteurLead}
          </Text>
          {sonde ? <Text style={styles.note}>{sonde}</Text> : null}
          {auth.etape === 'connexion' ? (
            <>
              <Text style={styles.label}>{t.connexion.courriel}</Text>
              <TextInput
                value={courriel}
                onChangeText={setCourriel}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.champ}
              />
              <Text style={styles.label}>{t.connexion.motDePasse}</Text>
              <TextInput value={motDePasse} onChangeText={setMotDePasse} secureTextEntry style={styles.champ} />
              <Pressable style={styles.bouton} onPress={connecter} disabled={occupe}>
                <Text style={styles.boutonTexte}>{occupe ? t.connexion.enCours : t.connexion.envoyer}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.label}>{t.connexion.code}</Text>
              <TextInput value={code} onChangeText={setCode} autoCapitalize="none" style={styles.champ} />
              <Pressable style={styles.bouton} onPress={confirmer} disabled={occupe}>
                <Text style={styles.boutonTexte}>{t.connexion.confirmer}</Text>
              </Pressable>
            </>
          )}
          {message ? <Text style={styles.erreur}>{message}</Text> : null}
        </ScrollView>
      ) : (
        <View style={styles.membre}>
          <View style={styles.onglets}>
            {ONGLETS.map((id) => (
              <Pressable key={id} onPress={() => setOnglet(id)} style={styles.onglet}>
                <Text style={onglet === id ? styles.ongletActif : styles.ongletTexte}>{t.nav[id]}</Text>
              </Pressable>
            ))}
          </View>
          <ScrollView contentContainerStyle={styles.corps}>
            {onglet === 'aujourdhui' ? <EcranAujourdhui client={client} langue={langue} /> : null}
            {onglet === 'journal' ? <EcranJournal client={client} langue={langue} /> : null}
            {onglet === 'calendrier' ? <EcranCalendrier client={client} langue={langue} /> : null}
            <Pressable onPress={deconnecter}>
              <Text style={styles.lien}>{t.connexion.deconnexion}</Text>
            </Pressable>
          </ScrollView>
        </View>
      )}
    </SafeAreaView>
  );
}

function EcranAujourdhui({ client, langue }: { client: ClientMobile; langue: Langue }) {
  const t = textesDe(langue);
  const [etat, setEtat] = useState<
    ReturnType<typeof etatAujourdhui> | { statut: 'chargement' } | { statut: 'erreur'; message: string }
  >({
    statut: 'chargement',
  });
  useEffect(() => {
    let actif = true;
    (async () => {
      try {
        const tableau = await client.lireAujourdhui();
        if (!actif) return;
        const suivant = etatAujourdhui(tableau, t);
        setEtat(suivant);
      } catch (erreur) {
        if (actif) setEtat(etatDepuisErreur(erreur, t));
      }
    })();
    return () => {
      actif = false;
    };
  }, [client, t]);
  if (etat.statut === 'chargement') return <Chargement texte={t.etats.chargement} />;
  if (etat.statut === 'erreur' || etat.statut === 'vide') return <Note texte={etat.message} />;
  const tableau = etat.donnees as {
    prenom: string | null;
    seanceDuJour: { titre: string; dureeMin: number } | null;
    volume7j: { sorties: number; metres: number } | null;
  };
  const salut = tableau.prenom ? remplir(t.aujourdhui.salutNom, { name: tableau.prenom }) : t.aujourdhui.salut;
  return (
    <View>
      <Text style={styles.titre}>{t.aujourdhui.titre}</Text>
      <Text style={styles.lead}>{salut}</Text>
      <Text style={styles.label}>{t.aujourdhui.seance}</Text>
      <Text style={styles.lead}>{tableau.seanceDuJour ? tableau.seanceDuJour.titre : t.aujourdhui.aucuneSeance}</Text>
    </View>
  );
}

function EcranJournal({ client, langue }: { client: ClientMobile; langue: Langue }) {
  const t = textesDe(langue);
  const [etat, setEtat] = useState<
    | { statut: 'chargement' }
    | { statut: 'vide' | 'erreur'; message: string }
    | { statut: 'pret'; sorties: SortieJournalMobile[] }
  >({ statut: 'chargement' });
  useEffect(() => {
    let actif = true;
    (async () => {
      try {
        const journal = await client.lireJournal();
        if (!actif) return;
        const suivant = etatJournal(journal.sorties, t);
        if (suivant.statut === 'vide') setEtat({ statut: 'vide', message: suivant.message });
        else setEtat({ statut: 'pret', sorties: journal.sorties });
      } catch (erreur) {
        if (actif) {
          const e = etatDepuisErreur(erreur, t);
          setEtat({ statut: 'erreur', message: e.statut === 'erreur' ? e.message : t.etats.serveur });
        }
      }
    })();
    return () => {
      actif = false;
    };
  }, [client, t]);
  if (etat.statut === 'chargement') return <Chargement texte={t.etats.chargement} />;
  if (etat.statut !== 'pret') return <Note texte={etat.message} />;
  return (
    <View>
      <Text style={styles.titre}>{t.journal.titre}</Text>
      {etat.sorties.map((sortie) => (
        <View key={sortie.id} style={styles.carte}>
          <Text style={styles.label}>{sortie.titre}</Text>
          <Text style={styles.note}>
            {sortie.date} · {sortie.distanceM} m · {sortie.allure}
          </Text>
        </View>
      ))}
    </View>
  );
}

function EcranCalendrier({ client, langue }: { client: ClientMobile; langue: Langue }) {
  const t = textesDe(langue);
  const [etat, setEtat] = useState<
    | { statut: 'chargement' }
    | { statut: 'vide' | 'erreur'; message: string }
    | { statut: 'pret'; entrees: EntreeCalendrierMobile[] }
  >({ statut: 'chargement' });
  useEffect(() => {
    let actif = true;
    (async () => {
      try {
        const calendrier = await client.lireCalendrier();
        if (!actif) return;
        const suivant = etatCalendrier(calendrier.entrees, t);
        if (suivant.statut === 'vide') setEtat({ statut: 'vide', message: suivant.message });
        else setEtat({ statut: 'pret', entrees: calendrier.entrees });
      } catch (erreur) {
        if (actif) {
          const e = etatDepuisErreur(erreur, t);
          setEtat({ statut: 'erreur', message: e.statut === 'erreur' ? e.message : t.etats.serveur });
        }
      }
    })();
    return () => {
      actif = false;
    };
  }, [client, t]);
  if (etat.statut === 'chargement') return <Chargement texte={t.etats.chargement} />;
  if (etat.statut !== 'pret') return <Note texte={etat.message} />;
  return (
    <View>
      <Text style={styles.titre}>{t.calendrier.titre}</Text>
      {etat.entrees.map((entree) => (
        <View key={entree.id} style={styles.carte}>
          <Text style={styles.label}>{entree.titre}</Text>
          <Text style={styles.note}>
            {entree.date} · {entree.type}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Chargement({ texte }: { texte: string }) {
  return (
    <View style={styles.centre}>
      <ActivityIndicator color={couleurs.cobalt} />
      <Text style={styles.note}>{texte}</Text>
    </View>
  );
}

function Note({ texte }: { texte: string }) {
  return <Text style={styles.note}>{texte}</Text>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.blanc },
  entete: {
    backgroundColor: couleurs.graphite,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  marque: { color: couleurs.texteInverse, fontSize: 22, fontWeight: '700' },
  lienClair: { color: couleurs.texteInverse, fontSize: 16 },
  corps: { padding: 20, gap: 12 },
  membre: { flex: 1 },
  titre: { fontSize: 28, fontWeight: '700', color: couleurs.texte },
  lead: { fontSize: 16, color: couleurs.muted, lineHeight: 22 },
  label: { fontSize: 14, fontWeight: '600', color: couleurs.texte, marginTop: 8 },
  champ: {
    borderWidth: 1,
    borderColor: couleurs.bord,
    backgroundColor: couleurs.carte,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  bouton: { backgroundColor: couleurs.cobalt, borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 8 },
  boutonTexte: { color: couleurs.blanc, fontWeight: '700', fontSize: 16 },
  erreur: { color: couleurs.danger, marginTop: 8 },
  note: { color: couleurs.muted, fontSize: 15, lineHeight: 21 },
  lien: { color: couleurs.cobalt, marginTop: 24, fontSize: 16 },
  onglets: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: couleurs.bord },
  onglet: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  ongletTexte: { color: couleurs.muted },
  ongletActif: { color: couleurs.cobalt, fontWeight: '700' },
  carte: { backgroundColor: couleurs.carte, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: couleurs.bord },
  centre: { alignItems: 'center', gap: 8, padding: 24 },
});
