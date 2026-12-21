import { Image, type ImageSource } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { photoSource } from '@/data/photos';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

const MAX_ZOOM = 5;
const DOUBLE_TAP_ZOOM = 2.5;

type PrescriptionPhotosProps = {
  /** Image URLs (including data: URIs) or "bundled:<name>" sample images. */
  photos: string[];
  /** One big preview the full width of the screen, instead of small thumbnails. */
  large?: boolean;
};

/** Prescription thumbnails. Tapping one opens it full screen with zoom. */
export function PrescriptionPhotos({ photos, large = false }: PrescriptionPhotosProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const thumbFill = useControlFill('backgroundElement');
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (photos.length === 0) {
    return <ThemedText themeColor="textSecondary">{t('photos.none')}</ThemedText>;
  }

  const renderThumb = (ref: string, index: number) => (
    <Pressable
      key={`${ref}-${index}`}
      accessibilityRole="imagebutton"
      accessibilityLabel={
        photos.length > 1
          ? t('photos.thumbOfLabel', { index: index + 1, count: photos.length })
          : t('photos.thumbLabel')
      }
      onPress={() => setOpenIndex(index)}
      style={({ pressed }) => [
        large ? styles.large : styles.thumb,
        { backgroundColor: theme[thumbFill] },
        pressed && styles.pressed,
      ]}>
      <Image
        source={photoSource(ref)}
        contentFit={large ? 'contain' : 'cover'}
        style={styles.thumbImage}
      />
    </Pressable>
  );

  return (
    <>
      {large ? (
        <View>{photos.map(renderThumb)}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}>
          {photos.map(renderThumb)}
        </ScrollView>
      )}

      <Modal
        visible={openIndex !== null}
        animationType="fade"
        onRequestClose={() => setOpenIndex(null)}
        supportedOrientations={['portrait', 'landscape']}>
        {openIndex !== null ? (
          <PhotoViewer
            photos={photos}
            index={openIndex}
            onChangeIndex={setOpenIndex}
            onClose={() => setOpenIndex(null)}
          />
        ) : null}
      </Modal>
    </>
  );
}

function PhotoViewer({
  photos,
  index,
  onChangeIndex,
  onClose,
}: {
  photos: string[];
  index: number;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const many = photos.length > 1;
  const dark = { backgroundColor: theme.photoBackground };

  return (
    // Modals render outside the app's root view, so gestures need their own root here.
    <GestureHandlerRootView style={[styles.viewer, dark]}>
      <SafeAreaView style={[styles.viewer, dark]}>
        <View style={styles.viewerBar}>
          <ThemedText type="defaultBold" themeColor="onPhoto">
            {many ? t('photos.photoOf', { index: index + 1, count: photos.length }) : t('photos.prescription')}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('photos.closePhoto')}
            onPress={onClose}
            style={({ pressed }) => [styles.viewerButton, pressed && styles.pressed]}>
            <ThemedText type="button" themeColor="onPhoto">
              ✕ {t('common.close')}
            </ThemedText>
          </Pressable>
        </View>

        {/* key resets the zoom when switching photos */}
        <ZoomableImage key={index} source={photoSource(photos[index])} />

        <ThemedText type="small" themeColor="onPhoto" style={styles.hint}>
          {t('photos.zoomHint')}
        </ThemedText>

        {many ? (
          <View style={styles.viewerBar}>
            <Pressable
              accessibilityRole="button"
              disabled={index === 0}
              onPress={() => onChangeIndex(index - 1)}
              style={({ pressed }) => [
                styles.viewerButton,
                (pressed || index === 0) && styles.pressed,
              ]}>
              <ThemedText type="button" themeColor="onPhoto">
                ‹ {t('photos.previous')}
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={index === photos.length - 1}
              onPress={() => onChangeIndex(index + 1)}
              style={({ pressed }) => [
                styles.viewerButton,
                (pressed || index === photos.length - 1) && styles.pressed,
              ]}>
              <ThemedText type="button" themeColor="onPhoto">
                {t('photos.next')} ›
              </ThemedText>
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

function ZoomableImage({ source }: { source: ImageSource | number }) {
  const { t } = useTranslation();
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      scale.set(Math.min(MAX_ZOOM, Math.max(1, savedScale.get() * e.scale)));
    },
    onDeactivate: () => {
      'worklet';
      savedScale.set(scale.get());
      if (scale.get() <= 1) {
        x.set(withTiming(0));
        y.set(withTiming(0));
        savedX.set(0);
        savedY.set(0);
      }
    },
  });

  const pan = usePanGesture({
    onUpdate: (e) => {
      'worklet';
      if (scale.get() <= 1) return;
      x.set(savedX.get() + e.translationX);
      y.set(savedY.get() + e.translationY);
    },
    onDeactivate: () => {
      'worklet';
      savedX.set(x.get());
      savedY.set(y.get());
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      'worklet';
      const target = savedScale.get() > 1 ? 1 : DOUBLE_TAP_ZOOM;
      scale.set(withTiming(target));
      savedScale.set(target);
      x.set(withTiming(0));
      y.set(withTiming(0));
      savedX.set(0);
      savedY.set(0);
    },
  });

  const gesture = useSimultaneousGestures(pinch, pan, doubleTap);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.zoomArea, animatedStyle]}>
        <Image
          source={source}
          contentFit="contain"
          style={styles.fullImage}
          accessibilityLabel={t('photos.photo')}
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: Spacing.three,
  },
  large: {
    width: '100%',
    height: 360,
    borderRadius: Radius.large,
    overflow: 'hidden',
  },
  thumb: {
    width: 132,
    height: 176,
    borderRadius: Radius.large,
    overflow: 'hidden',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  pressed: {
    opacity: 0.5,
  },
  viewer: {
    flex: 1,
  },
  viewerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
  },
  viewerButton: {
    minHeight: MinTapTarget,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
  },
  hint: {
    textAlign: 'center',
    paddingVertical: Spacing.two,
    opacity: 0.8,
  },
  zoomArea: {
    flex: 1,
    overflow: 'hidden',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
});
