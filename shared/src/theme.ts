import { Platform } from 'react-native';
export const Colors = {
  light: { text: '#000000', background: '#ffffff', backgroundElement: '#F0F0F3', backgroundSelected: '#E0E1E6', textSecondary: '#60646C' },
  dark: { text: '#ffffff', background: '#000000', backgroundElement: '#212225', backgroundSelected: '#2E3135', textSecondary: '#B0B4BA' },
} as const;
export type ThemeColor = keyof typeof Colors.light;
export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: { sans: 'system-ui', serif: 'Georgia', rounded: 'system-ui', mono: 'monospace' },
});
export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;

// Shared glass design system; apps opt in so existing themes remain unchanged.
export const GlassPalette = {
  dark: {
    gradient: ['#0B101B', '#141A2D', '#191630'] as const,
    text: '#F8FAFC', subtext: '#BBC6D8', accent: '#67E8F9',
    primary: '#5046CF', border: 'rgba(255,255,255,0.16)',
    surface: 'rgba(36,46,66,0.58)', control: 'rgba(255,255,255,0.09)',
    selected: 'rgba(99,102,241,0.24)', positive: '#86EFAC', dock: '#101628',
  },
  light: {
    gradient: ['#F3F5FF', '#E3E9FF', '#F8F0FF'] as const,
    text: '#172239', subtext: '#526079', accent: '#4338CA',
    primary: '#5046CF', border: 'rgba(91,105,145,0.24)',
    surface: 'rgba(255,255,255,0.69)', control: 'rgba(255,255,255,0.75)',
    selected: '#E1E1FF', positive: '#146B4D', dock: '#F4F5FF',
  },
} as const;
