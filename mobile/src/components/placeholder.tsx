import { StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

import { AppText } from './app-text';
import { Card } from './card';

/**
 * Temporary block that lists what a screen will contain.
 * Delete it from a screen as soon as that screen is really built.
 */
export function Placeholder({ items }: { items: string[] }) {
  return (
    <Card>
      <View style={styles.tag}>
        <AppText variant="caption" color={Colors.primary}>
          YAPILACAK
        </AppText>
      </View>
      {items.map((item) => (
        <AppText key={item} variant="small" muted>
          • {item}
        </AppText>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
});
