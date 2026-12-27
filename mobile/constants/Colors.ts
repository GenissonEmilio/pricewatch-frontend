import { uiColors } from '@/components/ui/theme';

const light = {
  text: uiColors.text,
  background: uiColors.background,
  tint: uiColors.accent,
  tabIconDefault: uiColors.muted,
  tabIconSelected: uiColors.accent,
};

// O app usa somente o tema claro.
export default { light, dark: light };
