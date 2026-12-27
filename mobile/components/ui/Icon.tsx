import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { uiColors } from './theme';

// iOS usa SF Symbols; Android e web usam Material Symbols.
const icons = {
  account: { ios: 'person', android: 'person', web: 'person' },
  alert: { ios: 'bell.badge', android: 'notifications_active', web: 'notifications_active' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  catalog: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  delete: { ios: 'trash', android: 'delete', web: 'delete' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  email: { ios: 'envelope', android: 'mail', web: 'mail' },
  empty: { ios: 'tray', android: 'inbox', web: 'inbox' },
  error: { ios: 'exclamationmark.triangle', android: 'error', web: 'error' },
  filter: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' },
  history: { ios: 'chart.xyaxis.line', android: 'show_chart', web: 'show_chart' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  monitoring: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' },
  next: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  notification: { ios: 'bell', android: 'notifications', web: 'notifications' },
  open: { ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' },
  pause: { ios: 'pause', android: 'pause', web: 'pause' },
  play: { ios: 'play', android: 'play_arrow', web: 'play_arrow' },
  product: { ios: 'shippingbox', android: 'package_2', web: 'package_2' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  success: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
  target: { ios: 'flag', android: 'flag', web: 'flag' },
  visible: { ios: 'eye', android: 'visibility', web: 'visibility' },
  hidden: { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' },
} satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof icons;

type IconProps = { name: IconName; size?: number; color?: SymbolViewProps['tintColor'] };

// Os ícones são decorativos: o nome acessível fica no botão ou no texto ao lado.
export function Icon({ name, size = 20, color = uiColors.accent }: IconProps) {
  return <SymbolView
    name={icons[name]}
    size={size}
    tintColor={color}
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
  />;
}
