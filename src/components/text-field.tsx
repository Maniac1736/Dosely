import { useState, type Ref, type RefObject } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  ControlSizes,
  fontFor,
  FontSizes,
  MinTapTarget,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useFieldFocus } from '@/hooks/use-keyboard';
import { useControlFill } from '@/hooks/use-surface';
import { useLanguageScript } from '@/hooks/use-language-script';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type TextFieldProps = Omit<TextInputProps, 'style' | 'secureTextEntry'> & {
  label: string;
  /** Short help shown under the box, e.g. "At least 6 characters". */
  hint?: string;
  /** Hides the text, with a Show / Hide button. For passwords. */
  secret?: boolean;
  ref?: Ref<TextInputInstance>;
  /**
   * The field after this one: the keyboard's return key says "Next" and moves there,
   * keeping the keyboard open.
   */
  next?: RefObject<TextInputInstance | null>;
};

/**
 * A text box 56 tall with radius 16 on a soft fill: its label above, help text below, and
 * no outline until it has focus, then a ring in ink (marigold in dark mode). White on a
 * tile (a lighter surface in dark mode).
 *
 * The return key moves to `next` if there is one; otherwise it does what onSubmitEditing
 * says (e.g. Add, Log in) or just closes the keyboard. With focus, the page scrolls it
 * above the keyboard (see Screen).
 */
export function TextField({
  label,
  hint,
  secret = false,
  ref,
  next,
  ...inputProps
}: TextFieldProps) {
  const { t } = useTranslation();
  const script = useLanguageScript();
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  const scale = useFontScale();
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);
  const page = useFieldFocus();

  return (
    <View style={styles.field}>
      <ThemedText type="defaultBold">{label}</ThemedText>
      <View
        style={[
          styles.box,
          // The ring matches the fill until focus, so the box never changes size.
          { backgroundColor: fill, borderColor: focused ? theme.tint : fill },
        ]}>
        <TextInput
          {...inputProps}
          ref={ref}
          {...(next
            ? {
                returnKeyType: 'next' as const,
                submitBehavior: 'submit' as const,
                onSubmitEditing: () => next.current?.focus(),
              }
            : {})}
          accessibilityLabel={inputProps.accessibilityLabel ?? label}
          accessibilityHint={inputProps.accessibilityHint ?? hint}
          secureTextEntry={secret && !revealed}
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.tint}
          onFocus={(e) => {
            setFocused(true);
            page?.focused();
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            page?.blurred();
            inputProps.onBlur?.(e);
          }}
          style={[
            styles.input,
            inputProps.multiline && styles.multiline,
            {
              color: theme.text,
              fontSize: FontSizes.input.fontSize * scale,
              fontFamily: fontFor(600, script),
            },
          ]}
        />
        {secret ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? t('textField.hidePassword') : t('textField.showPassword')}
            onPress={() => setRevealed((r) => !r)}
            style={({ pressed }) => [styles.reveal, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="tint">
              {revealed ? t('textField.hide') : t('textField.show')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      {hint ? (
        <ThemedText type="small" themeColor="textSecondary">
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: ControlSizes.field,
    borderRadius: Radius.input,
    borderWidth: 2,
  },
  input: {
    flex: 1,
    // Lets the field shrink so a longer "Show" label (e.g. German "Zeigen") stays inside the box.
    minWidth: 0,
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
