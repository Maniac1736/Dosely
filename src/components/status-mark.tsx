import { StyleSheet, Text, View } from 'react-native';

import type { ThemeColor } from '@/constants/theme';
import type { MemberDoseStatus } from '@/data/dose-status';
import { useTheme } from '@/hooks/use-theme';

/** Colour, symbol and words for each member status. The symbol means colour is never the only cue. */
export const MEMBER_STATUS_UI: Record<
  MemberDoseStatus,
  { color: ThemeColor; symbol: string; label: string }
> = {
  missed: { color: 'danger', symbol: '!', label: 'Dose not taken' },
  done: { color: 'success', symbol: '✓', label: 'All due doses taken' },
  none: { color: 'textSecondary', symbol: '–', label: 'Nothing due yet' },
};

/** A small filled circle with ✓, ! or –, coloured by status. */
export function StatusMark({ status, size = 24 }: { status: MemberDoseStatus; size?: number }) {
  const theme = useTheme();
  const ui = MEMBER_STATUS_UI[status];

  return (
    <View
      accessibilityLabel={ui.label}
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme[ui.color] },
      ]}>
      <Text
        style={[
          styles.symbol,
          { color: theme.background, fontSize: size * 0.62, lineHeight: size * 0.8 },
        ]}>
        {ui.symbol}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbol: {
    fontWeight: 800,
    textAlign: 'center',
  },
});
