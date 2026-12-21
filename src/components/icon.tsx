import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

/** Icons used in the app, mapped to SF Symbols (iOS) and Material Symbols (Android, web). */
const ICONS = {
  today: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  family: { ios: 'person.2', android: 'group', web: 'group' },
  history: { ios: 'clock', android: 'schedule', web: 'schedule' },
  profile: { ios: 'person', android: 'person', web: 'person' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  pill: { ios: 'pills', android: 'medication', web: 'medication' },
  doctor: { ios: 'stethoscope', android: 'stethoscope', web: 'stethoscope' },
  morning: { ios: 'sunrise', android: 'wb_twilight', web: 'wb_twilight' },
  afternoon: { ios: 'sun.max', android: 'light_mode', web: 'light_mode' },
  night: { ios: 'moon', android: 'bedtime', web: 'bedtime' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  copy: { ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  camera: { ios: 'camera', android: 'photo_camera', web: 'photo_camera' },
  photo: { ios: 'photo', android: 'image', web: 'image' },
  personAdd: { ios: 'person.badge.plus', android: 'person_add', web: 'person_add' },
  bell: { ios: 'bell.fill', android: 'notifications', web: 'notifications' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  textSize: { ios: 'textformat.size', android: 'format_size', web: 'format_size' },
  timer: { ios: 'timer', android: 'timer', web: 'timer' },
  palette: { ios: 'paintpalette', android: 'palette', web: 'palette' },
  language: { ios: 'globe', android: 'language', web: 'language' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  back: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  up: { ios: 'chevron.up', android: 'keyboard_arrow_up', web: 'keyboard_arrow_up' },
  down: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  stop: { ios: 'stop.circle', android: 'stop_circle', web: 'stop_circle' },
  water: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 24,
  color,
}: {
  name: IconName;
  size?: number;
  color: ColorValue;
}) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
