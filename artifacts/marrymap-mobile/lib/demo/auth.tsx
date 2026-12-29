/**
 * Fake session for the browser preview. Screens talk to this context instead
 * of Clerk whenever EXPO_PUBLIC_DEMO_MODE=1.
 */

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  currentUser,
  getDemoIdentity,
  resetDemoState,
  setDemoIdentity,
  type DemoIdentity,
} from '@/lib/demo/store';

export interface DemoUser {
  firstName: string;
  fullName: string;
  primaryEmailAddress: { emailAddress: string } | null;
}

interface DemoAuthValue {
  isSignedIn: boolean;
  user: DemoUser;
  identity: DemoIdentity;
  version: number;
  signOut: () => Promise<void>;
  enterDemo: () => void;
  switchIdentity: (identity: DemoIdentity) => void;
  /** Pull React session from the in-memory store after a join or leave. */
  syncFromStore: () => void;
  bump: () => void;
}

const DemoAuthContext = createContext<DemoAuthValue | null>(null);

function userFromStore(): DemoUser {
  const u = currentUser();
  return {
    firstName: u.firstName,
    fullName: u.firstName,
    primaryEmailAddress: {
      emailAddress: `${u.firstName.toLowerCase()}@demo.asamwithaplan.local`,
    },
  };
}

export function DemoAuthProvider({ children }: { children: React.ReactNode }) {
  // Auto-enter so the preview opens on onboarding, not a sign-in wall.
  const [isSignedIn, setSignedIn] = useState(true);
  const [identity, setIdentity] = useState<DemoIdentity>('sam');
  const [nonce, setNonce] = useState(0);

  const bump = useCallback(() => setNonce((n) => n + 1), []);

  const signOut = useCallback(async () => {
    resetDemoState();
    setIdentity('sam');
    setSignedIn(false);
    bump();
  }, [bump]);

  const enterDemo = useCallback(() => {
    resetDemoState();
    setDemoIdentity('sam');
    setIdentity('sam');
    setSignedIn(true);
    bump();
  }, [bump]);

  const switchIdentity = useCallback(
    (next: DemoIdentity) => {
      setDemoIdentity(next);
      setIdentity(next);
      bump();
    },
    [bump],
  );

  const syncFromStore = useCallback(() => {
    setIdentity(getDemoIdentity());
    bump();
  }, [bump]);

  const value = useMemo<DemoAuthValue>(
    () => ({
      isSignedIn,
      user: userFromStore(),
      identity,
      version: nonce,
      signOut,
      enterDemo,
      switchIdentity,
      syncFromStore,
      bump,
    }),
    // nonce forces user refresh after store identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSignedIn, identity, signOut, enterDemo, switchIdentity, syncFromStore, bump, nonce],
  );

  return <DemoAuthContext.Provider value={value}>{children}</DemoAuthContext.Provider>;
}

export function useDemoAuth(): DemoAuthValue {
  const ctx = useContext(DemoAuthContext);
  if (!ctx) throw new Error('useDemoAuth requires DemoAuthProvider');
  return ctx;
}
