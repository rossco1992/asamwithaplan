import React, { useEffect } from 'react';
import { Platform, View, StyleSheet } from 'react-native';
import { ClerkProvider, ClerkLoaded } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useFonts } from 'expo-font';
import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_500Medium,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_400Regular_Italic,
} from '@expo-google-fonts/playfair-display';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
} from '@expo-google-fonts/dm-sans';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { isDemoMode } from '@/lib/demo/isDemo';
import { AppSessionProvider } from '@/hooks/useAppSession';

SplashScreen.preventAutoHideAsync();

// Live builds only: point the shared API client at the backend host.
if (!isDemoMode) {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain) {
    // Lazy require keeps the demo export from needing the workspace client at runtime.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { setBaseUrl } = require('@workspace/api-client-react') as {
      setBaseUrl: (url: string) => void;
    };
    setBaseUrl(`https://${domain}`);
  }
}

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';
const proxyUrl = process.env.EXPO_PUBLIC_CLERK_PROXY_URL || undefined;

const queryClient = new QueryClient();

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(home)" />
    </Stack>
  );
}

function AppTree({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardProvider>
          <AppSessionProvider>{children}</AppSessionProvider>
        </KeyboardProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}

/** On wide web windows, keep the demo in a phone-sized column. */
function PhoneShell({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== 'web' || !isDemoMode) return <>{children}</>;
  return (
    <View style={shellStyles.page}>
      <View style={shellStyles.phone}>{children}</View>
    </View>
  );
}

const shellStyles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#e8e4dc',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    maxHeight: 900,
    backgroundColor: '#faf9f5',
    overflow: 'hidden',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#d9d2c6',
  },
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_400Regular,
    PlayfairDisplay_500Medium,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_400Regular_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  const body = (
    <SafeAreaProvider>
      <ErrorBoundary>
        <PhoneShell>
          {isDemoMode ? (
            <AppTree>
              <RootLayoutNav />
            </AppTree>
          ) : (
            <ClerkProvider
              publishableKey={publishableKey}
              tokenCache={tokenCache}
              proxyUrl={proxyUrl}
            >
              <ClerkLoaded>
                <AppTree>
                  <RootLayoutNav />
                </AppTree>
              </ClerkLoaded>
            </ClerkProvider>
          )}
        </PhoneShell>
      </ErrorBoundary>
    </SafeAreaProvider>
  );

  return body;
}
