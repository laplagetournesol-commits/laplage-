import React from 'react';
import { View, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardOpen } from '@/shared/ui/Keyboard';
import { Text } from '@/shared/ui/Text';
import { useSunMode } from '@/shared/theme';
import { palette } from '@/shared/theme/colors';
import { useWide } from '@/shared/web/responsive';

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  index: ['home-outline', 'home'],
  beach: ['umbrella-outline', 'umbrella'],
  restaurant: ['restaurant-outline', 'restaurant'],
  shop: ['bag-handle-outline', 'bag-handle'],
  profile: ['person-outline', 'person'],
};

export function FloatingTabBar({ state, descriptors, navigation }: any) {
  const { theme } = useSunMode();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const wide = useWide();
  // Site sur grand écran : remplacée par la barre de navigation du haut.
  if (keyboardOpen || wide) return null;
  const current = state.routes[state.index]?.name;
  return (
    <View style={{ backgroundColor: current === 'beach' ? palette.sand : theme.background, paddingHorizontal: 16, paddingTop: 6, paddingBottom: Math.max(insets.bottom - 8, 10) }}>
      <View style={[styles.pill, { backgroundColor: theme.tabBar }]}>
        {state.routes.filter((r: any) => ICONS[r.name]).map((route: any) => {
          const on = route.name === current;
          const label = descriptors[route.key].options.title ?? route.name;
          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: on }}
              style={[styles.item, on && styles.on]}
              onPress={() => {
                const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!on && !e.defaultPrevented) navigation.navigate(route.name, route.params);
              }}
            >
              <Ionicons name={ICONS[route.name][on ? 1 : 0]} size={22} color={on ? palette.white : theme.text} />
              {on && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.label}>{label}</Text>}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row', height: 64, borderRadius: 32, padding: 6, width: '100%', maxWidth: 480, alignSelf: 'center',
    ...Platform.select({
      web: { boxShadow: '0 6px 24px rgba(51,21,14,0.16)' } as any,
      default: { shadowColor: '#33150E', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
    }),
  },
  item: { flex: 1, height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  on: { flexGrow: 2.3, flexBasis: 'auto', paddingHorizontal: 12, backgroundColor: palette.coral },
  label: { color: palette.white, fontSize: 13.5, fontWeight: '700', flexShrink: 1 },
});
