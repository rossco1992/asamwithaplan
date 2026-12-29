import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useAppSession } from '@/hooks/useAppSession';
import { isDemoMode } from '@/lib/demo/isDemo';
import { DEMO_JOIN_CODE, demoSwitchPartnerView } from '@/lib/demo/store';
import { fonts } from '@/constants/colors';
import { useColors } from '@/hooks/useColors';

/** Demo-only strip: sample-data notice plus Sam ↔ Alex switch once a partner is in. */
export function DemoBanner() {
  const colors = useColors();
  const { demo } = useAppSession();
  if (!isDemoMode || !demo) return null;

  const switchView = () => {
    const result = demoSwitchPartnerView();
    if ('ok' in result) demo.switchIdentity(result.identity);
  };

  return (
    <View style={[styles.bar, { backgroundColor: '#f3eee6', borderBottomColor: colors.border }]}>
      <Text style={[styles.text, { color: colors.mutedForeground }]}>
        Browser preview · sample data · join code {DEMO_JOIN_CODE}
      </Text>
      <Pressable
        onPress={switchView}
        accessibilityRole="button"
        accessibilityLabel="Switch between Sam and Alex"
        style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}
      >
        <Text style={[styles.btnText, { color: colors.accent }]}>
          View as {demo.identity === 'sam' ? 'Alex' : 'Sam'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 11,
    flex: 1,
    lineHeight: 15,
  },
  btn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  btnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
  },
});
