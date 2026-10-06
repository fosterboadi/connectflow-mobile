import type { StatusBarStyle } from 'expo-status-bar';

export const theme = {
  colors: {
    background: '#F7F9FC',
    surface: '#FFFFFF',
    text: '#172033',
    mutedText: '#667085',
    primary: '#2563EB',
    border: '#E4E7EC',
    danger: '#D92D20',
    disabled: '#98A2B3',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  typography: {
    title: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34 },
    heading: { fontSize: 20, fontWeight: '700' as const, lineHeight: 26 },
    body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
    caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  },
  statusBarStyle: 'dark' as StatusBarStyle,
} as const;
