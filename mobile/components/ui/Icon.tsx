import { StyleSheet, Text, type ColorValue } from 'react-native';

import { fonts, uiColors } from './theme';

// Códigos do Material Symbols Rounded presentes em assets/fonts/PriceWatchIcons-*.ttf.
const icons = {
  account: '\uf0d3',
  alert: '\ue399',
  back: '\ue5c4',
  catalog: '\uef7a',
  close: '\ue5cd',
  delete: '\ue92e',
  down: '\ue313',
  drop: '\ue8e3',
  edit: '\uf097',
  email: '\ue159',
  error: '\uf8b6',
  filter: '\ue429',
  hidden: '\ue8f5',
  history: '\ue6e1',
  home: '\ue9b2',
  info: '\ue88e',
  lock: '\ue899',
  logout: '\ue9ba',
  monitoring: '\ue8e5',
  next: '\ue5cc',
  notification: '\ue7f5',
  open: '\ue89e',
  pause: '\ue034',
  play: '\ue037',
  refresh: '\ue5d5',
  store: '\uea12',
  success: '\uf0be',
  tag: '\uf05b',
  target: '\uf0c6',
  up: '\ue316',
  visible: '\ue8f4',
} as const;

export type IconName = keyof typeof icons;

type IconProps = { name: IconName; size?: number; color?: ColorValue; filled?: boolean };

// Os ícones são decorativos: o nome acessível fica no botão ou no texto ao lado.
export function Icon({ name, size = 22, color = uiColors.accent, filled = false }: IconProps) {
  return <Text
    aria-hidden
    accessibilityElementsHidden
    importantForAccessibility="no"
    allowFontScaling={false}
    style={[styles.icon, { width: size, height: size, fontSize: size, lineHeight: size, color }, filled && styles.filled]}
  >
    {icons[name]}
  </Text>;
}

const styles = StyleSheet.create({
  icon: { fontFamily: fonts.icon, textAlign: 'center', includeFontPadding: false },
  filled: { fontFamily: fonts.iconFilled },
});
