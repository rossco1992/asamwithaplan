import { useEffect } from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAppSession } from '@/hooks/useAppSession';
import { isDemoMode } from '@/lib/demo/isDemo';

export default function HomeLayout() {
  const { isSignedIn, getToken } = useAppSession();

  // Wire the Clerk bearer token into the shared API client for every request.
  // Demo mode has no tokens and never talks to the real API.
  useEffect(() => {
    if (isDemoMode) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { setAuthTokenGetter } = require('@workspace/api-client-react') as {
      setAuthTokenGetter: (getter: () => Promise<string | null>) => void;
    };
    setAuthTokenGetter(() => getToken());
  }, [getToken]);

  if (!isSignedIn) return <Redirect href="/(auth)/sign-in" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
