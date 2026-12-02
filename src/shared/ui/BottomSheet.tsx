import React from 'react';
import { Modal, View, StyleSheet, TouchableOpacity, TouchableWithoutFeedback, type ViewStyle, Keyboard, Platform } from 'react-native';
import { KeyboardScreen } from '@/shared/ui/Keyboard';
import { Text } from '@/shared/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSunMode } from '@/shared/theme';
import { useWide } from '@/shared/web/responsive';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  style?: ViewStyle;
}

export function BottomSheet({ visible, onClose, title, children, style }: BottomSheetProps) {
  const { theme } = useSunMode();
  const insets = useSafeAreaInsets();
  // Site sur grand écran : fenêtre centrée de largeur raisonnable, pas collée en bas.
  const wide = useWide();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={wide ? 'fade' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardScreen style={[styles.overlay, wide && styles.overlayWide]}>
        <TouchableWithoutFeedback onPress={() => { Keyboard.dismiss(); onClose(); }}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
        <View style={[styles.keyboardView, wide && styles.centerWide]} pointerEvents="box-none">
          <View
            style={[
              styles.sheet,
              { backgroundColor: theme.card, paddingBottom: insets.bottom + 16 },
              style,
              wide && styles.sheetWide,
            ]}
          >
            {!wide && <View style={[styles.handle, { backgroundColor: theme.cardBorder }]} />}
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
        </View>
      </KeyboardScreen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  keyboardView: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 24,
    paddingTop: 12,
    maxHeight: '90%',
  },
  overlayWide: { justifyContent: 'center' },
  centerWide: { justifyContent: 'center', alignItems: 'center', padding: 32 },
  sheetWide: { width: '100%', maxWidth: 580, maxHeight: '88%', borderRadius: 32, paddingTop: 24, paddingBottom: 20 },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
});
