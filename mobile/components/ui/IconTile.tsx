import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { uiColors } from './theme';

type IconTileProps = { icon: IconName } | { initials: string };

export function IconTile(props: IconTileProps) {
  return <View style={styles.tile} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {'icon' in props
      ? <Icon name={props.icon} size={24} />
      : <Text style={styles.initials} maxFontSizeMultiplier={1.2}>{props.initials}</Text>}
  </View>;
}

export function initialsOf(name: string) {
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1] : '';
  return `${words[0].charAt(0)}${last.charAt(0)}`.toUpperCase();
}

const styles = StyleSheet.create({
  tile: { width: 48, height: 48, borderRadius: 14, backgroundColor: uiColors.accentLight, alignItems: 'center', justifyContent: 'center' },
  initials: { color: uiColors.accent, fontSize: 15, fontWeight: '700' },
});
