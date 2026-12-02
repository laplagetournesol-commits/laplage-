// Site sur ordinateur : en-tête des pages secondaires (Menu, Commander, Profil…).
// L'en-tête standard s'étirait sur toute la fenêtre, flèche collée au bord gauche.
// Ici : même fond que la page, contenu centré sur la largeur de la barre du haut.
// Utilisé seulement si useWide() est vrai ; iPhone et Android gardent l'en-tête natif.
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/shared/ui/Text';
import { useSunMode } from '@/shared/theme';
import { CONTENT_MAX, WIDE_PAD } from './responsive';

type Props = {
  options: { title?: string; headerRight?: (p: { tintColor?: string; canGoBack: boolean }) => React.ReactNode };
  route: { name: string };
  max?: number;
};

export function WideHeader({ options, route, max = CONTENT_MAX }: Props) {
  const { theme } = useSunMode();
  const title = options.title ?? route.name;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={[styles.bar, { backgroundColor: theme.background, borderBottomColor: theme.cardBorder }]}>
      <View style={[styles.inner, { maxWidth: max + WIDE_PAD * 2 }]}>
        <TouchableOpacity onPress={goBack} style={styles.back} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name="arrow-back" size={22} color={theme.text} />
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>{title}</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
        {options.headerRight?.({ tintColor: theme.text, canGoBack: router.canGoBack() })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { width: '100%', borderBottomWidth: StyleSheet.hairlineWidth },
  inner: { width: '100%', alignSelf: 'center', paddingHorizontal: WIDE_PAD, height: 60, flexDirection: 'row', alignItems: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingRight: 12, cursor: 'pointer' } as never,
  title: { fontSize: 20, fontWeight: '800' },
});
