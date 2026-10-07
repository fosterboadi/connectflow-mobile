import type { StatusBarStyle } from 'expo-status-bar';

export const theme = {
  colors: {
    background: '#E8EDF4',
    surface: '#FFFFFF',
    text: '#172033',
    mutedText: '#475467',
    primary: '#2563EB',
    border: '#C7D0DC',
    danger: '#D92D20',
    disabled: '#667085',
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
