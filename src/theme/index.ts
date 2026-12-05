import type { StatusBarStyle } from 'expo-status-bar';

export const theme = {
  colors: {
    background: '#F3F6FC',
    surface: '#FFFFFF',
    text: '#141F37',
    mutedText: '#56647D',
    primary: '#304DD2',
    primaryTint: '#E8EDFF',
    ink: '#101B35',
    railActive: '#263866',
    railText: '#BECBE8',
    success: '#047857',
    border: '#DCE4F1',
    danger: '#B42318',
    disabled: '#747E94',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  typography: {
    title: { fontSize: 32, fontWeight: '700' as const, lineHeight: 39 },
    heading: { fontSize: 20, fontWeight: '700' as const, lineHeight: 26 },
    body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
    caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  },
  statusBarStyle: 'dark' as StatusBarStyle,
} as const;
