import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ButtonHeight, FontFamilies, FontSizes, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type TextFieldProps = Omit<TextInputProps, 'style' | 'secureTextEntry'> & {
  label: string;
  /** Short help shown under the label, e.g. "At least 6 characters". */
  hint?: string;
  /** Hides the text, with a Show / Hide button. For passwords. */
  secret?: boolean;
  /** On the dark "needs action" card: light label and hint. */
  onInk?: boolean;
};

/** A labelled text box, as tall as a button. The outline turns ink (marigold in dark) on focus. */
export function TextField({ label, hint, secret = false, onInk = false, ...inputProps }: TextFieldProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <ThemedText type="defaultBold" themeColor={onInk ? 'onHero' : 'text'}>
        {label}
      </ThemedText>
      {hint ? (
        <ThemedText type="small" themeColor={onInk ? 'onHeroMuted' : 'textSecondary'}>
          {hint}
        </ThemedText>
      ) : null}
      <View
        style={[
          styles.box,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: focused ? theme.tint : theme.borderStrong,
          },
          focused && styles.focused,
        ]}>
        <TextInput
          {...inputProps}
          accessibilityLabel={inputProps.accessibilityLabel ?? label}
          accessibilityHint={inputProps.accessibilityHint ?? hint}
          secureTextEntry={secret && !revealed}
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.tint}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
          style={[
            styles.input,
            inputProps.multiline && styles.multiline,
            {
              color: theme.text,
              fontSize: FontSizes.input.fontSize * scale,
              fontFamily: FontFamilies.semiBold,
            },
          ]}
        />
        {secret ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            onPress={() => setRevealed((r) => !r)}
            style={({ pressed }) => [styles.reveal, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="tint">
              {revealed ? 'Hide' : 'Show'}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.one,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: ButtonHeight,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
    marginTop: Spacing.one,
  },
  focused: {
    borderWidth: 2,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.three,
  },
  multiline: {
    minHeight: 96,
    paddingVertical: Spacing.twoHalf,
    textAlignVertical: 'top',
  },
  reveal: {
    minWidth: MinTapTarget + 16,
    minHeight: MinTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  pressed: {
    opacity: 0.6,
  },
});
