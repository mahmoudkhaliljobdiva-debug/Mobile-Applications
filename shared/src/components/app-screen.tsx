import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedView } from './themed-view';
export function AppScreen({ children, contentContainerStyle, ...props }: ScrollViewProps) {
  return <ThemedView style={styles.fill}><SafeAreaView style={styles.fill}>
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, contentContainerStyle]} {...props}>{children}</ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView></ThemedView>;
}
const styles = StyleSheet.create({ fill: { flex: 1 }, content: { padding: 24, gap: 16, maxWidth: 600, width: '100%', alignSelf: 'center', paddingBottom: 40 } });
