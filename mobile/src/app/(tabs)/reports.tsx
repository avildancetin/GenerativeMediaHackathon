import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { SkeletonList } from '@/components/skeleton';
import { MyReportRow } from '@/components/my-report-row';
import { useTabBarSpace } from '@/components/app-tabs';
import { PillButton } from '@/components/pill-button';
import { useSession } from '@/lib/auth';
import { FilterTabs } from '@/components/filter-tabs';
import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { useMyReports } from '@/hooks/use-my-reports';
import { tr } from '@/i18n/tr';

type Filter = 'all' | 'open' | 'resolved';

/** Bildirimlerim: everything this device has reported, and its status. */
export default function ReportsScreen() {
  const { data, loading, error } = useMyReports();
  const barSpace = useTabBarSpace();
  const [filter, setFilter] = useState<Filter>('all');

  const groups = useMemo(() => {
    const all = data?.items ?? [];
    return {
      all,
      open: all.filter((x) => x.issue && (x.issue.status === 'open' || x.issue.status === 'in_progress')),
      resolved: all.filter((x) => x.issue?.status === 'resolved'),
    };
  }, [data]);
  const items = groups[filter];

  const session = useSession();
  const none = !session || (data && data.items.length === 0);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: barSpace + Space[2] }]}>
        <View style={styles.header}>
          <AppText variant="display">
            {tr.reports.title}
          </AppText>
        </View>

        {none ? (
          <EmptyReports guest={!session} />
        ) : (
          <>
            <FilterTabs<Filter>
              value={filter}
              onChange={setFilter}
              options={(['all', 'open', 'resolved'] as const).map((v) => ({ value: v, label: tr.reports.filters[v], count: groups[v].length }))}
            />
            <View>
              {items.map((item, i) => (
                <MyReportRow
                  key={item.key}
                  item={item}
                  divider={i < items.length - 1}
                  onPress={item.issue ? () => router.push({ pathname: '/issue/[id]', params: { id: item.issue!.id } }) : undefined}
                />
              ))}
              {data && items.length === 0 ? <AppText muted>{tr.reports.emptyFilter}</AppText> : null}
              {loading && !data ? <SkeletonList rows={4} thumb={64} lines={3} label={tr.common.loading} /> : null}
              {error ? <AppText muted>{tr.common.errorGeneric}</AppText> : null}
            </View>
          </>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * First visit: a faint outline of the ticket a report becomes (the same ticket the result screen
 * hands out), so the empty page shows what will live here instead of describing it.
 */
function EmptyReports({ guest }: { guest: boolean }) {
  return (
    <View style={styles.empty}>
      <View style={styles.ghost} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[0, 1].map((i) => (
          <View key={i} style={[styles.ghostRow, i === 0 && styles.ghostDivider]}>
            <View style={styles.ghostThumb} />
            <View style={styles.ghostLines}>
              <View style={[styles.ghostLine, { width: i === 0 ? '58%' : '44%' }]} />
              <View style={[styles.ghostLine, styles.ghostLineThin, { width: i === 0 ? '36%' : '30%' }]} />
            </View>
            <View style={styles.ghostDot} />
          </View>
        ))}
      </View>
      <View style={styles.emptyText}>
        <AppText variant="bodyMedium">{guest ? tr.reports.guestTitle : tr.reports.emptyTitle}</AppText>
        <AppText variant="sub" muted>
          {guest ? tr.reports.guestBody : tr.reports.emptyBody}
        </AppText>
        {guest ? <PillButton label={tr.profile.signIn} variant="ink" size="small" onPress={() => router.push('/auth')} style={styles.guestButton} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { gap: Space[2.5], paddingTop: Space[1] },
  ghost: { borderRadius: Radius.panel, borderWidth: 1.5, borderStyle: 'dashed', borderColor: Colors.hairline, paddingHorizontal: Space[2] },
  ghostRow: { flexDirection: 'row', alignItems: 'center', gap: Space[2], paddingVertical: Space[2] },
  ghostDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  ghostThumb: { width: 52, height: 52, borderRadius: Radius.tile, backgroundColor: Colors.sunken },
  ghostLines: { flex: 1, gap: Space[1] },
  ghostLine: { height: 10, borderRadius: 5, backgroundColor: Colors.sunken },
  ghostLineThin: { height: 8 },
  ghostDot: { width: 44, height: 8, borderRadius: 4, backgroundColor: Colors.sunken },
  emptyText: { gap: Space[0.5] },
  guestButton: { alignSelf: 'flex-start', marginTop: Space[1.5] },
  root: { flex: 1, backgroundColor: Colors.ground },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], gap: Space[3] },
  header: { flexDirection: 'row', alignItems: 'center', gap: Space[2], marginBottom: -Space[1.5] },
});
