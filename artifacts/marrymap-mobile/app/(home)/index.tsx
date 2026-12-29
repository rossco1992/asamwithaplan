import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { fonts } from '@/constants/colors';
import { useApi } from '@/hooks/useApi';
import { useAppSession } from '@/hooks/useAppSession';
import { OnboardingForm } from '@/components/OnboardingForm';
import { JoinPlanForm } from '@/components/JoinPlanForm';
import { GeneratingState } from '@/components/GeneratingState';
import { JourneyScreen } from '@/components/journey/JourneyScreen';
import { DemoBanner } from '@/components/DemoBanner';
import { cancelMilestoneReminders } from '@/hooks/useReminders';
import { initialsFor } from '@/lib/journey';
import { isDemoMode } from '@/lib/demo/isDemo';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

// Earlier builds kept the wedding ID on the device. The server now says which
// plan you're in, so a partner who joins on their own phone lands in it too.
const LEGACY_WEDDING_ID_KEY = 'sam_wedding_id';

export interface TimelineTask { title: string; priority: 'urgent' | 'this-week' | 'upcoming'; }
export interface TimelineWeek { weekLabel: string; phase: string; tasks: TimelineTask[]; }
export interface TimelineData { id: number; weddingId: number; generatedAt: string; tasks: TimelineWeek[]; }
export interface WeddingData { id: number; weddingDate: string | null; city: string; guestCount: number; style: string; }

type ScreenState =
  | { kind: 'loading' }
  | { kind: 'form' }
  | { kind: 'join' }
  | { kind: 'generating'; weddingId: number }
  | { kind: 'ready'; timeline: TimelineData; wedding: WeddingData };

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signOut, user, demo } = useAppSession();
  const router = useRouter();
  const { apiFetch } = useApi();
  const [state, setState] = useState<ScreenState>({ kind: 'loading' });

  // Provision the DB user, then load the plan they started or joined.
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      await apiFetch('/users/me', {
        method: 'POST',
        body: JSON.stringify(user?.firstName ? { firstName: user.firstName } : {}),
      });
      AsyncStorage.removeItem(LEGACY_WEDDING_ID_KEY).catch(() => {});

      const result = await apiFetch<{
        status: string;
        weddingId?: number;
        timeline?: TimelineData;
        wedding?: WeddingData;
      }>('/timelines/current');
      if (cancelled) return;
      if (!result.ok) {
        setState({ kind: 'form' });
        return;
      }
      if (result.data.status === 'ready' && result.data.timeline && result.data.wedding) {
        setState({ kind: 'ready', timeline: result.data.timeline, wedding: result.data.wedding });
      } else if (result.data.weddingId) {
        setState({ kind: 'generating', weddingId: result.data.weddingId });
      } else {
        setState({ kind: 'form' });
      }
    };

    init();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll when generating
  useEffect(() => {
    if (state.kind !== 'generating') return;
    const { weddingId } = state;
    const interval = setInterval(async () => {
      const result = await apiFetch<{ status: string; timeline?: TimelineData; wedding?: WeddingData }>(
        `/timelines/${weddingId}`
      );
      if (!result.ok) return;
      if (result.data.status === 'ready' && result.data.timeline && result.data.wedding) {
        setState({ kind: 'ready', timeline: result.data.timeline, wedding: result.data.wedding });
      }
    }, 3000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const handleFormSubmit = useCallback((weddingId: number) => {
    setState({ kind: 'generating', weddingId });
  }, []);

  const handleWeddingDateChange = useCallback((weddingDate: string | null) => {
    setState((current) =>
      current.kind === 'ready' ? { ...current, wedding: { ...current.wedding, weddingDate } } : current,
    );
  }, []);

  const handleSignOut = useCallback(async () => {
    Haptics.selectionAsync();
    await AsyncStorage.removeItem(LEGACY_WEDDING_ID_KEY);
    // The next person to sign in on this phone shouldn't get this couple's reminders.
    if (!isDemoMode) await cancelMilestoneReminders({ forget: true });
    await signOut();
    router.replace('/(auth)/sign-in');
  }, [signOut, router]);

  // After demo identity switches (Sam ↔ Alex), reload the plan for that person.
  useEffect(() => {
    if (!isDemoMode || !demo) return;
    let cancelled = false;
    (async () => {
      const result = await apiFetch<{
        status: string;
        weddingId?: number;
        timeline?: TimelineData;
        wedding?: WeddingData;
      }>('/timelines/current');
      if (cancelled) return;
      if (!result.ok) {
        setState({ kind: 'form' });
        return;
      }
      if (result.data.status === 'ready' && result.data.timeline && result.data.wedding) {
        setState({ kind: 'ready', timeline: result.data.timeline, wedding: result.data.wedding });
      } else if (result.data.weddingId) {
        setState({ kind: 'generating', weddingId: result.data.weddingId });
      } else {
        setState({ kind: 'form' });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo?.identity]);

  const s = useMemo(() => makeStyles(colors, insets), [colors, insets]);

  const displayName = user?.firstName ?? user?.primaryEmailAddress?.emailAddress?.split('@')[0];

  return (
    <View style={s.wrapper}>
      <DemoBanner />
      {/* Sticky nav bar */}
      <View style={s.navbar}>
        <Text style={s.navBrand}>A Sam with a plan.</Text>
        <View style={s.navRight}>
          {displayName ? (
            <Text style={s.navUser} numberOfLines={1}>{displayName}</Text>
          ) : null}
          <Pressable onPress={handleSignOut} style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.6 }]}>
            <Ionicons name="log-out-outline" size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>
      </View>

      {/* Content */}
      {state.kind === 'loading' && <GeneratingState />}
      {state.kind === 'form' && (
        <OnboardingForm onSubmit={handleFormSubmit} onJoin={() => setState({ kind: 'join' })} />
      )}
      {state.kind === 'join' && (
        <JoinPlanForm onJoined={handleFormSubmit} onBack={() => setState({ kind: 'form' })} />
      )}
      {state.kind === 'generating' && <GeneratingState />}
      {state.kind === 'ready' && (
        <JourneyScreen
          wedding={state.wedding}
          timeline={state.timeline}
          initials={initialsFor(user?.fullName ?? displayName)}
          onWeddingDateChange={handleWeddingDateChange}
          onLeft={() => {
            if (!isDemoMode) cancelMilestoneReminders();
            setState({ kind: 'form' });
          }}
        />
      )}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  // The live web PWA leaves room for the browser chrome; the demo phone frame
  // already provides that edge, so keep the bar tight.
  const topPad =
    Platform.OS === 'web' ? (isDemoMode ? Math.max(insets.top, 12) : 67) : insets.top;
  return StyleSheet.create({
    wrapper: { flex: 1, backgroundColor: colors.background },
    navbar: {
      paddingTop: topPad + 8,
      paddingBottom: 12,
      paddingHorizontal: 20,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.background,
    },
    navBrand: {
      fontFamily: fonts.serifItalic,
      fontSize: 16,
      color: colors.accent,
      letterSpacing: 0.2,
    },
    navRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    navUser: {
      fontFamily: fonts.sans,
      fontSize: 13,
      color: colors.mutedForeground,
      maxWidth: 120,
    },
    iconBtn: { padding: 4 },
  });
}
