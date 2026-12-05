import type { StatusBarStyle } from 'expo-status-bar';

export const theme = {
  colors: {
    background: '#F6F4EF',
    surface: '#FFFFFF',
    text: '#192F2A',
    mutedText: '#536660',
    primary: '#00675C',
    primaryTint: '#DDF0E8',
    ink: '#102B27',
    railActive: '#214740',
    railText: '#BFDBCF',
    success: '#047857',
    brass: '#F6D792',
    brassInk: '#5A4218',
    lilac: '#EBE1F7',
    lilacInk: '#573575',
    rose: '#F6DFD8',
    roseInk: '#783C34',
    border: '#DCDDD2',
    danger: '#B42318',
    disabled: '#66776E',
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
