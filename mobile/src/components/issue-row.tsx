import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { CategoryId } from '@/api/types';
import { Colors, Space } from '@/constants/theme';

import { AppText } from './app-text';
import { IssueThumb } from './issue-thumb';

type Props = {
  category: CategoryId;
  title: string;
  meta: string;
  photoUrl?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  /** Draw the hairline under the row (off for the last row of a list). */
  divider?: boolean;
};

/** A list row: thumbnail, two lines of text, something on the right. Separated by hairlines. */
export function IssueRow({ category, title, meta, photoUrl, trailing, onPress, divider = true }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, pressed && onPress && styles.pressed]}>
      <IssueThumb category={category} photoUrl={photoUrl} />
      <View style={[styles.body, divider && styles.divider]}>
        <View style={styles.text}>
          <AppText variant="bodyMedium" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="sub" muted numberOfLines={1}>
            {meta}
          </AppText>
        </View>
        {trailing}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Space[2], minHeight: 76 },
  pressed: { opacity: 0.6 },
  body: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[1.5],
    paddingVertical: Space[1.5],
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  text: { flex: 1, gap: 2 },
});
