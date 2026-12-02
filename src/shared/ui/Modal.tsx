import React from 'react';
import { Keyboard, Modal as RNModal, View, StyleSheet, TouchableOpacity, TouchableWithoutFeedback, type ViewStyle } from 'react-native';
import { KeyboardScreen } from '@/shared/ui/Keyboard';
import { Text } from '@/shared/ui/Text';
import { Ionicons } from '@expo/vector-icons';
import { useSunMode } from '@/shared/theme';
import { useWide } from '@/shared/web/responsive';

interface ModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  style?: ViewStyle;
}

export function Modal({ visible, onClose, title, children, style }: ModalProps) {
  const { theme } = useSunMode();
  // Site sur grand écran : fenêtre de largeur raisonnable au centre.
  const wide = useWide();

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardScreen style={styles.backdrop}>
      <TouchableWithoutFeedback onPress={() => { Keyboard.dismiss(); onClose(); }}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={() => Keyboard.dismiss()}>
            <View
              style={[
                styles.content,
                { backgroundColor: theme.card },
                style,
                wide && { maxWidth: 480 },
              ]}
            >
              {title && (
                <View style={styles.header}>
                  <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
                  <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Ionicons name="close" size={24} color={theme.textSecondary} />
                  </TouchableOpacity>
                </View>
              )}
              {children}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
      </KeyboardScreen>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  content: {
    width: '100%',
    borderRadius: 32,
    padding: 24,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
