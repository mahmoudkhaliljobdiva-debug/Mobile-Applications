import { View, type ViewProps } from 'react-native';
import { type ThemeColor } from '../theme';
import { useTheme } from '../hooks/use-theme';
export type ThemedViewProps = ViewProps & { lightColor?: string; darkColor?: string; type?: ThemeColor };
export function ThemedView({ style, lightColor, darkColor, type, ...props }: ThemedViewProps) {
  const theme = useTheme();
  const backgroundColor = (theme.background === '#000000' ? darkColor : lightColor) ?? theme[type ?? 'background'];
  return <View style={[{ backgroundColor }, style]} {...props} />;
}
