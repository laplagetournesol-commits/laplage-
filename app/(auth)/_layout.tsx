import { KeyboardScreen } from '@/shared/ui/Keyboard';
import { Stack } from 'expo-router';
import { useSunMode } from '@/shared/theme';
import { WebColumn } from '@/shared/web/responsive';

export default function AuthLayout() {
  const { theme } = useSunMode();

  return (
    <WebColumn max={560}>
    <Stack
      screenLayout={({ children }) => <KeyboardScreen>{children}</KeyboardScreen>}
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
    </Stack>
    </WebColumn>
  );
}
