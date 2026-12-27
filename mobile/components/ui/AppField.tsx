import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { fonts, uiColors } from './theme';

type AppFieldProps = TextInputProps & {
  label: string;
  icon?: IconName;
  error?: string;
  hint?: string;
};

export function AppField({ label, icon, error, hint, editable = true, secureTextEntry = false, style, onFocus, onBlur, ...props }: AppFieldProps) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);

  return <View collapsable={false} style={styles.wrapper}>
    <View collapsable={false} style={[styles.box, focused && styles.boxFocused, error && styles.boxError, !editable && styles.readOnly]}>
      {icon && <Icon name={icon} color={error ? uiColors.danger : focused ? uiColors.accent : uiColors.muted} size={22} />}
      <View style={styles.content}>
        <AppText style={styles.label} color={error ? uiColors.danger : focused ? uiColors.accent : uiColors.muted}>{label}</AppText>
        <TextInput
          {...props}
          accessibilityLabel={label}
          accessibilityHint={error || hint}
          accessibilityState={{ disabled: !editable }}
          editable={editable}
          secureTextEntry={secureTextEntry && !visible}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
          placeholderTextColor={uiColors.muted}
          selectionColor={uiColors.accent}
          style={[styles.input, style]}
        />
      </View>
      {secureTextEntry && <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
        onPress={() => setVisible((value) => !value)}
        style={styles.toggle}
      >
        <Icon name={visible ? 'hidden' : 'visible'} color={uiColors.muted} size={22} />
      </Pressable>}
    </View>
    {error ? <AppText variant="caption" accessibilityRole="alert" accessibilityLiveRegion="polite" color={uiColors.danger} style={styles.help}>{error}</AppText> : hint ? <AppText variant="caption" style={styles.help}>{hint}</AppText> : null}
  </View>;
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  box: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 18, backgroundColor: uiColors.surface, borderRadius: 20, borderWidth: 2, borderColor: uiColors.line },
  boxFocused: { borderColor: uiColors.accent },
  boxError: { borderColor: uiColors.danger },
  readOnly: { opacity: 0.6 },
  content: { flex: 1, minWidth: 0, paddingTop: 9, paddingBottom: 5 },
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
  input: { minHeight: 30, paddingVertical: 2, paddingHorizontal: 0, paddingRight: 12, color: uiColors.text, fontFamily: fonts.semibold, fontSize: 16, outlineColor: 'transparent' },
  toggle: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  help: { paddingHorizontal: 18 },
});
