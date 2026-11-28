import { useLocalSearchParams } from 'expo-router';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Placeholder } from '@/components/placeholder';
import { Screen } from '@/components/screen';
import { Colors, severityTier, TierColors } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { categoryLabel, tr } from '@/i18n/tr';

/** Sorun detayı: one deduplicated issue and the reports merged into it. */
export default function IssueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, loading } = useAsync(() => api.getIssue(id), [id]);

  return (
    <Screen>
      {loading ? <AppText muted>{tr.common.loading}</AppText> : null}
      {error ? <AppText color={Colors.red}>{tr.common.errorGeneric}</AppText> : null}
      {data ? (
        <Card>
          <AppText variant="heading">{categoryLabel(data.issue.category)}</AppText>
          <AppText muted>{data.issue.description}</AppText>
          <AppText variant="small" color={TierColors[severityTier(data.issue.severity)]}>
            {tr.common.severityOf(data.issue.severity)} · {tr.severity[data.issue.severity]}
          </AppText>
          <AppText variant="small" muted>
            {tr.status[data.issue.status]} · {tr.common.reports(data.issue.reportCount)} ·{' '}
            {tr.common.priorityOf(data.issue.priorityScore)}
          </AppText>
        </Card>
      ) : null}
      <Placeholder
        items={[
          'Kapak fotoğrafı ve birleştirilen bildirimlerin fotoğrafları',
          'Yapay zekâ değerlendirmesi: kategori, güven, şiddet gerekçesi',
          'Varsa "onarılmış hali" önizlemesi (AI önizleme etiketiyle)',
          'Durum zaman çizelgesi ve "Hâlâ orada mı?" butonu',
        ]}
      />
    </Screen>
  );
}
