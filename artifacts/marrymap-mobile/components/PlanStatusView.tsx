import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { fonts } from '@/constants/colors';
import type { PlanStatus, WeddingData } from '@/lib/planStatus';
import { formatLongDate } from '@/lib/journey';
import { eventCopyFor } from '@/lib/demo/eventCopy';
import * as Haptics from 'expo-haptics';

const STALL_HINT_MS = 45_000;

interface Props {
  wedding: WeddingData;
  plan: Exclude<PlanStatus, { kind: 'ready' }>;
  retrying: boolean;
  onRetry: () => void;
}

/** Sam's plan tab while AI is still working or has failed — map stays available. */
export function PlanStatusView({ wedding, plan, retrying, onRetry }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const copy = eventCopyFor(wedding.eventType);
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    if (plan.kind !== 'generating') {
      setStalled(false);
      return;
    }
    const t = setTimeout(() => setStalled(true), STALL_HINT_MS);
    return () => clearTimeout(t);
  }, [plan.kind]);

  const s = useMemo(() => makeStyles(colors, insets), [colors, insets]);
  const dateLabel = wedding.weddingDate ? formatLongDate(wedding.weddingDate) : 'Date to be decided';
  const canRetry = plan.kind === 'failed' && plan.retriesRemaining > 0 && !retrying;

  return (
    <View style={s.container}>
      <Text style={s.eyebrow}>Your plan</Text>
      <Text style={s.city}>{wedding.honoree ? `${wedding.honoree} · ${wedding.city}` : wedding.city}</Text>
      <Text style={s.date}>{dateLabel}</Text>
      <Text style={s.meta}>{copy.guestsMeta(wedding.guestCount, wedding.style)}</Text>

      {plan.kind === 'generating' ? (
        <View style={s.card}>
          <ActivityIndicator color={colors.accent} />
          <Text style={s.title}>Sam is still on it</Text>
          <Text style={s.body}>
            {stalled
              ? "This is taking longer than usual. Your journey map is ready — keep exploring, and Sam's week-by-week plan will land here when it's done."
              : "She's mapping tasks week by week. Your journey map is ready while you wait."}
          </Text>
        </View>
      ) : (
        <View style={s.card}>
          <Text style={s.title}>Sam couldn't finish the plan</Text>
          <Text style={s.body}>
            {plan.error
              ? `Something went wrong (${plan.error}). Your journey map is still here.`
              : "Something went wrong building the week-by-week plan. Your journey map is still here."}
          </Text>
          {canRetry ? (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                onRetry();
              }}
              style={({ pressed }) => [s.retry, { backgroundColor: colors.primary }, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
              accessibilityLabel="Retry Sam's plan"
            >
              <Text style={[s.retryText, { color: colors.primaryForeground }]}>
                {retrying ? 'Retrying…' : 'Try again'}
              </Text>
            </Pressable>
          ) : plan.retriesRemaining <= 0 ? (
            <Text style={s.exhausted}>Retries used up — reach out for help if you need Sam's plan.</Text>
          ) : (
            <ActivityIndicator color={colors.accent} style={{ marginTop: 16 }} />
          )}
        </View>
      )}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  return StyleSheet.create({
    container: {
      flex: 1,
      paddingHorizontal: 20,
      paddingTop: 28,
      paddingBottom: bottomPad + 24,
      backgroundColor: colors.background,
    },
    eyebrow: {
      fontFamily: fonts.sansSemiBold,
      fontSize: 11,
      letterSpacing: 2,
      textTransform: 'uppercase',
      color: colors.accent,
      marginBottom: 8,
    },
    city: {
      fontFamily: fonts.serifBold,
      fontSize: 28,
      color: colors.primary,
      letterSpacing: -0.4,
    },
    date: {
      fontFamily: fonts.sans,
      fontSize: 15,
      color: colors.mutedForeground,
      marginTop: 4,
    },
    meta: {
      fontFamily: fonts.sans,
      fontSize: 13,
      color: colors.mutedForeground,
      marginTop: 4,
      marginBottom: 28,
    },
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 20,
      gap: 10,
      alignItems: 'flex-start',
    },
    title: {
      fontFamily: fonts.serifBold,
      fontSize: 22,
      color: colors.primary,
      marginTop: 4,
    },
    body: {
      fontFamily: fonts.sans,
      fontSize: 15,
      lineHeight: 22,
      color: colors.mutedForeground,
    },
    retry: {
      marginTop: 8,
      paddingHorizontal: 20,
      height: 48,
      borderRadius: 14,
      justifyContent: 'center',
      alignSelf: 'stretch',
      alignItems: 'center',
    },
    retryText: {
      fontFamily: fonts.sansSemiBold,
      fontSize: 16,
    },
    exhausted: {
      fontFamily: fonts.sans,
      fontSize: 13,
      color: colors.mutedForeground,
      marginTop: 8,
    },
  });
}
