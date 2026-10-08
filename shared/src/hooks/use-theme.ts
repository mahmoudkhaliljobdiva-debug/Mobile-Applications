import { useSyncExternalStore } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { Colors } from '../theme';
const subscribe = () => () => {};
export function useTheme() {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const scheme = useColorScheme();
  return Colors[scheme === 'dark' && (Platform.OS !== 'web' || hydrated) ? 'dark' : 'light'];
}
