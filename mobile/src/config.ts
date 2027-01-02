import Constants from 'expo-constants';

export function urlApi(): string {
  const extra = Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined;
  const depuisEnv = process.env.EXPO_PUBLIC_RUNAX_API_URL?.trim();
  if (depuisEnv) return depuisEnv.replace(/\/$/, '');
  if (extra?.apiBaseUrl) return extra.apiBaseUrl.replace(/\/$/, '');
  return 'https://runax.ca';
}
