import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { fonts } from '@/constants/colors';
import { useAppSession } from '@/hooks/useAppSession';
import { DEMO_JOIN_CODE } from '@/lib/demo/store';

/** Sign-in wall for the browser preview — no Clerk, just enter the sample app. */
export function DemoSignIn() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { demo } = useAppSession();
  const s = useMemo(() => makeStyles(colors, insets), [colors, insets]);

  return (
    <View style={s.container}>
      <Text style={s.logo}>A Sam with a plan.</Text>
      <Text style={s.badge}>Browser preview</Text>
      <Text style={s.heading}>Try the app without an account</Text>
      <Text style={s.subheading}>
        Sample wedding data only — nothing is saved to a server. Native reminders and AI timeline
        generation are not included.
      </Text>

      <Pressable
        style={({ pressed }) => [s.primaryButton, pressed && s.buttonPressed]}
        onPress={() => {
          demo?.enterDemo();
          router.replace('/');
        }}
        testID="demo-enter-btn"
      >
        <Text style={s.primaryButtonText}>Enter preview as Sam</Text>
      </Pressable>

      <Text style={s.hint}>
        From onboarding you can join with code {DEMO_JOIN_CODE} to arrive as Alex on a sample plan.
      </Text>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  const topPad = Platform.OS === 'web' ? 48 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: topPad + 32,
      paddingBottom: bottomPad + 40,
      paddingHorizontal: 28,
    },
    logo: {
      fontFamily: fonts.serifItalic,
      fontSize: 15,
      color: colors.accent,
      letterSpacing: 0.3,
      marginBottom: 20,
    },
    badge: {
      alignSelf: 'flex-start',
      fontFamily: fonts.sansSemiBold,
      fontSize: 11,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      color: colors.accent,
      marginBottom: 16,
    },
    heading: {
      fontFamily: fonts.serifBold,
      fontSize: 30,
      color: colors.primary,
      marginBottom: 10,
      letterSpacing: -0.5,
    },
    subheading: {
      fontFamily: fonts.sans,
      fontSize: 15,
      color: colors.mutedForeground,
      marginBottom: 32,
      lineHeight: 22,
    },
    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 16,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 20,
      minHeight: 52,
    },
    primaryButtonText: {
      fontFamily: fonts.sansSemiBold,
      fontSize: 15,
      color: colors.primaryForeground,
    },
    buttonPressed: { opacity: 0.8 },
    hint: {
      fontFamily: fonts.sans,
      fontSize: 13,
      color: colors.mutedForeground,
      lineHeight: 19,
    },
  });
}
