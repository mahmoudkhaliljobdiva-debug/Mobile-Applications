import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppButton, AppCard, AppScreen, ThemedText, useTheme } from '@mobile-apps/core';
import { categories, convert, formatValue } from '../utils/conversion';

export default function ConverterScreen() {
  const theme = useTheme();
  const [categoryIndex, setCategoryIndex] = useState(0);
  const [from, setFrom] = useState('m');
  const [to, setTo] = useState('km');
  const [input, setInput] = useState('1');
  const category = categories[categoryIndex];
  const result = convert(input, category, from, to);
  function swap() {
    setFrom(to); setTo(from);
    if (result.value !== undefined) setInput(formatValue(result.value));
  }
  return <AppScreen>
    <AppButton label="← Back to Mobile Apps" onPress={() => router.back()} />
    <ThemedText type="smallBold" themeColor="textSecondary">EVERYDAY TOOLS / 00</ThemedText>
    <ThemedText type="title" style={styles.title}>Unit Converter</ThemedText>
    <ThemedText themeColor="textSecondary">Everyday measurements, made simple.</ThemedText>
    <View style={styles.row}>{categories.map((item, index) => <AppButton key={item.id} label={item.label} selected={index === categoryIndex} onPress={() => {
      setCategoryIndex(index); setFrom(item.units[0].id); setTo(item.units[1].id); setInput('1');
    }} />)}</View>
    <AppCard>
      <ThemedText type="smallBold">Value to convert</ThemedText>
      <TextInput value={input} onChangeText={setInput} accessibilityLabel="Value to convert" keyboardType="numbers-and-punctuation" maxLength={40} selectTextOnFocus style={[styles.input, { color: theme.text, borderColor: theme.textSecondary }]} />
      <ThemedText type="smallBold">From</ThemedText>
      <View style={styles.row}>{category.units.map((u) => <AppButton key={u.id} label={u.label} selected={from === u.id} onPress={() => setFrom(u.id)} />)}</View>
      <AppButton label="Swap units" onPress={swap} />
      <ThemedText type="smallBold">To</ThemedText>
      <View style={styles.row}>{category.units.map((u) => <AppButton key={u.id} label={u.label} selected={to === u.id} onPress={() => setTo(u.id)} />)}</View>
    </AppCard>
    <AppCard>
      <ThemedText type="smallBold">Result</ThemedText>
      <ThemedText accessibilityLiveRegion="polite" type="subtitle">{result.value !== undefined ? `${formatValue(result.value)} ${to}` : result.error ?? 'Enter a value to begin.'}</ThemedText>
      {category.id === 'data' && <ThemedText type="small" themeColor="textSecondary">kB/MB/GB use powers of 1000. KiB/MiB/GiB use powers of 1024. One byte is eight bits.</ThemedText>}
      {category.id === 'temperature' && <ThemedText type="small" themeColor="textSecondary">Negative Celsius and Fahrenheit are supported above absolute zero.</ThemedText>}
    </AppCard>
    <ThemedText type="small" themeColor="textSecondary">Works offline. No accounts, uploads, or ads.</ThemedText>
  </AppScreen>;
}
const styles = StyleSheet.create({ title: { fontSize: 36, lineHeight: 44 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, input: { fontSize: 24, borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 48 } });
