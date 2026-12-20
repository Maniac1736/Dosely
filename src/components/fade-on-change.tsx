import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Animated, Easing, Platform } from 'react-native';

import { useReduceMotion } from '@/hooks/use-reduce-motion';

const DURATION_MS = 180;

/**
 * Fades and lifts its children in quickly whenever `value` changes, e.g. the dose list
 * when another tile is chosen. Nothing moves on first show or with Reduce Motion on.
 */
export function FadeOnChange({ value, children }: PropsWithChildren<{ value: string }>) {
  const reduceMotion = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(1));
  const [lift] = useState(() => progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: DURATION_MS,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
    // Only a new value starts a fade; turning Reduce Motion on or off does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <Animated.View style={{ opacity: progress, transform: [{ translateY: lift }] }}>
      {children}
    </Animated.View>
  );
}
