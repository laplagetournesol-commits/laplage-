// Accueil : « Venir à la plage ». Un appui ouvre Google Maps, Waze ou Plans
// avec l'itinéraire jusqu'à la plage (liens officiels, gratuits, sans clé).
// L'app de navigation s'ouvre si elle est installée, sinon son site.
import React from 'react';
import { View, TouchableOpacity, StyleSheet, Linking, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/shared/ui/Text';
import { useSunMode } from '@/shared/theme';
import { palette } from '@/shared/theme/colors';
import { i18n } from '@/shared/i18n';

// Fiche Google Maps « Les Tournesols », Av. España, 29680 Estepona (relevée le 02/12/2026).
export const BEACH_LAT = 36.4276161;
export const BEACH_LNG = -5.1380101;
export const BEACH_ADDRESS = 'Av. España, 29680 Estepona';
const POS = `${BEACH_LAT},${BEACH_LNG}`;

type Nav = 'google' | 'waze' | 'apple';

export function routeUrl(n: Nav): string {
  if (n === 'google') return `https://www.google.com/maps/dir/?api=1&destination=${POS}&travelmode=driving&dir_action=navigate`;
  // Même forme que la conciergerie (vérifiée sur iPhone) : virgule encodée, www, utm_source.
  if (n === 'waze') return `https://www.waze.com/ul?ll=${encodeURIComponent(POS)}&navigate=yes&zoom=17&utm_source=lestournesols`;
  return `https://maps.apple.com/?daddr=${POS}&q=${encodeURIComponent('Les Tournesols')}&dirflg=d`;
}

// Waze : le site waze.com/live-map répond « 403 Forbidden » depuis certaines connexions
// (constaté le 02/12). Dans l'appli, on ouvre donc directement l'appli Waze (waze://),
// et le lien web seulement si Waze n'est pas installée.
const WAZE_APP = `waze://?ll=${POS}&navigate=yes`;

function open(n: Nav) {
  if (n === 'waze' && Platform.OS !== 'web') {
    Linking.openURL(WAZE_APP).catch(() => Linking.openURL(routeUrl('waze')).catch(() => {}));
    return;
  }
  Linking.openURL(routeUrl(n)).catch(() => {});
}

// Site : Waze seulement sur un écran tactile (téléphone, où le lien ouvre l'appli Waze).
// Sur ordinateur, Waze ne sert à rien et son site peut être bloqué.
function wazeUseful(): boolean {
  if (Platform.OS !== 'web') return true;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

const navs = (): { key: Nav; label: string; icon: keyof typeof Ionicons.glyphMap }[] => [
  { key: 'google', label: 'Google Maps', icon: 'logo-google' },
  ...(wazeUseful() ? [{ key: 'waze' as Nav, label: 'Waze', icon: 'car' as const }] : []),
  // Plans d'Apple : seulement sur iPhone (et Mac via le site).
  ...(Platform.OS === 'android' ? [] : [{ key: 'apple' as Nav, label: i18n.t('directionsApple') ?? 'Plans', icon: 'map' as const }]),
];

export function Directions({ wide }: { wide?: boolean }) {
  const { theme } = useSunMode();
  return (
    <View style={[styles.card, { backgroundColor: theme.card }, wide && { padding: 22 }]}>
      <View style={styles.head}>
        <View style={styles.pin}>
          <Ionicons name="navigate" size={20} color={palette.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]}>{i18n.t('directionsTitle') ?? 'Venir à la plage'}</Text>
          <Text style={[styles.addr, { color: theme.textSecondary }]} numberOfLines={1}>{BEACH_ADDRESS}</Text>
        </View>
      </View>
      <View style={styles.row}>
        {navs().map((n) => (
          <TouchableOpacity
            key={n.key}
            accessibilityRole="link"
            accessibilityLabel={`${i18n.t('directionsTitle') ?? 'Venir à la plage'} : ${n.label}`}
            style={[styles.btn, { borderColor: theme.cardBorder }, n.key === 'google' && { flex: 1.7 }]}
            onPress={() => open(n.key)}
            activeOpacity={0.7}
          >
            <Ionicons name={n.icon} size={16} color={palette.coral} />
            <Text style={[styles.btnText, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{n.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12, borderRadius: 24, padding: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pin: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.coral, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '800' },
  addr: { fontSize: 13, marginTop: 2 },
  row: { flexDirection: 'row', gap: 8, marginTop: 14 },
  btn: { flex: 1, height: 44, borderRadius: 22, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 6 },
  btnText: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
});
