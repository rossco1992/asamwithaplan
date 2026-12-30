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
import { DemoOnboardingForm } from '@/components/DemoOnboardingForm';
import { JoinPlanForm } from '@/components/JoinPlanForm';
import { GeneratingState } from '@/components/GeneratingState';
import { JourneyScreen } from '@/components/journey/JourneyScreen';
import { DemoBanner } from '@/components/DemoBanner';
import { cancelMilestoneReminders } from '@/hooks/useReminders';
import { initialsFor } from '@/lib/journey';
import { isDemoMode } from '@/lib/demo/isDemo';
import {
  planFromTimelineResponse,
  type PlanStatus,
  type TimelineApiPayload,
  type TimelineData,
  type WeddingData,
} from '@/lib/planStatus';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

// Re-export types other screens still import from here.
export type { TimelineData, TimelineTask, TimelineWeek, WeddingData } from '@/lib/planStatus';

// Earlier builds kept the wedding ID on the device. The server now says which
// plan you're in, so a partner who joins on their own phone lands in it too.
const LEGACY_WEDDING_ID_KEY = 'sam_wedding_id';

type ScreenState =
  | { kind: 'loading' }
  | { kind: 'form' }
  | { kind: 'join' }
  | { kind: 'active'; wedding: WeddingData; plan: PlanStatus };

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signOut, user, demo } = useAppSession();
  const router = useRouter();
  const { apiFetch } = useApi();
  const [state, setState] = useState<ScreenState>({ kind: 'loading' });
  const [retrying, setRetrying] = useState(false);

  const applyPayload = useCallback((data: TimelineApiPayload) => {
    const resolved = planFromTimelineResponse(data);
    if (resolved) {
      setState({ kind: 'active', wedding: resolved.wedding, plan: resolved.plan });
      return true;
    }
    setState({ kind: 'form' });
    return false;
  }, []);

  // Provision the DB user, then load the plan they started or joined.
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      await apiFetch('/users/me', {
        method: 'POST',
        body: JSON.stringify(user?.firstName ? { firstName: user.firstName } : {}),
      });
      AsyncStorage.removeItem(LEGACY_WEDDING_ID_KEY).catch(() => {});

      const result = await apiFetch<TimelineApiPayload>('/timelines/current');
      if (cancelled) return;
      if (!result.ok) {
        setState({ kind: 'form' });
        return;
      }
      applyPayload(result.data);
    };

    init();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll while Sam's plan is still generating; the map is already open.
  useEffect(() => {
    if (state.kind !== 'active' || state.plan.kind !== 'generating') return;
    const weddingId = state.wedding.id;
    const interval = setInterval(async () => {
      const result = await apiFetch<TimelineApiPayload>(`/timelines/${weddingId}`);
      if (!result.ok) return;
      const resolved = planFromTimelineResponse(result.data);
      if (!resolved) return;
      setState({ kind: 'active', wedding: resolved.wedding, plan: resolved.plan });
    }, 3000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.kind === 'active' ? state.wedding.id : null, state.kind === 'active' ? state.plan.kind : null]);

  const handleFormSubmit = useCallback(async (weddingId: number) => {
    // Leave the form immediately; open the map as soon as wedding details land.
    setState({ kind: 'loading' });
    const result = await apiFetch<TimelineApiPayload>(`/timelines/${weddingId}`);
    if (result.ok && applyPayload(result.data)) return;
    // Fallback if the GET is briefly empty: keep a generating stub until poll lands.
    setState({
      kind: 'active',
      wedding: { id: weddingId, weddingDate: null, city: '', guestCount: 0, style: 'standard' },
      plan: { kind: 'generating' },
    });
  }, [apiFetch, applyPayload]);

  const handleRetryPlan = useCallback(async () => {
    if (state.kind !== 'active' || state.plan.kind !== 'failed') return;
    setRetrying(true);
    try {
      const result = await apiFetch<{ weddingId: number; status: string }>(
        `/timelines/${state.wedding.id}/retry`,
        { method: 'POST' },
      );
      if (!result.ok) {
        // Stay on failed; refresh retriesRemaining if the server says so.
        const current = await apiFetch<TimelineApiPayload>(`/timelines/${state.wedding.id}`);
        if (current.ok) applyPayload(current.data);
        return;
      }
      setState({
        kind: 'active',
        wedding: state.wedding,
        plan: { kind: 'generating' },
      });
    } finally {
      setRetrying(false);
    }
  }, [state, apiFetch, applyPayload]);

  const handleWeddingDateChange = useCallback((weddingDate: string | null) => {
    setState((current) =>
      current.kind === 'active' ? { ...current, wedding: { ...current.wedding, weddingDate } } : current,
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

  // After demo identity switches or store mutations (e.g. simulate AI fail), reload.
  useEffect(() => {
    if (!isDemoMode || !demo) return;
    let cancelled = false;
    (async () => {
      const result = await apiFetch<TimelineApiPayload>('/timelines/current');
      if (cancelled) return;
      if (!result.ok) {
        setState({ kind: 'form' });
        return;
      }
      applyPayload(result.data);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo?.identity, demo?.version]);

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
      {state.kind === 'form' &&
        (isDemoMode ? (
          <DemoOnboardingForm onSubmit={handleFormSubmit} onJoin={() => setState({ kind: 'join' })} />
        ) : (
          <OnboardingForm onSubmit={handleFormSubmit} onJoin={() => setState({ kind: 'join' })} />
        ))}
      {state.kind === 'join' && (
        <JoinPlanForm
          onJoined={handleFormSubmit}
          onBack={() => setState({ kind: 'form' })}
          eventType={isDemoMode ? 'wedding' : undefined}
        />
      )}
      {state.kind === 'active' && (
        <JourneyScreen
          wedding={state.wedding}
          plan={state.plan}
          retrying={retrying}
          onRetryPlan={handleRetryPlan}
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
