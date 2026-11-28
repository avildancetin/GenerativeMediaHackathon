import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

import type { CategoryId } from '@/api/types';
import { Colors } from '@/constants/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

/** SF Symbols on iOS, Material Symbols on Android and web. One name per meaning. */
const ICONS = {
  camera: { ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' },
  viewfinder: { ios: 'camera.viewfinder', android: 'center_focus_strong', web: 'center_focus_strong' },
  flashOn: { ios: 'bolt.fill', android: 'flash_on', web: 'flash_on' },
  flashOff: { ios: 'bolt.slash', android: 'flash_off', web: 'flash_off' },
  zoom: { ios: 'plus.magnifyingglass', android: 'zoom_in', web: 'zoom_in' },
  location: { ios: 'location.fill', android: 'location_on', web: 'location_on' },
  locate: { ios: 'location.fill', android: 'my_location', web: 'my_location' },
  directions: { ios: 'figure.walk', android: 'directions_walk', web: 'directions_walk' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  retry: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  people: { ios: 'person.2', android: 'group', web: 'group' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  home: { ios: 'house', android: 'home', web: 'home' },
  homeOn: { ios: 'house.fill', android: 'home', web: 'home' },
  map: { ios: 'map', android: 'map', web: 'map' },
  mapOn: { ios: 'map.fill', android: 'map', web: 'map' },
  list: { ios: 'list.bullet.rectangle', android: 'receipt_long', web: 'receipt_long' },
  listOn: { ios: 'list.bullet.rectangle.fill', android: 'receipt_long', web: 'receipt_long' },
  person: { ios: 'person', android: 'person', web: 'person' },
  personOn: { ios: 'person.fill', android: 'person', web: 'person' },
  shield: { ios: 'lock.shield', android: 'shield', web: 'shield' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  mic: { ios: 'mic.fill', android: 'mic', web: 'mic' },
} satisfies Record<string, SymbolName>;

const CATEGORY_ICONS: Record<CategoryId, SymbolName> = {
  pothole: { ios: 'road.lanes', android: 'add_road', web: 'add_road' },
  sidewalk: { ios: 'figure.walk', android: 'directions_walk', web: 'directions_walk' },
  drainage: { ios: 'drop', android: 'water_drop', web: 'water_drop' },
  streetlight: { ios: 'lightbulb', android: 'lightbulb', web: 'lightbulb' },
  road_sign: { ios: 'signpost.right', android: 'signpost', web: 'signpost' },
  fallen_tree: { ios: 'tree', android: 'park', web: 'park' },
  garbage: { ios: 'trash', android: 'delete', web: 'delete' },
  other: { ios: 'questionmark.circle', android: 'help', web: 'help' },
  public_property: { ios: 'chair.lounge', android: 'chair', web: 'chair' },
};

export type IconName = keyof typeof ICONS;

type Props = { size?: number; color?: string };

export function Icon({ name, size = 20, color = Colors.ink }: Props & { name: IconName }) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}

export function CategoryIcon({ category, size = 22, color = Colors.ink }: Props & { category: CategoryId }) {
  // A category added to the contract after this build falls back to the generic icon.
  return <SymbolView name={CATEGORY_ICONS[category] ?? CATEGORY_ICONS.other} size={size} tintColor={color} />;
}
