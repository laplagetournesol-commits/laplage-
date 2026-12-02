import { ScrollView } from '@/shared/ui/Keyboard';
import React from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions, ActivityIndicator } from 'react-native';
import { Text } from '@/shared/ui/Text';
import { Image, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSunMode } from '@/shared/theme';
import { i18n } from '@/shared/i18n';
import { useGalleryCarousel } from '../galleryData';
import { useWide } from '@/shared/web/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH * 0.72;
const CARD_HEIGHT = 200;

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

export function GalleryCarousel() {
  const { theme } = useSunMode();
  const router = useRouter();
  const { photos, loading } = useGalleryCarousel();
  // Site sur grand écran : cartes plus grandes, de taille fixe (pas calée sur la fenêtre).
  const wide = useWide();
  const cardW = wide ? 380 : CARD_WIDTH;
  const cardH = wide ? 260 : CARD_HEIGHT;

  if (loading) {
    return (
      <View style={[styles.container, { alignItems: 'center', paddingVertical: 40 }]}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, wide && { paddingHorizontal: 0, marginBottom: 16 }]}>
        <Text style={[styles.title, { color: theme.text }, wide && { fontSize: 24 }]}>{i18n.t('discoverBeach')}</Text>
        <TouchableOpacity onPress={() => router.push('/gallery')}>
          <Text style={[styles.seeAll, { color: theme.accent }]}>{i18n.t('seeAll')}</Text>
        </TouchableOpacity>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, wide && { paddingLeft: 0, paddingRight: 0 }]}
        decelerationRate="fast"
        snapToInterval={cardW + 12}
      >
        {photos.map((photo) => (
          <TouchableOpacity
            key={photo.id}
            activeOpacity={0.9}
            onPress={() => router.push('/gallery')}
          >
            <View style={[styles.card, { backgroundColor: theme.card }, wide && { width: cardW, height: cardH, borderRadius: 24 }]}>
              <Image
                source={{ uri: photo.image_url }}
                style={styles.image}
                resizeMode="cover"
              />
              <View style={styles.labelContainer}>
                <Text style={styles.label}>{GALLERY_LABEL_KEYS[photo.label] ? i18n.t(GALLERY_LABEL_KEYS[photo.label]) : photo.label}</Text>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    paddingLeft: 20,
    paddingRight: 8,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 16,
    marginRight: 12,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  labelContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  label: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});
