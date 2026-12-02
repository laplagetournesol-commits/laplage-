import { KeyboardScreen } from '@/shared/ui/Keyboard';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, StyleSheet, View } from 'react-native';
import { FloatingTabBar } from '@/shared/ui/FloatingTabBar';
import { useSunMode } from '@/shared/theme';
import { i18n, useLanguage } from '@/shared/i18n';
import { Fragment } from 'react';
import { WebColumn } from '@/shared/web/responsive';

export default function TabsLayout() {
  const { theme } = useSunMode();
  // La langue change à chaud : chaque onglet est reconstruit pour être retraduit, sans perdre l'onglet ouvert.
  const { locale } = useLanguage();

  return (
    <Tabs
      // Site sur grand écran : boutique et profil en colonne centrée (les autres onglets ont leur mise en page large).
      screenLayout={({ route, children }) => <KeyboardScreen><Fragment key={locale}>{route.name === 'shop' || route.name === 'profile' ? <WebColumn bg={theme.background}>{children}</WebColumn> : children}</Fragment></KeyboardScreen>}
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.tabBar,
          borderTopColor: theme.cardBorder,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: Platform.OS === 'ios' ? 88 : 64,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 28 : 8,
        },
        tabBarActiveTintColor: theme.tabBarActive,
        tabBarInactiveTintColor: theme.tabBarInactive,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          letterSpacing: 0.3,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: i18n.t('tabHome'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="sunny" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="beach"
        options={{
          title: i18n.t('tabBeach'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="umbrella" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="restaurant"
        options={{
          title: i18n.t('tabRestaurant'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="restaurant" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="shop"
        options={{
          title: i18n.t('tabShop'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bag-handle-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: i18n.t('tabProfile'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
