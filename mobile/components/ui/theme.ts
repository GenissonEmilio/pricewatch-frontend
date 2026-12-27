export const uiColors = {
  ink: '#17152E',
  accent: '#5B45E8',
  accentSoft: '#ECE9FF',
  // Cor da etiqueta de preço: só para o menor preço e para meta atingida.
  lime: '#D6F74C',
  background: '#F5F5FA',
  surface: '#FFFFFF',
  field: '#ECEBF5',
  line: '#E2E0EE',
  text: '#17152E',
  muted: '#656280',
  mutedOnInk: '#B4B0D0',
  success: '#0B7A55',
  successSoft: '#DDF5EA',
  warning: '#8F5200',
  warningSoft: '#FFF0D9',
  danger: '#C02B47',
  dangerSoft: '#FFE8EC',
} as const;

// No Android, cada peso de uma fonte própria precisa ser uma família separada.
export const fonts = {
  medium: 'PlusJakartaSans-Medium',
  semibold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
  extrabold: 'PlusJakartaSans-ExtraBold',
  icon: 'PriceWatchIcons-Outline',
  iconFilled: 'PriceWatchIcons-Filled',
} as const;

export const softShadow = '0px 6px 24px rgba(23, 21, 46, 0.06)';
