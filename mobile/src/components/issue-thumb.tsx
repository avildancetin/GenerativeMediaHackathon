import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { CategoryId } from '@/api/types';
import { Colors, Radius } from '@/constants/theme';

import { CategoryIcon } from './icon';

/** Photo when there is one; otherwise the category's symbol on a sunken tile. */
export function IssueThumb({ photoUrl, category, size = 52 }: { photoUrl?: string; category: CategoryId; size?: number }) {
  const shape = { width: size, height: size, borderRadius: size >= 120 ? Radius.hero : Radius.tile };
  if (photoUrl) return <Image source={photoUrl} style={[styles.base, shape]} contentFit="cover" transition={150} />;
  return (
    <View style={[styles.base, styles.tile, shape]}>
      <CategoryIcon category={category} size={Math.round(size * 0.42)} color={Colors.muted} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: Colors.sunken },
  tile: { alignItems: 'center', justifyContent: 'center' },
});
