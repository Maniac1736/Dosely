import { createContext, use, useEffect, useState } from 'react';
import { Keyboard, Platform, type KeyboardEvent } from 'react-native';

/**
 * The keyboard's events: iOS says before it moves ("will"), Android only after ("did").
 * Android never sends "will" events.
 */
export const KEYBOARD_SHOW = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
export const KEYBOARD_HIDE = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

/** True while the on-screen keyboard is open. */
export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(() => Keyboard.isVisible());

  useEffect(() => {
    const show = Keyboard.addListener(KEYBOARD_SHOW, () => setShown(true));
    const hide = Keyboard.addListener(KEYBOARD_HIDE, () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return shown;
}

/** Where the keyboard's top edge is on screen, in points, from a keyboard event. */
export function keyboardTop(event: KeyboardEvent): number {
  return event.endCoordinates.screenY;
}

/**
 * Lets a text field tell the page it sits in that it has focus, so the page can scroll it
 * (and the button under it) above the keyboard. Null outside a Screen, and inside a bottom
 * sheet, which moves up by itself.
 */
export type FieldFocus = {
  focused: () => void;
  blurred: () => void;
};

export const FieldFocusContext = createContext<FieldFocus | null>(null);

export function useFieldFocus(): FieldFocus | null {
  return use(FieldFocusContext);
}
