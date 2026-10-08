import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../hooks/use-theme';
import { ThemedText } from './themed-text';
export function AppButton({ label, onPress, selected = false, disabled = false }: { label: string; onPress: () => void; selected?: boolean; disabled?: boolean }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, { backgroundColor: selected ? '#2563EB' : theme.backgroundElement, opacity: disabled || pressed ? 0.55 : 1 }]}>
    <ThemedText style={selected ? styles.white : undefined}>{label}</ThemedText>
  </Pressable>;
}
const styles = StyleSheet.create({ button: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, white: { color: '#FFFFFF' } });
