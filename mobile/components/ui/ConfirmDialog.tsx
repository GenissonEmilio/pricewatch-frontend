import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from './AppButton';
import { AppText } from './AppText';
import { uiColors } from './theme';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  destructive?: boolean;
};

export function ConfirmDialog({ visible, title, message, confirmLabel, onConfirm, onCancel, loading = false, destructive = false }: ConfirmDialogProps) {
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={() => { if (!loading) onCancel(); }} accessibilityViewIsModal>
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} disabled={loading} accessibilityLabel="Fechar confirmação" />
      <ConfirmDialogContent title={title} message={message} confirmLabel={confirmLabel} onConfirm={onConfirm} onCancel={onCancel} loading={loading} destructive={destructive} />
    </View>
  </Modal>;
}

export function ConfirmDialogContent({ title, message, confirmLabel, onConfirm, onCancel, loading = false, destructive = false }: Omit<ConfirmDialogProps, 'visible'>) {
  return <View style={styles.dialog}>
        <AppText variant="title" accessibilityRole="header">{title}</AppText>
        <AppText color={uiColors.muted}>{message}</AppText>
        <View style={styles.actions}>
          <AppButton label="Cancelar" onPress={onCancel} variant="secondary" disabled={loading} />
          <AppButton label={confirmLabel} onPress={onConfirm} variant={destructive ? 'danger' : 'primary'} loading={loading} />
        </View>
      </View>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(23, 21, 46, 0.6)' },
  dialog: { backgroundColor: uiColors.surface, borderRadius: 32, padding: 24, gap: 10, width: '100%', maxWidth: 440, alignSelf: 'center' },
  actions: { gap: 10, marginTop: 14 },
});
