import { ScrollView } from '@/shared/ui/Keyboard';
import React, { useState, useEffect, useMemo, memo } from 'react';
import { View, TouchableOpacity, StyleSheet, useWindowDimensions, Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/shared/ui/Text';
import { Parasol } from '@/shared/ui/Parasol';
import { palette } from '@/shared/theme/colors';
import { supabase } from '@/shared/lib/supabase';
import type { Sunbed, BeachZone } from '@/shared/types';
import { i18n } from '@/shared/i18n';
import { useWide } from '@/shared/web/responsive';

interface SunbedWithZone extends Sunbed {
  zone: BeachZone;
  isReserved: boolean;
}

interface BeachMapProps {
  sunbeds: SunbedWithZone[];
  selectedId: string | null;
  selectedIds?: Set<string>;
  secondarySelectedId?: string | null;
  onSelect: (sunbed: SunbedWithZone) => void;
  onReservedPress?: (sunbed: SunbedWithZone) => void;
}

const ZONE_COLORS: Record<string, [string, string]> = {
  front_row: [palette.coral, palette.coralLight],
  premium: [palette.coralLight, palette.cream],
  standard: [palette.white, palette.pink],
};

const BED_COLORS: [string, string] = [palette.pinkDark, palette.wine];
const PAD = 12;
const ROW_H = 62;
// Site sur grand écran : les deux côtés de l'allée affichés ensemble, en grand.
const WIDE_MAP_MAX = 1060;
const WIDE_ROW_H = 74;
const WIDE_AISLE = 44;

const Place = memo(function Place({ label, size, colors, state, bed }: {
  label: string; size: number; colors: [string, string]; state: 'free' | 'taken' | 'picked'; bed: boolean;
}) {
  const [c1, c2] = state === 'picked' ? [palette.lagoon, palette.lagoonLight] : colors;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {state === 'taken' ? (
          <View style={[styles.taken, { width: size * 0.78, height: size * 0.78, borderRadius: size }]}>
            <Ionicons name="close" size={size * 0.45} color={palette.sandDark} />
          </View>
        ) : (
          <>
            <Parasol size={size} c1={c1} c2={c2} n={10} hub={state !== 'picked'} />
            {state === 'picked' && (
              <View style={styles.check}><Ionicons name="checkmark" size={14} color={palette.lagoon} /></View>
            )}
          </>
        )}
      </View>
      <Text allowFontScaling={false} numberOfLines={1} style={[styles.label, state === 'taken' && styles.labelTaken]}>
        {bed ? `BED ${label}` : label}
      </Text>
    </View>
  );
});

function Sea({ width, flip }: { width: number; flip: boolean }) {
  const s = width / 6;
  const wave = (y: number) => `M0 ${y}` + Array.from({ length: 6 }, (_, i) => `q${s / 2} ${i % 2 ? -14 : 14} ${s} 0`).join('');
  return (
    <Svg width={width} height={72} style={flip ? { transform: [{ scaleY: -1 }] } : undefined}>
      <Path d={`${wave(14)}V72H0Z`} fill={palette.foam} />
      <Path d={`${wave(26)}V72H0Z`} fill={palette.lagoonSoft} />
      <Path d={`${wave(46)}V72H0Z`} fill={palette.lagoon} />
    </Svg>
  );
}

/** Plan de plage dessiné à partir des positions en base (sunbeds.svg_x / svg_y). */
export function BeachMap({ sunbeds, selectedId, selectedIds, secondarySelectedId, onSelect, onReservedPress }: BeachMapProps) {
  const { width: winW } = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(winW, 560));
  const [side, setSide] = useState<0 | 1>(0);
  // Les deux côtés ensemble dès que l'écran le permet : site sur tablette / ordinateur, et iPad
  // (avant le 02/12, l'iPad prenait le plan téléphone étiré : petits parasols très espacés).
  const wide = useWide() || winW >= 700;
  const [mapW, setMapW] = useState(Math.min(winW, WIDE_MAP_MAX));

  // Sens du plan, configurable en base (restaurant_settings / beach_map_rotation) : 180 = mer en haut.
  const [rotation, setRotation] = useState(180);
  const [mapLabel, setMapLabel] = useState<any>(null);
  useEffect(() => {
    supabase.from('restaurant_settings').select('key, value').in('key', ['beach_map_rotation', 'beach_map_label']).then(({ data }) => {
      for (const s of data ?? []) {
        if (s.key === 'beach_map_rotation' && !Number.isNaN(Number(s.value))) setRotation(((Number(s.value) % 360) + 360) % 360);
        if (s.key === 'beach_map_label') setMapLabel(s.value);
      }
    });
  }, []);
  const flipped = rotation === 180 || rotation === 270;
  const labelText = mapLabel?.show ? mapLabel[`text_${i18n.locale}`] || mapLabel.text_fr || '' : '';

  // Regroupe en rangées, puis coupe de part et d'autre de l'allée (le plus grand vide commun).
  const { sides, cols } = useMemo(() => {
    const place = sunbeds.map((s) => ({
      s,
      x: flipped ? 100 - Number(s.svg_x) - Number(s.svg_width) : Number(s.svg_x),
      y: flipped ? 100 - Number(s.svg_y) - Number(s.svg_height) : Number(s.svg_y),
    }));
    const xs = place.map((p) => p.x).sort((a, b) => a - b);
    let cut = 50, gap = 0;
    for (let i = 1; i < xs.length; i++) {
      const d = xs[i] - xs[i - 1];
      if (d > gap) { gap = d; cut = (xs[i] + xs[i - 1]) / 2; }
    }
    // Rangées : on enchaîne les places dont la hauteur est proche.
    const rows: (typeof place)[] = [];
    for (const p of [...place].sort((a, b) => a.y - b.y)) {
      const last = rows[rows.length - 1];
      if (last && Math.abs(last[0].y - p.y) < 4) last.push(p); else rows.push([p]);
    }
    for (const r of rows) {
      r.sort((a, b) => a.x - b.x);
    }
    const sd = [0, 1].map((k) => rows.map((r) => r.filter((p) => (p.x < cut ? 0 : 1) === k)));
    const cols = Math.max(1, ...sd.flat().map((r) => r.length));
    return { sides: sd, cols };
  }, [sunbeds, flipped]);

  const picked = (s: SunbedWithZone) => s.id === selectedId || (selectedIds?.has(s.id) ?? false) || s.id === secondarySelectedId;
  const cell = (width - PAD * 2) / cols;
  const size = Math.min(cell * 1.02, 50);
  const rows = sides[side];
  const labels = [i18n.t('beachLeft'), i18n.t('beachRight')];

  // Grand écran : moitié gauche calée contre l'allée à droite, moitié droite contre l'allée à gauche.
  const halfW = (mapW - WIDE_AISLE) / 2;
  const wCell = (halfW - PAD) / cols;
  const wSize = Math.min(wCell * 1.02, 58);
  const renderPlace = (s: SunbedWithZone, top: number, left: number, w: number, h: number, sz: number) => {
    const isPicked = picked(s);
    const state = isPicked ? 'picked' : s.isReserved ? 'taken' : 'free';
    return (
      <TouchableOpacity
        key={s.id}
        accessibilityRole="button"
        accessibilityLabel={`${s.label} ${i18n.t(state === 'taken' ? 'reserved' : state === 'picked' ? 'selected' : 'available')}`}
        activeOpacity={s.isReserved && !onReservedPress ? 1 : 0.6}
        onPress={() => {
          if (s.isReserved && onReservedPress) { onReservedPress(s); return; }
          if (!s.isReserved && s.id !== secondarySelectedId) onSelect(s);
        }}
        style={{ position: 'absolute', top, height: h, width: w, left, alignItems: 'center', justifyContent: 'center' }}
      >
        <Place label={s.label} size={sz} colors={s.is_double ? BED_COLORS : ZONE_COLORS[s.zone?.zone_type] ?? ZONE_COLORS.standard} state={state} bed={s.is_double} />
      </TouchableOpacity>
    );
  };

  if (wide) {
    const nRows = Math.max(sides[0].length, sides[1].length);
    return (
      <View style={styles.container}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 140, alignItems: 'center' }} showsVerticalScrollIndicator={false}>
          <View style={{ width: '100%', maxWidth: WIDE_MAP_MAX }} onLayout={(e) => setMapW(e.nativeEvent.layout.width)}>
            <View style={styles.sideHeads}>
              {[0, 1].map((k) => {
                const n = sides[k].flat().filter((p) => picked(p.s)).length;
                return (
                  <View key={k} style={[styles.sideHead, { width: halfW }]}>
                    <Text style={styles.sideHeadText}>{labels[k]}{n ? ` (${n})` : ''}</Text>
                  </View>
                );
              })}
            </View>
            {flipped && <Sea width={mapW} flip />}
            <View style={{ height: nRows * WIDE_ROW_H, marginVertical: 12 }}>
              <View style={[styles.aisle, { left: mapW / 2 - 6, width: 12, borderRadius: 6 }]} />
              {sides[0].map((row, r) => row.map(({ s }, i) => renderPlace(s, r * WIDE_ROW_H, PAD + (cols - row.length + i) * wCell, wCell, WIDE_ROW_H, wSize)))}
              {sides[1].map((row, r) => row.map(({ s }, i) => renderPlace(s, r * WIDE_ROW_H, halfW + WIDE_AISLE + i * wCell, wCell, WIDE_ROW_H, wSize)))}
              {!!labelText && (
                <View pointerEvents="none" style={{ position: 'absolute', left: `${mapLabel.x ?? 50}%`, top: `${mapLabel.y ?? 90}%`, width: 240, marginLeft: -120, alignItems: 'center' }}>
                  <Text style={styles.caption}>{labelText}</Text>
                </View>
              )}
            </View>
            {!flipped && <Sea width={mapW} flip={false} />}
            <View style={styles.legend}>
              <View style={styles.legendItem}><Parasol size={22} c1={palette.coral} c2={palette.coralLight} /><Text style={styles.legendText}>{i18n.t('available')}</Text></View>
              <View style={styles.legendItem}><View style={[styles.taken, { width: 18, height: 18, borderRadius: 9 }]}><Ionicons name="close" size={11} color={palette.sandDark} /></View><Text style={styles.legendText}>{i18n.t('reserved')}</Text></View>
              <View style={styles.legendItem}><Parasol size={22} c1={palette.lagoon} c2={palette.lagoonLight} /><Text style={styles.legendText}>{i18n.t('selected')}</Text></View>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.toggle}>
        {[0, 1].map((k) => {
          const n = sides[k].flat().filter((p) => picked(p.s)).length;
          return (
            <TouchableOpacity
              key={k}
              accessibilityRole="button"
              accessibilityState={{ selected: side === k }}
              onPress={() => setSide(k as 0 | 1)}
              style={[styles.toggleBtn, side === k && styles.toggleOn]}
            >
              <Text style={styles.toggleText}>{labels[k]}{n ? ` (${n})` : ''}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 200 }} showsVerticalScrollIndicator={false} maximumZoomScale={4} minimumZoomScale={1} bouncesZoom pinchGestureEnabled>
        {flipped && <Sea width={width} flip />}
        <View style={{ height: rows.length * ROW_H, marginVertical: 8 }}>
          <View style={[styles.aisle, side === 0 ? { right: 0 } : { left: 0 }]} />
          {rows.map((row, r) => row.map(({ s }, i) => {
            const isPicked = picked(s);
            const state = isPicked ? 'picked' : s.isReserved ? 'taken' : 'free';
            return (
              <TouchableOpacity
                key={s.id}
                accessibilityRole="button"
                accessibilityLabel={`${s.label} ${i18n.t(state === 'taken' ? 'reserved' : state === 'picked' ? 'selected' : 'available')}`}
                activeOpacity={s.isReserved && !onReservedPress ? 1 : 0.6}
                onPress={() => {
                  if (s.isReserved && onReservedPress) { onReservedPress(s); return; }
                  if (!s.isReserved && s.id !== secondarySelectedId) onSelect(s);
                }}
                style={{
                  position: 'absolute', top: r * ROW_H, height: ROW_H, width: cell,
                  // Places régulières, calées contre l'allée centrale.
                  left: PAD + (side === 0 ? cols - row.length + i : i) * cell,
                  alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Place label={s.label} size={size} colors={s.is_double ? BED_COLORS : ZONE_COLORS[s.zone?.zone_type] ?? ZONE_COLORS.standard} state={state} bed={s.is_double} />
              </TouchableOpacity>
            );
          }))}
          {!!labelText && (
            <View pointerEvents="none" style={{ position: 'absolute', left: `${mapLabel.x ?? 50}%`, top: `${mapLabel.y ?? 90}%`, width: 200, marginLeft: -100, alignItems: 'center' }}>
              <Text style={styles.caption}>{labelText}</Text>
            </View>
          )}
        </View>
        {!flipped && <Sea width={width} flip={false} />}
        <View style={styles.legend}>
          <View style={styles.legendItem}><Parasol size={22} c1={palette.coral} c2={palette.coralLight} /><Text style={styles.legendText}>{i18n.t('available')}</Text></View>
          <View style={styles.legendItem}><View style={[styles.taken, { width: 18, height: 18, borderRadius: 9 }]}><Ionicons name="close" size={11} color={palette.sandDark} /></View><Text style={styles.legendText}>{i18n.t('reserved')}</Text></View>
          <View style={styles.legendItem}><Parasol size={22} c1={palette.lagoon} c2={palette.lagoonLight} /><Text style={styles.legendText}>{i18n.t('selected')}</Text></View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.sand },
  toggle: { flexDirection: 'row', height: 48, borderRadius: 24, backgroundColor: palette.sandMid, padding: 4, marginHorizontal: 20, marginVertical: 8 },
  toggleBtn: { flex: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: palette.white },
  toggleText: { fontSize: 15, fontWeight: '700', color: palette.ink },
  aisle: { position: 'absolute', top: -8, bottom: -8, width: 10, backgroundColor: palette.wood },
  taken: { backgroundColor: palette.sandMid, alignItems: 'center', justifyContent: 'center' },
  check: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: palette.white, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, letterSpacing: -0.3, fontWeight: '700', color: palette.ink, lineHeight: 13 },
  labelTaken: { color: palette.sandDark },
  caption: { fontSize: 14, fontWeight: '800', color: palette.ink, textAlign: 'center', backgroundColor: palette.cream, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4, overflow: 'hidden' },
  sideHeads: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  sideHead: { height: 40, borderRadius: 20, backgroundColor: palette.sandMid, alignItems: 'center', justifyContent: 'center' },
  sideHeadText: { fontSize: 15, fontWeight: '800', color: palette.ink },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 18, paddingVertical: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 13, fontWeight: '600', color: palette.ink },
});
