import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from './AppButton';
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
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        <Text style={styles.message}>{message}</Text>
        <View style={styles.actions}>
          <AppButton label="Cancelar" onPress={onCancel} variant="secondary" disabled={loading} />
          <AppButton label={confirmLabel} onPress={onConfirm} variant={destructive ? 'danger' : 'primary'} loading={loading} />
        </View>
      </View>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.55)' },
  dialog: { backgroundColor: uiColors.surface, borderRadius: 20, padding: 24, gap: 16 },
  title: { color: uiColors.text, fontSize: 20, fontWeight: '700' },
  message: { color: uiColors.muted, fontSize: 16, lineHeight: 22 },
  actions: { gap: 10 },
});
