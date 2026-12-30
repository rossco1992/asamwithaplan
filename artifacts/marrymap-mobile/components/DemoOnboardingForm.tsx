/**
 * Demo-only onboarding: pick an event type, then answer that type's questions.
 * Production keeps OnboardingForm unchanged.
 */

import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { fonts } from '@/constants/colors';
import { useApi } from '@/hooks/useApi';
import * as Haptics from 'expo-haptics';
import { CalendarPicker } from '@/components/journey/CalendarPicker';
import { formatLongDate, localToday } from '@/lib/journey';
import {
  DEMO_EVENT_TYPE_LIST,
  DEMO_EVENT_TYPES,
  type DemoEventTypeId,
} from '@/lib/demo/eventTypes';

interface Props {
  onSubmit: (weddingId: number) => void;
  onJoin: () => void;
}

type DateMode = 'date' | 'undecided';

export function DemoOnboardingForm({ onSubmit, onJoin }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { apiFetch } = useApi();

  const [eventType, setEventType] = useState<DemoEventTypeId | null>(null);
  const [dateMode, setDateMode] = useState<DateMode>('date');
  const [eventDate, setEventDate] = useState<string | null>(null);
  const [city, setCity] = useState('');
  const [guestCount, setGuestCount] = useState('');
  const [style, setStyle] = useState<string | null>(null);
  const [honoree, setHonoree] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cfg = eventType ? DEMO_EVENT_TYPES[eventType] : null;
  const styleOptions = cfg?.onboarding.styleOptions ?? [];

  const hasDate = dateMode === 'undecided' || !!eventDate;
  const honoreeOk = !cfg?.onboarding.showHonoree || honoree.trim().length > 0;
  const canSubmit =
    !!cfg && hasDate && !!city && !!guestCount && !!style && honoreeOk && !loading;

  const pickType = (id: DemoEventTypeId) => {
    Haptics.selectionAsync();
    setEventType(id);
    setStyle(DEMO_EVENT_TYPES[id].onboarding.styleOptions[0]?.value ?? null);
    setError(null);
  };

  const handleSubmit = async () => {
    if (!canSubmit || !cfg || !style) return;
    Haptics.selectionAsync();
    setError(null);
    setLoading(true);
    try {
      const result = await apiFetch<{ weddingId: number; status: string }>('/timelines/generate', {
        method: 'POST',
        body: JSON.stringify({
          weddingDate: dateMode === 'date' ? eventDate : null,
          city,
          guestCount: parseInt(guestCount, 10),
          style,
          eventType: cfg.id,
          honoree: cfg.onboarding.showHonoree ? honoree.trim() : null,
        }),
      });
      if (!result.ok) {
        const current = await apiFetch<{ status: string; weddingId?: number }>('/timelines/current');
        if (current.ok && current.data.weddingId) {
          onSubmit(current.data.weddingId);
          return;
        }
        setError(result.error);
        return;
      }
      onSubmit(result.data.weddingId);
    } finally {
      setLoading(false);
    }
  };

  const s = useMemo(() => makeStyles(colors, insets), [colors, insets]);

  if (!eventType || !cfg) {
    return (
      <ScrollView style={s.container} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.eyebrow}>Demo preview</Text>
        <Text style={s.heading}>What are you{'\n'}planning?</Text>
        <Text style={s.subheading}>
          Pick an event type. Sam asks different questions and builds a matching journey map.
        </Text>

        {DEMO_EVENT_TYPE_LIST.map((id) => {
          const option = DEMO_EVENT_TYPES[id];
          return (
            <Pressable
              key={id}
              onPress={() => pickType(id)}
              accessibilityRole="button"
              accessibilityLabel={`Plan a ${option.label}`}
              testID={`event-type-${id}`}
              style={({ pressed }) => [s.typeCard, pressed && s.buttonPressed]}
            >
              <View style={[s.typeIcon, { backgroundColor: colors.secondary }]}>
                <Ionicons name={option.icon} size={22} color={colors.accent} />
              </View>
              <View style={s.typeBody}>
                <Text style={s.typeLabel}>{option.label}</Text>
                <Text style={s.typeBlurb}>{option.blurb}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </Pressable>
          );
        })}

        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            onJoin();
          }}
          accessibilityRole="button"
          style={({ pressed }) => [s.joinLink, pressed && s.buttonPressed]}
          testID="join-partner"
        >
          <Text style={s.joinLinkText}>Someone already started? Join their plan</Text>
        </Pressable>
      </ScrollView>
    );
  }

  const copy = cfg.copy;

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          setEventType(null);
        }}
        accessibilityRole="button"
        hitSlop={10}
        style={s.backRow}
        testID="change-event-type"
      >
        <Ionicons name="chevron-back" size={18} color={colors.accent} />
        <Text style={[s.backText, { color: colors.accent }]}>Change event</Text>
      </Pressable>

      <Text style={s.eyebrow}>Let's get started</Text>
      <Text style={s.heading}>{cfg.onboarding.heading}</Text>
      <Text style={s.subheading}>{cfg.onboarding.subheading}</Text>

      {cfg.onboarding.showHonoree ? (
        <>
          <Text style={s.label}>{cfg.onboarding.honoreeLabel}</Text>
          <TextInput
            style={s.input}
            value={honoree}
            onChangeText={setHonoree}
            placeholder={cfg.onboarding.honoreePlaceholder}
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="words"
            testID="honoree-input"
          />
        </>
      ) : null}

      <Text style={s.label}>{copy.dateLabel}</Text>
      <View style={s.segmented} accessibilityRole="tablist">
        {(['date', 'undecided'] as DateMode[]).map((option) => {
          const selected = option === dateMode;
          return (
            <Pressable
              key={option}
              onPress={() => {
                Haptics.selectionAsync();
                setDateMode(option);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[s.segment, selected && s.segmentSelected]}
              testID={`date-mode-${option}`}
            >
              <Text style={[s.segmentText, selected && s.segmentTextSelected]}>
                {option === 'date' ? 'We have a date' : 'Not decided yet'}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {dateMode === 'date' ? (
        <View style={s.dateBlock}>
          <Text style={s.dateChosen}>{eventDate ? formatLongDate(eventDate) : 'Tap your day'}</Text>
          <CalendarPicker
            value={eventDate}
            initialMonth={localToday()}
            weddingDate={null}
            onChange={setEventDate}
          />
        </View>
      ) : (
        <Text style={s.dateHelp}>
          No problem. Sam plans by stage for now, and you can set the date any time.
        </Text>
      )}

      <Text style={s.label}>City or region</Text>
      <TextInput
        style={s.input}
        value={city}
        onChangeText={setCity}
        placeholder="e.g. Austin, TX"
        placeholderTextColor={colors.mutedForeground}
        autoCapitalize="words"
        testID="city-input"
      />

      <Text style={s.label}>{copy.sizeLabel}</Text>
      <TextInput
        style={s.input}
        value={guestCount}
        onChangeText={setGuestCount}
        placeholder={copy.sizePlaceholder}
        placeholderTextColor={colors.mutedForeground}
        keyboardType="number-pad"
        testID="guests-input"
      />

      <Text style={s.label}>{copy.styleLabel}</Text>
      <View style={s.styleRow}>
        {styleOptions.map((opt) => {
          const active = style === opt.value;
          return (
            <Pressable
              key={opt.value}
              style={({ pressed }) => [s.styleBtn, active && s.styleBtnActive, pressed && s.buttonPressed]}
              onPress={() => {
                Haptics.selectionAsync();
                setStyle(opt.value);
              }}
              testID={`style-${opt.value}`}
            >
              <Text style={[s.styleBtnLabel, active && s.styleBtnLabelActive]}>{opt.label}</Text>
              <Text style={[s.styleBtnDesc, active && s.styleBtnDescActive]}>{opt.desc}</Text>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <View style={s.errorBox}>
          <Text style={s.errorText}>{error}</Text>
        </View>
      ) : null}

      <Pressable
        style={({ pressed }) => [s.submitBtn, !canSubmit && s.btnDisabled, pressed && s.buttonPressed]}
        onPress={handleSubmit}
        disabled={!canSubmit}
        testID="submit-btn"
      >
        {loading ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <Text style={s.submitBtnText}>Build my plan →</Text>
        )}
      </Pressable>

      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          onJoin();
        }}
        accessibilityRole="button"
        style={({ pressed }) => [s.joinLink, pressed && s.buttonPressed]}
        testID="join-partner"
      >
        <Text style={s.joinLinkText}>
          Did your {copy.collaborator} already start? Join their plan
        </Text>
      </Pressable>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: {
      paddingTop: 28,
      paddingBottom: bottomPad + 40,
      paddingHorizontal: 20,
    },
    backRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginBottom: 16 },
    backText: { fontFamily: fonts.sansMedium, fontSize: 14 },
    eyebrow: {
      fontFamily: fonts.sansSemiBold,
      fontSize: 11,
      letterSpacing: 2,
      textTransform: 'uppercase',
      color: colors.accent,
      marginBottom: 10,
    },
    heading: {
      fontFamily: fonts.serifBold,
      fontSize: 34,
      color: colors.primary,
      marginBottom: 10,
      letterSpacing: -0.5,
      lineHeight: 42,
    },
    subheading: {
      fontFamily: fonts.sans,
      fontSize: 15,
      color: colors.mutedForeground,
      marginBottom: 28,
      lineHeight: 22,
    },
    typeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 14,
      marginBottom: 12,
      backgroundColor: colors.card,
    },
    typeIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    typeBody: { flex: 1, gap: 2 },
    typeLabel: { fontFamily: fonts.sansSemiBold, fontSize: 16, color: colors.primary },
    typeBlurb: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.mutedForeground },
    label: {
      fontFamily: fonts.sansSemiBold,
      fontSize: 13,
      color: colors.primary,
      marginBottom: 6,
    },
    input: {
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 16,
      paddingVertical: 13,
      fontSize: 15,
      fontFamily: fonts.sans,
      color: colors.foreground,
      backgroundColor: colors.card,
      marginBottom: 20,
    },
    segmented: {
      flexDirection: 'row',
      backgroundColor: colors.secondary,
      borderRadius: 10,
      padding: 3,
      marginBottom: 14,
    },
    segment: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
    segmentSelected: { backgroundColor: colors.card },
    segmentText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.mutedForeground },
    segmentTextSelected: { color: colors.primary },
    dateBlock: { marginBottom: 20, gap: 10 },
    dateChosen: { fontFamily: fonts.serifBold, fontSize: 18, color: colors.primary },
    dateHelp: {
      fontFamily: fonts.sans,
      fontSize: 14,
      lineHeight: 20,
      color: colors.mutedForeground,
      marginBottom: 20,
    },
    joinLink: { alignItems: 'center', paddingVertical: 18 },
    joinLinkText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.accent },
    styleRow: { flexDirection: 'row', gap: 8, marginBottom: 24 },
    styleBtn: {
      flex: 1,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 12,
      backgroundColor: colors.card,
    },
    styleBtnActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    styleBtnLabel: {
      fontFamily: fonts.sansMedium,
      fontSize: 13,
      color: colors.primary,
      marginBottom: 2,
    },
    styleBtnLabelActive: { color: colors.primaryForeground },
    styleBtnDesc: {
      fontFamily: fonts.sans,
      fontSize: 11,
      color: colors.mutedForeground,
    },
    styleBtnDescActive: { color: `${colors.primaryForeground}99` },
    errorBox: {
      backgroundColor: '#fef2f2',
      borderWidth: 1,
      borderColor: '#fecaca',
      borderRadius: 8,
      padding: 12,
      marginBottom: 16,
    },
    errorText: { fontFamily: fonts.sans, fontSize: 13, color: '#dc2626' },
    submitBtn: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 16,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 52,
    },
    submitBtnText: {
      fontFamily: fonts.sansSemiBold,
      fontSize: 15,
      color: colors.primaryForeground,
    },
    btnDisabled: { opacity: 0.45 },
    buttonPressed: { opacity: 0.8 },
  });
}
