import { KeyboardScreen } from '@/shared/ui/Keyboard';
import { Stack, router } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSunMode } from '@/shared/theme';
import { WebColumn, useWide } from '@/shared/web/responsive';
import { WideHeader } from '@/shared/web/WideHeader';

export default function ProfileLayout() {
  const { theme } = useSunMode();
  const wide = useWide();

  return (
    <WebColumn>
    <Stack
      screenLayout={({ children }) => <KeyboardScreen>{children}</KeyboardScreen>}
      screenOptions={{
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: theme.background },
        headerLeft: () => (
          <TouchableOpacity
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ marginRight: 8 }}
          >
            <Ionicons name="arrow-back" size={24} color={theme.text} />
          </TouchableOpacity>
        ),
        // Site sur ordinateur : en-tête aligné sur la colonne du profil.
        ...(wide ? { header: (p: any) => <WideHeader {...p} max={820 - 64} /> } : {}),
      }}
    />
    </WebColumn>
  );
}
