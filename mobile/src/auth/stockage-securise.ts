import * as SecureStore from 'expo-secure-store';
import { coffreSecret, type CoffreJetons } from './coffre';

export function coffreAppareil(): CoffreJetons {
  return coffreSecret({
    getItemAsync: (cle) => SecureStore.getItemAsync(cle),
    setItemAsync: (cle, valeur) => SecureStore.setItemAsync(cle, valeur),
    deleteItemAsync: (cle) => SecureStore.deleteItemAsync(cle),
  });
}
