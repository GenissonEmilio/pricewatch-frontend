import { useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { illustrations } from '@/components/ui';

// Sem foto na API, uma ilustração é escolhida pelas palavras do nome. "Telefone" vem antes de "fone".
const kinds = [
  { words: /telefone|celular|smartphone|iphone|galaxy/i, image: illustrations.phone, color: '#E4DFFF' },
  { words: /\bfone|headset|headphone/i, image: illustrations.headphones, color: '#D3F1E4' },
  { words: /teclado|mouse/i, image: illustrations.keyboard, color: '#FFE2D1' },
  { words: /notebook|laptop|computador/i, image: illustrations.laptop, color: '#D8E8FF' },
  { words: /leite|caf[eé]|arroz|feij[aã]o|a[cç][uú]car|biscoito|chocolate|creme|suco|[aá]gua|refrigerante|macarr[aã]o/i, image: illustrations.grocery, color: '#E9F3B8' },
];
const other = { image: illustrations.bag, color: '#E4DFFF' };

export function productKind(name = '') {
  return kinds.find(kind => kind.words.test(name)) ?? other;
}

type ProductImageProps = { name?: string; imageUrl?: string | null; style?: StyleProp<ViewStyle> };

export function ProductImage({ name, imageUrl, style }: ProductImageProps) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const kind = productKind(name);
  const photo = imageUrl && imageUrl !== failedUrl ? imageUrl : undefined;
  return <View style={[styles.box, { backgroundColor: photo ? '#FFFFFF' : kind.color }, style]}>
    <Image
      source={photo ? { uri: photo } : kind.image}
      onError={() => { if (photo) setFailedUrl(photo); }}
      resizeMode="contain"
      style={photo ? styles.photo : styles.illustration}
      accessible={false}
    />
  </View>;
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  illustration: { width: '80%', height: '80%' },
  photo: { width: '100%', height: '100%' },
});
