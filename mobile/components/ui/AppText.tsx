import { StyleSheet, Text, type TextProps } from 'react-native';

import { fonts, uiColors } from './theme';

type AppTextProps = TextProps & { variant?: keyof typeof variants; color?: string };

export function AppText({ variant = 'body', color, style, ...props }: AppTextProps) {
  return <Text {...props} style={[variants[variant], color !== undefined && { color }, style]} />;
}

const variants = StyleSheet.create({
  display: { color: uiColors.text, fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 37, letterSpacing: -0.8 },
  title: { color: uiColors.text, fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 31, letterSpacing: -0.5 },
  heading: { color: uiColors.text, fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  strong: { color: uiColors.text, fontFamily: fonts.bold, fontSize: 15, lineHeight: 21 },
  body: { color: uiColors.text, fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  caption: { color: uiColors.muted, fontFamily: fonts.medium, fontSize: 13, lineHeight: 19 },
});
