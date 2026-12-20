import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing, TabBarHeight, TabBarMargin } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

/** How long a toast stays up. */
const SHOW_MS = 2600;

type Toast = { id: number; message: string };

const ToastContext = createContext<(message: string) => void>(() => {});

/** Shows a short message at the bottom, e.g. "Paracetamol deleted". */
export function useToast(): (message: string) => void {
  return use(ToastContext);
}

/** Holds the one toast on screen, above the tab bar, for the whole app. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const nextId = useRef(0);

  const show = useCallback((message: string) => {
    nextId.current += 1;
    setToast({ id: nextId.current, message });
    AccessibilityInfo.announceForAccessibility(message);
  }, []);

  const hide = useCallback(() => setToast(null), []);
  const value = useMemo(() => show, [show]);

  return (
    <ToastContext value={value}>
      {children}
      {toast ? <ToastView key={toast.id} message={toast.message} onDone={hide} /> : null}
    </ToastContext>
  );
}

function ToastView({ message, onDone }: { message: string; onDone: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const duration = reduceMotion ? 0 : 180;
    const animation = Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration, useNativeDriver: true }),
      Animated.delay(SHOW_MS),
      Animated.timing(opacity, { toValue: 0, duration, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => animation.stop();
  }, [opacity, reduceMotion, onDone]);

  return (
    <View
      pointerEvents="none"
      style={[styles.wrap, { bottom: insets.bottom + TabBarHeight + TabBarMargin * 2 }]}>
      <Animated.View
        accessibilityRole="alert"
        style={[styles.toast, { backgroundColor: theme.ink, opacity }]}>
        <ThemedText type="defaultBold" style={{ color: theme.onInk }}>
          {message}
        </ThemedText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: Spacing.gutter,
    right: Spacing.gutter,
    alignItems: 'center',
  },
  toast: {
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.twoHalf,
    borderRadius: Radius.pill,
  },
});
