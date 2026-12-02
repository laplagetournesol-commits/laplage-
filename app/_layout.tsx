import { KeyboardScreen } from '@/shared/ui/Keyboard';
import { useEffect, useState } from 'react';
import { View, Platform } from 'react-native';
import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold } from '@expo-google-fonts/figtree';
import { SunModeProvider, useSunMode } from '@/shared/theme';
import { AuthProvider } from '@/contexts/AuthContext';
import { LanguageProvider } from '@/shared/i18n';
import { usePushNotifications } from '@/shared/hooks/usePushNotifications';
import { useWide, WebColumn } from '@/shared/web/responsive';
import { WideHeader } from '@/shared/web/WideHeader';
import { WebTopNav } from '@/shared/web/WebTopNav';

// Stripe n'est pas disponible sur web — wrapper conditionnel
const StripeWrapper = Platform.OS === 'web'
  ? ({ children }: { children: React.ReactNode }) => <>{children}</>
  : (() => {
      const { StripeProvider } = require('@stripe/stripe-react-native');
      return ({ children }: { children: React.ReactNode }) => (
        <StripeProvider
          publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY!}
          merchantIdentifier="merchant.com.lestournesols.app"
        >
          {children}
        </StripeProvider>
      );
    })();

const STRIPE_KEY = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY!;

// Ces routes ont leur propre _layout, qui gère déjà le clavier.
const NESTED = ['(tabs)', '(auth)', '(admin)', 'profile'];

const ONBOARDING_KEY = 'tournesol_onboarding_done';

// Site sur ordinateur : écrans qui ont leur propre mise en page large (les
// autres sont mis dans une colonne centrée), et écrans sans barre du haut.
const WIDE_OWN_LAYOUT = ['event/[id]', 'gallery', 'menu', '(admin)', 'onboarding'];
const NO_TOP_NAV = ['(admin)', 'onboarding', 'pay'];

function RootLayoutContent() {
  const { theme } = useSunMode();
  const [ready, setReady] = useState(false);
  const wide = useWide();
  const segments = useSegments();

  usePushNotifications();

  useEffect(() => {
    if (Platform.OS === 'web') {
      setReady(true);
      return;
    }
    AsyncStorage.getItem(ONBOARDING_KEY).then((value) => {
      if (!value) {
        AsyncStorage.setItem(ONBOARDING_KEY, 'true').then(() => {
          setReady(true);
          router.replace('/onboarding');
        });
      } else {
        setReady(true);
      }
    }).catch(() => {
      setReady(true);
    });
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: theme.background }} />;

  return (
    <>
      <StatusBar style={theme.statusBar} />
      {wide && !NO_TOP_NAV.includes(segments[0] as string) && <WebTopNav />}
      <Stack
      screenLayout={({ route, children }) => (NESTED.includes(route.name) ? <>{children}</> : (
        WIDE_OWN_LAYOUT.includes(route.name)
          ? <KeyboardScreen>{children}</KeyboardScreen>
          : <KeyboardScreen><WebColumn>{children}</WebColumn></KeyboardScreen>
      ))}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.background },
          animation: 'slide_from_right',
          // Site sur ordinateur : en-tête centré (voir WideHeader).
          ...(wide ? { header: (p: any) => <WideHeader {...p} /> } : {}),
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="(auth)"
          options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="event/[id]"
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="mood"
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="live"
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="arrival"
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="(admin)"
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="profile"
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="onboarding"
          options={{ animation: 'fade' }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    ...Ionicons.font,
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
  });

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SunModeProvider>
          <LanguageProvider>
            <AuthProvider>
              <StripeWrapper>
                <RootLayoutContent />
              </StripeWrapper>
            </AuthProvider>
          </LanguageProvider>
        </SunModeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
