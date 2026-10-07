import type { StatusBarStyle } from 'expo-status-bar';

export const theme = {
  colors: {
    background: '#F2F3F5',
    surface: '#FCFCFD',
    text: '#202938',
    mutedText: '#667085',
    primary: '#3D4F73',
    border: '#D5D9E0',
    danger: '#B42318',
    disabled: '#8A94A6',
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
