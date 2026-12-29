/**
 * Session surface shared by the real Clerk app and the opt-in demo preview.
 * Screens must use this (not Clerk hooks directly) so demo mode never mounts
 * Clerk and production never mounts the demo auth provider.
 */

import React, { createContext, useContext, useMemo } from 'react';
import { useAuth, useClerk, useUser } from '@clerk/expo';
import { isDemoMode } from '@/lib/demo/isDemo';
import { DemoAuthProvider, useDemoAuth } from '@/lib/demo/auth';

export interface AppUser {
  firstName: string | null | undefined;
  fullName: string | null | undefined;
  primaryEmailAddress: { emailAddress: string } | null | undefined;
}

export interface AppSession {
  isSignedIn: boolean;
  user: AppUser | null | undefined;
  signOut: () => Promise<void>;
  getToken: () => Promise<string | null>;
  /** Demo-only helpers; undefined in the real app. */
  demo?: {
    enterDemo: () => void;
    switchIdentity: (identity: 'sam' | 'alex') => void;
    syncFromStore: () => void;
    identity: 'sam' | 'alex';
    bump: () => void;
    /** Increments when demo store state needs a UI refresh. */
    version: number;
  };
}

const SessionContext = createContext<AppSession | null>(null);

function ClerkSessionBridge({ children }: { children: React.ReactNode }) {
  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();

  const value = useMemo<AppSession>(
    () => ({
      isSignedIn: !!isSignedIn,
      user: user
        ? {
            firstName: user.firstName,
            fullName: user.fullName,
            primaryEmailAddress: user.primaryEmailAddress,
          }
        : null,
      signOut: async () => {
        await signOut();
      },
      getToken: () => getToken(),
    }),
    [isSignedIn, user, signOut, getToken],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

function DemoSessionBridge({ children }: { children: React.ReactNode }) {
  const demo = useDemoAuth();
  const value = useMemo<AppSession>(
    () => ({
      isSignedIn: demo.isSignedIn,
      user: demo.user,
      signOut: demo.signOut,
      getToken: async () => null,
      demo: {
        enterDemo: demo.enterDemo,
        switchIdentity: demo.switchIdentity,
        syncFromStore: demo.syncFromStore,
        identity: demo.identity,
        bump: demo.bump,
        version: demo.version,
      },
    }),
    [demo],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/** Wraps children with the right session source for this build. */
export function AppSessionProvider({ children }: { children: React.ReactNode }) {
  if (isDemoMode) {
    return (
      <DemoAuthProvider>
        <DemoSessionBridge>{children}</DemoSessionBridge>
      </DemoAuthProvider>
    );
  }
  return <ClerkSessionBridge>{children}</ClerkSessionBridge>;
}

export function useAppSession(): AppSession {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useAppSession requires AppSessionProvider');
  return ctx;
}
