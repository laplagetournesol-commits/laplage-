import { ScrollView } from '@/shared/ui/Keyboard';
import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Image, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/shared/ui/Text';
import { Parasol } from '@/shared/ui/Parasol';
import { useSunMode } from '@/shared/theme';
import { palette } from '@/shared/theme/colors';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { AnimatedEntry } from '@/shared/ui/AnimatedEntry';
import { i18n } from '@/shared/i18n';
import { useLanguage } from '@/shared/i18n/LanguageContext';
import type { Language } from '@/shared/i18n/translations';
import { useWeather, windDescription } from '@/shared/hooks/useWeather';
import { supabase } from '@/shared/lib/supabase';
import { GalleryCarousel } from '@/features/gallery/components/GalleryCarousel';
import { Center, WideCol, WideRow, useWide } from '@/shared/web/responsive';
import { Directions } from '@/features/home/components/Directions';

const LANGS: Language[] = ['fr', 'es', 'en'];

// Vidéo drone en fond (natif) ; photo drone sur le web et pendant le chargement.
const droneVideoSource = require('../../assets/gallery/drone-video-1.mp4');
let NativeHeroVideo: React.ComponentType | null = null;
if (Platform.OS !== 'web') {
  const { useVideoPlayer, VideoView } = require('expo-video');
  NativeHeroVideo = function NativeHeroVideoInner() {
    const player = useVideoPlayer(droneVideoSource, (p: any) => {
      p.loop = true;
      p.muted = true;
      p.play();
    });
    // Android : la vidéo reprend quand on revient sur l'accueil (sinon image noire après un changement d'onglet).
    useFocusEffect(React.useCallback(() => {
      try { player.play(); } catch {}
    }, [player]));
    return (
      <VideoView player={player} style={styles.heroImg} contentFit="cover" nativeControls={false} allowsFullscreen={false} allowsPictureInPicture={false} surfaceType="textureView" />
    );
  };
}

function BigParasol({ label, c1, c2, size, onPress }: { label: string; c1: string; c2: string; size: number; onPress: () => void }) {
  return (
    <TouchableOpacity accessibilityRole="button" style={{ flex: 1, alignItems: 'center', gap: 4 }} onPress={onPress} activeOpacity={0.75}>
      <Parasol size={size} c1={c1} c2={c2} />
      <Text style={[styles.bigLabel, size < 100 && { fontSize: 15 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const { theme, period } = useSunMode();
  const { user, profile } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { weather } = useWeather();
  const { locale, setLanguage } = useLanguage();
  // Site sur grand écran : mise en page de site (la barre du haut porte logo, langues et profil).
  const wide = useWide();

  const [featuredEvent, setFeaturedEvent] = useState<any>(null);
  useEffect(() => {
    supabase.from('events').select('*').gte('date', new Date().toISOString().split('T')[0]).order('date').limit(1).single().then(({ data }) => { if (data) setFeaturedEvent(data); });
  }, []);

  // Commande depuis le transat activable/désactivable en base (order_enabled).
  const [orderEnabled, setOrderEnabled] = useState(true);
  useEffect(() => {
    supabase.from('restaurant_settings').select('value').eq('key', 'order_enabled').maybeSingle().then(({ data }) => {
      if (data && data.value === false) setOrderEnabled(false);
    });
  }, []);

  // Photo d'avatar = photo du profil "Connecte-toi" (celle que l'utilisateur a mise).
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!user?.id) { setAvatarUrl(null); return; }
    supabase.from('social_profiles').select('photo_url').eq('user_id', user.id).maybeSingle().then(({ data }) => setAvatarUrl(data?.photo_url ?? null));
  }, [user?.id]);

  // Salutation et libellé selon l'heure réelle (le thème, lui, reste en clair).
  const h = new Date().getHours();
  const clockPeriod: typeof period = h >= 6 && h < 12 ? 'morning' : h >= 12 && h < 19 ? 'day' : h >= 19 && h < 22 ? 'sunset' : 'night';
  const greeting = () => {
    const greetings = i18n.t('greeting', { returnObjects: true }) as any;
    return greetings?.[clockPeriod] ?? i18n.t(`greeting.${clockPeriod}`);
  };
  const sunLabel = i18n.t({ morning: 'sunMorning', day: 'sunDay', sunset: 'sunSunset', night: 'sunNight' }[clockPeriod]);

  const firstName = profile?.full_name?.split(' ')[0];
  const heroH = wide ? Math.max(420, Math.min(height * 0.62, 560)) : Math.max(300, Math.min(height * 0.5, 460));
  const big = wide ? 150 : Math.min((Math.min(width, 560) - 40) / 3 - 6, 116);

  const chips: { label: string; go: () => void }[] = [
    { label: i18n.t('menu') ?? 'Menu', go: () => router.push('/menu') },
    { label: i18n.t('socialTitle') ?? 'À la plage', go: () => router.push('/social') },
    { label: i18n.t('moodAI'), go: () => router.push('/mood') },
    ...(orderEnabled ? [{ label: i18n.t('orderFromSunbed') ?? 'Commander', go: () => router.push('/order') }] : []),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        {/* overflow hidden : sur iPad, la vidéo dépassait du cadre et se voyait plus bas. */}
        <View style={{ height: heroH, overflow: 'hidden' }}>
          <Image source={require('../../assets/refonte/drone.jpg')} style={styles.heroImg} resizeMode="cover" accessibilityIgnoresInvertColors />
          {NativeHeroVideo && <NativeHeroVideo />}
          {wide ? (
            <>
              <LinearGradient colors={['rgba(51,21,14,0)', 'rgba(51,21,14,0.35)', 'rgba(51,21,14,0.85)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
              <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: 72 }}>
                <Center>
                  <Text style={[styles.hello, { fontSize: 20 }]}>{greeting()}</Text>
                  <Text style={[styles.name, styles.nameWide]} numberOfLines={1}>{firstName ?? i18n.t('welcome')}</Text>
                  <View style={[styles.placeRow, { marginTop: 10 }]}>
                    <View style={styles.line}>
                      <Ionicons name="location" size={16} color={palette.white} />
                      <Text style={[styles.place, { fontSize: 16 }]}>Estepona, Costa del Sol</Text>
                    </View>
                    <Badge label={i18n.t('open')} variant="success" size="sm" />
                  </View>
                </Center>
              </View>
            </>
          ) : (
          <>
          <LinearGradient colors={['rgba(51,21,14,0.9)', 'rgba(51,21,14,0.55)', 'rgba(51,21,14,0)']} locations={[0, 0.4, 0.75]} style={StyleSheet.absoluteFill} />
          <View style={[styles.heroTop, { paddingTop: insets.top + 14 }]}>
            <View style={{ gap: 10, flex: 1, paddingRight: 10 }}>
              <Image source={require('../../assets/refonte/logo_white.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Les Tournesols" />
              <View>
                <Text style={styles.hello}>{greeting()}</Text>
                <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{firstName ?? i18n.t('welcome')}</Text>
              </View>
              <View style={styles.placeRow}>
                <View style={styles.line}>
                  <Ionicons name="location" size={14} color={palette.white} />
                  <Text style={styles.place}>Estepona, Costa del Sol</Text>
                </View>
                <Badge label={i18n.t('open')} variant="success" size="sm" />
              </View>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 10 }}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={i18n.t('myProfile')}
                style={styles.avatar}
                onPress={() => router.push(user ? '/(tabs)/profile' : '/(auth)/login')}
              >
                {avatarUrl ? <Image source={{ uri: avatarUrl }} style={{ width: '100%', height: '100%' }} /> : <Ionicons name="person" size={20} color={palette.coral} />}
              </TouchableOpacity>
              <View style={styles.langs}>
                {LANGS.map((l) => (
                  <TouchableOpacity key={l} accessibilityRole="button" accessibilityLabel={l.toUpperCase()} accessibilityState={{ selected: locale === l }} hitSlop={{ top: 8, bottom: 8 }} onPress={() => setLanguage(l)} style={[styles.lang, locale === l && styles.langOn]}>
                    <Text style={[styles.langText, locale === l && { color: palette.ink }]}>{l.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
          </>
          )}
        </View>

        <View style={[styles.sheet, { backgroundColor: theme.background }, wide && styles.sheetWide]}>
          <Center>
          <Text style={[styles.question, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {i18n.t('homeWhere')}
          </Text>
          <AnimatedEntry delay={100} direction="up">
            <View style={styles.parasols}>
              <BigParasol size={big} label={i18n.t('homeSunbed')} c1={palette.coral} c2={palette.coralLight} onPress={() => router.push('/(tabs)/beach')} />
              <BigParasol size={big} label={i18n.t('homeTable')} c1={palette.lagoon} c2={palette.lagoonLight} onPress={() => router.push('/(tabs)/restaurant')} />
              <BigParasol size={big} label={i18n.t('homeParty')} c1={palette.pinkDark} c2={palette.pink} onPress={() => router.push('/(tabs)/events')} />
            </View>
          </AnimatedEntry>

          <View style={[styles.chips, wide && { marginTop: 28 }]}>
            {chips.map((c) => (
              <TouchableOpacity key={c.label} accessibilityRole="button" style={[styles.chip, { backgroundColor: theme.card }, wide && styles.chipWide]} onPress={c.go} activeOpacity={0.7}>
                <Text style={[styles.chipText, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{c.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Directions wide={wide} />

          <WideRow style={{ alignItems: 'stretch' }}>
          <WideCol>
          <Text style={[styles.section, { color: theme.text }]}>{i18n.t('today')}</Text>
          <Card style={wide ? { flex: 1, justifyContent: 'center', padding: 28 } : undefined}>
            <View style={[styles.weatherRow, wide && styles.weatherWide]}>
              <View style={{ flexShrink: 1 }}>
                <Text style={[styles.temp, { color: theme.text }, wide && { fontSize: 56 }]}>{weather ? `${weather.temperature}°C` : '—'}</Text>
                <Text style={[styles.small, { color: theme.textSecondary }]}>{weather ? `${weather.icon} ${weather.description}` : i18n.t('weather')}</Text>
              </View>
              <View style={{ gap: 8, flexShrink: 1 }}>
                <View style={styles.line}>
                  <Ionicons name="flag" size={16} color={theme.accent} />
                  <Text style={[styles.small, { color: theme.textSecondary, flexShrink: 1 }]}>{weather ? `${windDescription(weather.windSpeed)}, ${weather.windSpeed} km/h` : '—'}</Text>
                </View>
                <View style={styles.line}>
                  <Ionicons name={clockPeriod === 'night' ? 'moon' : clockPeriod === 'sunset' ? 'partly-sunny' : 'sunny'} size={16} color={theme.accent} />
                  <Text style={[styles.small, { color: theme.textSecondary, flexShrink: 1 }]}>{sunLabel}</Text>
                </View>
              </View>
            </View>
          </Card>
          </WideCol>

          {featuredEvent && (
            <WideCol flex={2}>
              <View style={styles.sectionRow}>
                <Text style={[styles.section, { color: theme.text, flexShrink: 1 }]}>{i18n.t('nextEvent')}</Text>
                <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/(tabs)/events')} style={styles.seeAll}>
                  <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 15 }}>{i18n.t('seeAll')}</Text>
                </TouchableOpacity>
              </View>
              <View style={[styles.event, wide && styles.eventWide]}>
                <Image source={featuredEvent.flyer_url ? { uri: featuredEvent.flyer_url } : require('../../assets/refonte/cocktail.jpg')} style={[styles.eventImg, wide && styles.eventImgWide]} resizeMode="cover" />
                <View style={[styles.eventBody, wide && { flex: 1, justifyContent: 'center', padding: 28 }]}>
                  {featuredEvent.category && <Badge label={featuredEvent.category.replace('_', ' ')} variant="vip" size="sm" style={{ backgroundColor: palette.cream }} />}
                  <Text style={styles.eventTitle}>{featuredEvent.title}</Text>
                  <Text style={styles.eventDate}>
                    {new Date(featuredEvent.date + 'T00:00:00').toLocaleDateString(i18n.locale, { weekday: 'long', day: 'numeric', month: 'long' })}
                    {featuredEvent.start_time ? `, ${featuredEvent.start_time.slice(0, 5).replace(':', 'h')}` : ''}
                    {featuredEvent.end_time ? ` - ${featuredEvent.end_time.slice(0, 5).replace(':', 'h')}` : ''}
                  </Text>
                  <View style={[styles.weatherRow, { marginTop: 10 }]}>
                    <Text style={styles.eventPrice}>{featuredEvent.standard_price > 0 ? `${i18n.t('from')} ${featuredEvent.standard_price}€` : i18n.t('free')}</Text>
                    <Button title={i18n.t('reserve')} onPress={() => router.push('/(tabs)/events')} style={{ backgroundColor: palette.white }} textStyle={{ color: palette.ink }} />
                  </View>
                </View>
              </View>
            </WideCol>
          )}
          </WideRow>
          </Center>
        </View>

        <View style={{ marginTop: wide ? 40 : 24 }}>
          <Center>
            <GalleryCarousel />
          </Center>
        </View>

        {!user && (
          <Center max={640}>
          <View style={{ paddingHorizontal: 20, marginTop: wide ? 40 : 24 }}>
            <Card>
              <View style={{ alignItems: 'center', gap: 8, padding: 8 }}>
                <Text style={[styles.ctaTitle, { color: theme.text }]}>{i18n.t('joinUs')}</Text>
                <Text style={[styles.ctaText, { color: theme.textSecondary }]}>{i18n.t('joinUsDesc')}</Text>
                <Button title={i18n.t('signup')} onPress={() => router.push('/(auth)/signup')} size="lg" style={{ width: '100%', marginTop: 8 }} />
              </View>
            </Card>
          </View>
          </Center>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Site : l'image doit remplir toute la largeur (sinon elle garde sa taille d'origine).
  heroImg: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, ...(Platform.OS === 'web' ? { width: '100%', height: '100%' } : null) },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20 },
  logo: { width: 178, height: 46 },
  hello: { color: palette.white, fontSize: 15, fontWeight: '600' },
  name: { color: palette.white, fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  nameWide: { fontSize: 64, letterSpacing: -2, lineHeight: 72 },
  placeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  section: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3, marginTop: 26, marginBottom: 10 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  seeAll: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  weatherRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 14 },
  weatherWide: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 20 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  small: { fontSize: 14, fontWeight: '500' },
  temp: { fontSize: 32, fontWeight: '800' },
  place: { color: palette.white, fontSize: 14, fontWeight: '600' },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: palette.cream, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  langs: { flexDirection: 'row', backgroundColor: 'rgba(51,21,14,0.55)', borderRadius: 18, padding: 3 },
  lang: { minWidth: 36, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  langOn: { backgroundColor: palette.cream },
  langText: { color: palette.white, fontSize: 12, fontWeight: '700' },
  sheetWide: { paddingHorizontal: 0, paddingTop: 40 },
  chipWide: { flexBasis: 0, minWidth: 150 },
  eventWide: { flexDirection: 'row', minHeight: 260 },
  eventImgWide: { width: '46%', height: 'auto' as any, minHeight: 260 },
  sheet: { marginTop: -36, borderTopLeftRadius: 36, borderTopRightRadius: 36, paddingHorizontal: 20, paddingTop: 26 },
  question: { fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  parasols: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  bigLabel: { fontSize: 17, fontWeight: '800', color: palette.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  chip: { flexGrow: 1, flexBasis: '28%', minWidth: 104, height: 46, borderRadius: 23, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 14, fontWeight: '700' },
  event: { borderRadius: 32, overflow: 'hidden', backgroundColor: palette.coral },
  eventImg: { width: '100%', height: 200 },
  eventBody: { padding: 20, gap: 4 },
  eventDate: { color: palette.white, fontSize: 14, fontWeight: '700' },
  eventTitle: { color: palette.white, fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  eventPrice: { color: palette.white, fontSize: 15, fontWeight: '600' },
  ctaTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  ctaText: { fontSize: 14, textAlign: 'center' },
});
