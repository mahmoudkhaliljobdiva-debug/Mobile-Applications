import { StyleSheet, type ViewProps } from 'react-native';
import { ThemedView } from './themed-view';
export function AppCard({ style, ...props }: ViewProps) { return <ThemedView type="backgroundElement" style={[styles.card, style]} {...props} />; }
const styles = StyleSheet.create({ card: { padding: 20, borderRadius: 20, gap: 16 } });
