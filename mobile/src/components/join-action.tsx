import { StyleSheet, View } from 'react-native';

import { Colors, Radius, Space } from '@/constants/theme';
import type { JoinState } from '@/hooks/use-join-issue';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { Icon } from './icon';
import { PillButton } from './pill-button';

/**
 * The "Ben de gördüm" slot: the button, or what replaced it (you reported it / you joined it).
 * Renders nothing until we know which, so the button never flashes on your own issue.
 */
export function JoinAction({ state, onJoin, size = 'large' }: { state: JoinState; onJoin(): void; size?: 'large' | 'small' }) {
  if (state === 'unknown') return null;
  if (state === 'mine' || state === 'joined') {
    return (
      <View style={[styles.done, size === 'small' && styles.doneSmall]}>
        <View style={styles.check}>
          <Icon name="check" size={14} color={Colors.onAction} />
        </View>
        <AppText variant="label" numberOfLines={1} style={styles.doneText}>
          {state === 'mine' ? tr.issue.reportedByYou : tr.issue.joined}
        </AppText>
        {/* Mirror of the check's width, so the text sits in the true centre of the pill. */}
        <View style={styles.checkSpacer} />
      </View>
    );
  }
  return (
    <PillButton
      label={state === 'failed' ? tr.issue.joinFailed : tr.issue.seenToo}
      icon={state === 'failed' ? 'retry' : 'people'}
      variant="action"
      size={size}
      disabled={state === 'sending'}
      onPress={onJoin}
    />
  );
}

const styles = StyleSheet.create({
  done: { flexDirection: 'row', alignItems: 'center', gap: Space[1], minHeight: 56, alignSelf: 'stretch', paddingHorizontal: Space[2], borderRadius: Radius.pill, backgroundColor: Colors.actionSoft },
  doneSmall: { minHeight: 44 },
  doneText: { flex: 1, textAlign: 'center' },
  checkSpacer: { width: 24 },
  check: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.action, alignItems: 'center', justifyContent: 'center' },
});
