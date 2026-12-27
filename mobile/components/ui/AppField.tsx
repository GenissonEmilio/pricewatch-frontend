import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Icon, type IconName } from './Icon';
import { uiColors } from './theme';

type AppFieldProps = TextInputProps & {
  label: string;
  icon?: IconName;
  error?: string;
  hint?: string;
};

export function AppField({ label, icon, error, hint, editable = true, secureTextEntry = false, style, onFocus, onBlur, ...props }: AppFieldProps) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);

  return <View style={styles.wrapper}>
    <Text style={styles.label}>{label}</Text>
    <View style={[styles.box, focused && styles.boxFocused, error && styles.boxError, !editable && styles.readOnly]}>
      {icon && <Icon name={icon} color={focused ? uiColors.accent : uiColors.muted} />}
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
        style={[styles.input, style]}
      />
      {secureTextEntry && <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
        onPress={() => setVisible((value) => !value)}
        style={styles.toggle}
      >
        <Icon name={visible ? 'hidden' : 'visible'} color={uiColors.muted} size={22} />
      </Pressable>}
    </View>
    {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: { color: uiColors.text, fontSize: 14, fontWeight: '600' },
  box: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, backgroundColor: uiColors.surface, borderWidth: 1.5, borderColor: uiColors.border, borderRadius: 14 },
  boxFocused: { borderColor: uiColors.accent },
  boxError: { borderColor: uiColors.danger },
  input: { flex: 1, minWidth: 0, minHeight: 49, paddingVertical: 0, paddingRight: 14, color: uiColors.text, fontSize: 16, outlineWidth: 0 },
  toggle: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  readOnly: { opacity: 0.7 },
  hint: { color: uiColors.muted, fontSize: 13 },
  error: { color: uiColors.danger, fontSize: 13 },
});
