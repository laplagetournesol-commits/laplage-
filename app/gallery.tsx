import React, { useState, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, FlatList, Dimensions, Modal, StatusBar, Platform, useWindowDimensions } from 'react-native';
import { Text } from '@/shared/ui/Text';
import { Image } from 'react-native';
// import { Video, ResizeMode } from 'expo-av'; // Nécessite rebuild natif
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSunMode } from '@/shared/theme';
import { i18n } from '@/shared/i18n';
import { useGalleryPhotos, GalleryItem } from '@/features/gallery/galleryData';
import { Center, useContentWidth, useWide } from '@/shared/web/responsive';

const GALLERY_LABEL_KEYS: Record<string, string> = {
  'Vue aérienne': 'galleryAerialView',
  'Nos transats': 'galleryOurSunbeds',
  'La plage vue du ciel': 'galleryBeachFromSky',
  'Les Tournesols': 'galleryLesTournesols',
  'Cocktail fraise': 'galleryStrawberryCocktail',
  'Serviette Les Tournesols': 'galleryTowel',
  'Art de la table': 'galleryTableSetting',
  'Terrasse vue mer': 'galleryTerraceSeaView',
  'Terrasse': 'galleryTerrace',
  'Terrasse extérieure': 'galleryOutdoorTerrace',
  'Salle intérieure': 'galleryIndoorRoom',
  'Restaurant': 'galleryRestaurant',
  'Vue sur la plage': 'galleryBeachView',
  'Table privée': 'galleryPrivateTable',
};
const translateLabel = (label: string) => GALLERY_LABEL_KEYS[label] ? i18n.t(GALLERY_LABEL_KEYS[label]) : label;

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const COLUMN_GAP = 3;
const NUM_COLUMNS = 3;
const TILE_SIZE = Math.floor((SCREEN_WIDTH - COLUMN_GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS) - 1;

type Category = 'all' | 'plage' | 'restaurant' | 'details';

const getCategoryLabels = (): { key: Category; label: string }[] => [
  { key: 'all', label: i18n.t('all') },
  { key: 'plage', label: i18n.t('beach') },
  { key: 'restaurant', label: i18n.t('restaurant') },
  { key: 'details', label: i18n.t('details') },
];

export default function GalleryScreen() {
  const { theme } = useSunMode();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { photos: galleryItems, loading } = useGalleryPhotos();
  const [activeCategory, setActiveCategory] = useState<Category>('all');
  const [fullscreenIndex, setFullscreenIndex] = useState<number | null>(null);
  // Site : tailles calées sur la fenêtre réelle (et 4 colonnes dans le contenu centré sur grand écran).
  const win = useWindowDimensions();
  const wide = useWide();
  const cw = useContentWidth();
  const cols = wide ? 4 : NUM_COLUMNS;
  const gap = wide ? 12 : COLUMN_GAP;
  const tile = wide ? Math.floor((cw - gap * (cols - 1)) / cols) - 1 : TILE_SIZE;
  const fsW = Platform.OS === 'web' ? win.width : SCREEN_WIDTH;
  const fsH = Platform.OS === 'web' ? win.height : SCREEN_HEIGHT;
  // Site : flèches précédent / suivant dans la visionneuse (pas de glisser à la souris).
  const fsRef = useRef<FlatList<GalleryItem>>(null);
  const fsPos = useRef(0);
  const goFs = (dir: 1 | -1) => {
    const next = Math.max(0, Math.min(filtered.length - 1, fsPos.current + dir));
    fsPos.current = next;
    fsRef.current?.scrollToOffset({ offset: next * fsW, animated: true });
  };

  const filtered = activeCategory === 'all'
    ? galleryItems
    : galleryItems.filter((p) => p.category === activeCategory);

  const renderTile = ({ item, index }: { item: GalleryItem; index: number }) => (
    <TouchableOpacity activeOpacity={0.85} onPress={() => setFullscreenIndex(index)}>
      <View>
        <Image
          source={{ uri: item.image_url }}
          style={[styles.tile, {
            marginRight: (index + 1) % cols === 0 ? 0 : gap,
            marginBottom: gap,
          }, wide && { width: tile, height: tile, borderRadius: 16 }]}
          resizeMode="cover"
          transition={200}
        />
        {item.type === 'video' && (
          <View style={[styles.videoBadge, {
            marginRight: (index + 1) % cols === 0 ? 0 : gap,
          }, wide && { width: tile, height: tile }]}>
            <Ionicons name="play-circle" size={28} color="rgba(255,255,255,0.9)" />
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderFullscreenItem = ({ item }: { item: GalleryItem }) => (
    <View style={[styles.fullscreenSlide, { width: fsW, height: fsH }]}>
      {/* TODO: ajouter Video quand expo-av sera rebuild */}
      <Image
        source={{ uri: item.image_url }}
        style={[styles.fullscreenImage, { width: fsW, height: fsH * 0.75 }]}
        resizeMode="contain"
        transition={200}
      />
      <View style={styles.fullscreenLabel}>
        <Text style={styles.fullscreenLabelText}>{translateLabel(item.label)}</Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {/* Header */}
      <Center>
      <View style={[styles.header, { paddingTop: insets.top + 4 }, wide && { paddingHorizontal: 0, paddingTop: 24 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Les Tournesols</Text>
        <View style={{ width: 28 }} />
      </View>

      {/* Category filter */}
      <View style={[styles.filters, wide && { paddingHorizontal: 0 }]}>
        {getCategoryLabels().map((cat) => (
          <TouchableOpacity
            key={cat.key}
            onPress={() => setActiveCategory(cat.key)}
            style={[
              styles.filterChip,
              {
                backgroundColor: activeCategory === cat.key ? theme.accent : theme.card,
                borderColor: activeCategory === cat.key ? theme.accent : theme.cardBorder,
              },
            ]}
          >
            <Text style={[
              styles.filterText,
              { color: activeCategory === cat.key ? '#fff' : theme.textSecondary },
            ]}>
              {cat.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      </Center>

      {/* Grid */}
      <FlatList
        key={cols}
        data={filtered}
        renderItem={renderTile}
        keyExtractor={(item) => item.id}
        numColumns={cols}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.grid, wide && { width: cw, alignSelf: 'center', paddingBottom: 48 }]}
      />

      {/* Fullscreen modal */}
      <Modal visible={fullscreenIndex !== null} transparent animationType="fade" onRequestClose={() => setFullscreenIndex(null)}>
        <StatusBar hidden />
        <View style={styles.fullscreenContainer}>
          <FlatList
            ref={fsRef}
            onScroll={(e) => { fsPos.current = Math.round(e.nativeEvent.contentOffset.x / fsW); }}
            scrollEventThrottle={32}
            onLayout={() => { fsPos.current = fullscreenIndex ?? 0; }}
            data={filtered}
            renderItem={renderFullscreenItem}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={fullscreenIndex ?? 0}
            getItemLayout={(_, index) => ({
              length: fsW,
              offset: fsW * index,
              index,
            })}
          />
          {Platform.OS === 'web' && filtered.length > 1 && (
            <>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="◀" style={[styles.navBtn, { left: 16 }]} onPress={() => goFs(-1)}>
                <Ionicons name="chevron-back" size={30} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="▶" style={[styles.navBtn, { right: 16 }]} onPress={() => goFs(1)}>
                <Ionicons name="chevron-forward" size={30} color="#fff" />
              </TouchableOpacity>
            </>
          )}
          <TouchableOpacity
            style={[styles.closeBtn, { top: insets.top + 10 }]}
            onPress={() => setFullscreenIndex(null)}
          >
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  grid: {
    paddingHorizontal: 0,
  },
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
  },
  videoBadge: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: TILE_SIZE,
    height: TILE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  fullscreenContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  fullscreenSlide: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.75,
  },
  fullscreenVideo: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.75,
  },
  fullscreenLabel: {
    position: 'absolute',
    bottom: 80,
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  fullscreenLabelText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  navBtn: {
    position: 'absolute', top: '50%', marginTop: -26, width: 52, height: 52, borderRadius: 26,
    backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
