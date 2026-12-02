// Site sur ordinateur : barre de navigation du haut (remplace la barre
// d'onglets flottante du téléphone). Rendue seulement si useWide() est vrai.
import React, { useEffect, useState } from 'react';
import { View, Image, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { router, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/shared/ui/Text';
import { palette } from '@/shared/theme/colors';
import { useSunMode } from '@/shared/theme';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/shared/i18n/LanguageContext';
import type { Language } from '@/shared/i18n/translations';
import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';
import { CONTENT_MAX, WEB_NAV_H, WIDE_PAD } from './responsive';

const LANGS: Language[] = ['fr', 'es', 'en'];

const LINKS: { href: string; key: string; icon: keyof typeof Ionicons.glyphMap; match: (p: string) => boolean }[] = [
  { href: '/', key: 'tabHome', icon: 'home', match: (p) => p === '/' },
  { href: '/beach', key: 'tabBeach', icon: 'umbrella', match: (p) => p.startsWith('/beach') },
  { href: '/restaurant', key: 'tabRestaurant', icon: 'restaurant', match: (p) => p.startsWith('/restaurant') || p.startsWith('/menu') },
  { href: '/events', key: 'events', icon: 'sparkles', match: (p) => p.startsWith('/events') || p.startsWith('/event/') },
  { href: '/shop', key: 'tabShop', icon: 'bag-handle', match: (p) => p.startsWith('/shop') },
];

export function WebTopNav() {
  const { theme } = useSunMode();
  const pathname = usePathname() || '/';
  const { user, profile } = useAuth();
  const { locale, setLanguage } = useLanguage();
  const { width } = useWindowDimensions();
  // Paliers : sans icônes de liens sous 1160 px, plus serré sous 1020 px.
  const compact = width < 1160;
  const tight = width < 1020;

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!user?.id) { setAvatarUrl(null); return; }
    supabase.from('social_profiles').select('photo_url').eq('user_id', user.id).maybeSingle().then(({ data }) => setAvatarUrl(data?.photo_url ?? null));
  }, [user?.id]);

  const onProfile = pathname.startsWith('/profile');
  const firstName = profile?.full_name?.split(' ')[0];

  return (
    <View style={[styles.bar, { backgroundColor: theme.background }]} {...({ role: 'navigation' } as any)}>
      <View style={styles.inner}>
        <TouchableOpacity accessibilityRole="link" accessibilityLabel="Les Tournesols" onPress={() => router.navigate('/')} style={styles.logoBtn}>
          <Image source={require('../../../assets/refonte/logo_white.png')} style={[styles.logo, tight && { width: 120, height: 31 }, { tintColor: palette.coral }]} resizeMode="contain" />
        </TouchableOpacity>

        <View style={styles.links}>
          {LINKS.map((l) => {
            const on = l.match(pathname);
            return (
              <TouchableOpacity
                key={l.href}
                accessibilityRole="link"
                accessibilityState={{ selected: on }}
                onPress={() => router.navigate(l.href as any)}
                style={[styles.link, tight && { paddingHorizontal: 11 }, on && styles.linkOn]}
              >
                {!compact && <Ionicons name={(on ? l.icon : `${l.icon}-outline`) as any} size={17} color={on ? palette.white : theme.text} />}
                <Text style={[styles.linkText, { color: on ? palette.white : theme.text }]} numberOfLines={1}>{i18n.t(l.key)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.right}>
          <View style={styles.langs}>
            {LANGS.map((l) => (
              <TouchableOpacity key={l} accessibilityRole="button" accessibilityLabel={l.toUpperCase()} accessibilityState={{ selected: locale === l }} onPress={() => setLanguage(l)} style={[styles.lang, locale === l && styles.langOn]}>
                <Text style={[styles.langText, { color: locale === l ? palette.white : theme.text }]}>{l.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            accessibilityRole="link"
            accessibilityLabel={i18n.t('tabProfile')}
            onPress={() => router.navigate(user ? '/profile' : '/(auth)/login')}
            style={[styles.profile, tight && { paddingRight: 4 }, onProfile && { backgroundColor: palette.coral }]}
          >
            <View style={styles.avatar}>
              {avatarUrl ? <Image source={{ uri: avatarUrl }} style={{ width: '100%', height: '100%' }} /> : <Ionicons name="person" size={17} color={palette.coral} />}
            </View>
            {!tight && (
              <Text style={[styles.linkText, { color: onProfile ? palette.white : theme.text, flexShrink: 1 }]} numberOfLines={1}>
                {firstName ?? i18n.t(user ? 'tabProfile' : 'login')}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: WEB_NAV_H, justifyContent: 'center', zIndex: 50,
    boxShadow: '0 2px 18px rgba(51,21,14,0.08)',
  } as any,
  inner: {
    width: '100%', maxWidth: CONTENT_MAX + WIDE_PAD * 2, alignSelf: 'center', paddingHorizontal: WIDE_PAD,
    flexDirection: 'row', alignItems: 'center', gap: 16,
  },
  logoBtn: { paddingVertical: 6 },
  logo: { width: 150, height: 38 },
  links: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 42, paddingHorizontal: 14, borderRadius: 21 },
  linkOn: { backgroundColor: palette.coral },
  linkText: { fontSize: 15, fontWeight: '700' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  langs: { flexDirection: 'row', backgroundColor: palette.sand, borderRadius: 18, padding: 3 },
  lang: { minWidth: 36, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  langOn: { backgroundColor: palette.ink },
  langText: { fontSize: 12, fontWeight: '700' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 42, paddingLeft: 4, paddingRight: 14, borderRadius: 21, backgroundColor: palette.sand, maxWidth: 190 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: palette.cream, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
