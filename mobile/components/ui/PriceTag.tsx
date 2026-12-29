import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { fonts, uiColors } from './theme';

type PriceTagProps = { price: string; large?: boolean };

// Etiqueta de prateleira: o furo à esquerda e o verde-limão marcam sempre o menor preço.
export function PriceTag({ price, large = false }: PriceTagProps) {
  return <View style={[styles.tag, large && styles.largeTag]}>
    <View style={[styles.hole, large && styles.largeHole]} />
    <AppText style={[styles.price, large && styles.largePrice]} numberOfLines={1} adjustsFontSizeToFit>{price}</AppText>
  </View>;
}

const styles = StyleSheet.create({
  tag: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: uiColors.lime, paddingLeft: 9, paddingRight: 11, paddingVertical: 5, borderRadius: 9, borderTopLeftRadius: 16, borderBottomLeftRadius: 16 },
  largeTag: { gap: 12, paddingLeft: 16, paddingRight: 20, paddingVertical: 8, borderRadius: 14, borderTopLeftRadius: 28, borderBottomLeftRadius: 28 },
  hole: { width: 6, height: 6, borderRadius: 3, backgroundColor: uiColors.ink },
  largeHole: { width: 10, height: 10, borderRadius: 5 },
  price: { flexShrink: 1, fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 21, letterSpacing: -0.3 },
  largePrice: { fontSize: 30, lineHeight: 40, letterSpacing: -1 },
});
