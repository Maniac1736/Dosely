import { Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type StepperProps = {
  label: string;
  /** False when a heading above already says what it is; screen readers still get the label. */
  showLabel?: boolean;
  /** What is shown between − and +, e.g. "8:00 AM" or "8". */
  valueText: string;
  /** A line under it, e.g. "2 litres". */
  describe?: string;
  canDecrease?: boolean;
  canIncrease?: boolean;
  onStep: (by: -1 | 1) => void;
  /** Makes the value a button too, e.g. to pick a time from the phone's clock. */
  onValuePress?: () => void;
  /** What tapping the value does, for screen readers, e.g. "Opens a clock". */
  valueHint?: string;
};

/**
 * − value +, with big round buttons (the value can be a button too, see onValuePress). Screen readers get one adjustable control (swipe up
 * or down to change it).
 */
export function Stepper({
  label,
  showLabel = true,
  valueText,
  describe,
  canDecrease = true,
  canIncrease = true,
  onStep,
  onValuePress,
  valueHint,
}: StepperProps) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];

  return (
    <View style={styles.field}>
      {showLabel ? <ThemedText type="defaultBold">{label}</ThemedText> : null}
      <View
        style={styles.stepper}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: describe ? `${valueText}, ${describe}` : valueText }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment' && canIncrease) onStep(1);
          if (e.nativeEvent.actionName === 'decrement' && canDecrease) onStep(-1);
        }}>
        <StepButton label="−" disabled={!canDecrease} fill={fill} onPress={() => onStep(-1)} />
        {onValuePress ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${valueText}`}
            accessibilityHint={valueHint}
            onPress={onValuePress}
            style={({ pressed }) => [styles.valueButton, pressed && styles.dim]}>
            <ThemedText type="hero" style={[styles.value, styles.underlined]}>
              {valueText}
            </ThemedText>
          </Pressable>
        ) : (
          <ThemedText type="hero" style={styles.value}>
            {valueText}
          </ThemedText>
        )}
        <StepButton label="+" disabled={!canIncrease} fill={fill} onPress={() => onStep(1)} />
      </View>
      {describe ? <ThemedText themeColor="textSecondary">{describe}</ThemedText> : null}
    </View>
  );
}

/**
 * A round − or + button, 56 across. At the end of the range it is not faded: it keeps its
 * fill and the sign turns muted, like a disabled button.
 */
export function StepButton({
  label,
  disabled,
  fill,
  onPress,
}: {
  label: string;
  disabled: boolean;
  fill: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      importantForAccessibility="no"
      accessibilityElementsHidden
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: fill },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="title" themeColor={disabled ? 'textSecondary' : 'text'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  button: {
    width: MinTapTarget + 8,
    height: MinTapTarget + 8,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    minWidth: 110,
    textAlign: 'center',
  },
  valueButton: {
    minHeight: MinTapTarget,
    justifyContent: 'center',
  },
  underlined: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
  },
  dim: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.75,
  },
});
