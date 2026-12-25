import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { SettingsGroup, SettingsRow } from '@/components/settings-parts';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { clampTextScale, Colors, MinTapTarget, Radius, Spacing, TextScale } from '@/constants/theme';
import { usePreferences, type ThemeMode } from '@/data/preferences';
import { textScalePercent, THEME_MODES, themeLabel } from '@/data/settings-options';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';
import { currentLanguage, languageInfo } from '@/i18n';

/**
 * Personalise: the language (its own list), the theme as three small pictures of the app
 * in light and dark, and the text size with − and + (10% a tap) and a preview that grows
 * as you change it. Every choice applies straight away.
 */
export default function PersonaliseScreen() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  const theme = useTheme();
  const scale = preferences.textScale;
  const isNormal = scale === TextScale.normal;

  return (
    <Screen title={t('personalise.title')} back={{ label: t('settings.title'), fallbackHref: '/settings' }}>
      <SettingsGroup>
        <SettingsRow
          icon="language"
          hue={3}
          title={t('personalise.language')}
          detail={languageInfo(currentLanguage()).name}
          accessibilityHint={t('personalise.languageHint')}
          onPress={() => router.push('/settings/language')}
        />
      </SettingsGroup>

      <View style={styles.section}>
        <ThemedText type="section" accessibilityRole="header">
          {t('personalise.themeLabel')}
        </ThemedText>
        <View
          style={styles.themes}
          accessibilityRole="radiogroup"
          accessibilityLabel={t('personalise.themeLabel')}>
          {THEME_MODES.map((mode) => (
            <ThemeChoice
              key={mode}
              mode={mode}
              label={themeLabel(t, mode)}
              selected={preferences.themeMode === mode}
              onPress={() => preferences.setThemeMode(mode)}
            />
          ))}
        </View>
        {preferences.themeMode === 'system' ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('personalise.themeSystemDetail')}
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.section}>
        <ThemedText type="section" accessibilityRole="header">
          {t('personalise.textSizeLabel')}
        </ThemedText>
        <Card style={styles.sizeCard}>
          <Stepper
            label={t('personalise.textSizeLabel')}
            showLabel={false}
            valueText={textScalePercent(t, scale)}
            canDecrease={scale > TextScale.min}
            canIncrease={scale < TextScale.max}
            onStep={(by) => preferences.setTextScale(clampTextScale(scale + by * TextScale.step))}
          />
          {isNormal ? (
            <ThemedText themeColor="textSecondary" style={styles.sizeNote}>
              {t('personalise.textSizeNormal')}
            </ThemedText>
          ) : (
            <View style={styles.reset}>
              <Button
                label={t('personalise.textSizeReset')}
                variant="text"
                size="small"
                onPress={() => preferences.setTextScale(TextScale.normal)}
              />
            </View>
          )}
        </Card>
        {/* Grows with the choice, to show how text will look everywhere. */}
        <Card style={styles.preview}>
          <View style={styles.previewRow} accessibilityLiveRegion="polite">
            <Icon name="textSize" size={24} color={theme.textSecondary} />
            <View style={styles.flex}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('personalise.previewLabel')}
              </ThemedText>
              <ThemedText type="item">{t('personalise.previewLine')}</ThemedText>
            </View>
          </View>
        </Card>
      </View>
    </Screen>
  );
}

/**
 * A theme as a small picture of the app: a page, a card and a marigold button, in the
 * theme's own colours (System shows light and dark side by side). Chosen like an option
 * card: a 2 px marigold border on a soft marigold tint; the others sit on a soft fill.
 */
function ThemeChoice({
  mode,
  label,
  selected,
  onPress,
}: {
  mode: ThemeMode;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.themeChoice, pressed && styles.pressed]}>
      <View
        style={[
          styles.frame,
          {
            backgroundColor: selected ? theme.tintSoft : fill,
            borderColor: selected ? theme.primary : 'transparent',
          },
        ]}>
        <View style={styles.picture}>
          {mode === 'system' ? (
            <>
              <MiniApp scheme="light" />
              <MiniApp scheme="dark" />
            </>
          ) : (
            <MiniApp scheme={mode} />
          )}
        </View>
      </View>
      <View style={styles.themeLabel}>
        <View
          style={[
            styles.tick,
            { borderColor: selected ? theme.primary : theme.borderStrong },
            selected && { backgroundColor: theme.primary },
          ]}>
          {selected ? <Icon name="check" size={14} color={theme.onPrimary} /> : null}
        </View>
        <ThemedText type={selected ? 'defaultBold' : 'default'} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </ThemedText>
      </View>
    </Pressable>
  );
}

/** The tiny app drawn inside a theme choice. */
function MiniApp({ scheme }: { scheme: 'light' | 'dark' }) {
  const c = Colors[scheme];
  return (
    <View style={[styles.mini, { backgroundColor: c.background }]}>
      <View style={[styles.miniSun, { backgroundColor: scheme === 'light' ? c.sun : c.moon }]} />
      <View style={[styles.miniLine, styles.miniTitle, { backgroundColor: c.text }]} />
      <View style={[styles.miniCard, { backgroundColor: c.backgroundElement }]}>
        <View style={[styles.miniLine, { backgroundColor: c.textSecondary }]} />
        <View style={[styles.miniLine, styles.miniShort, { backgroundColor: c.textFaint }]} />
      </View>
      <View style={[styles.miniButton, { backgroundColor: c.primary }]} />
    </View>
  );
}

const FRAME_BORDER = 2;
const FRAME_PADDING = Spacing.two;

const styles = StyleSheet.create({
  section: {
    gap: Spacing.twoHalf,
    marginTop: Spacing.two,
  },
  themes: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
  },
  themeChoice: {
    flex: 1,
    gap: Spacing.two,
  },
  frame: {
    borderWidth: FRAME_BORDER,
    borderRadius: Radius.option,
    padding: FRAME_PADDING,
  },
  picture: {
    flexDirection: 'row',
    height: 120,
    // Follows the frame's curve inside its border and padding.
    borderRadius: Radius.option - FRAME_BORDER - FRAME_PADDING,
    overflow: 'hidden',
  },
  mini: {
    flex: 1,
    padding: 8,
    gap: 6,
  },
  miniSun: {
    position: 'absolute',
    top: -10,
    right: -10,
    width: 30,
    height: 30,
    borderRadius: Radius.pill,
  },
  miniLine: {
    height: 5,
    borderRadius: 3,
    width: '80%',
  },
  miniTitle: {
    marginTop: 10,
    width: '55%',
    height: 7,
  },
  miniShort: {
    width: '50%',
  },
  miniCard: {
    flex: 1,
    borderRadius: 7,
    padding: 6,
    gap: 5,
  },
  miniButton: {
    height: 12,
    borderRadius: Radius.pill,
  },
  themeLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 32,
  },
  tick: {
    width: 22,
    height: 22,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeCard: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  sizeNote: {
    minHeight: MinTapTarget,
    textAlignVertical: 'center',
    paddingTop: Spacing.two,
  },
  reset: {
    minHeight: MinTapTarget,
    justifyContent: 'center',
    paddingTop: Spacing.two,
  },
  preview: {
    marginTop: Spacing.one,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  flex: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.75,
  },
});
