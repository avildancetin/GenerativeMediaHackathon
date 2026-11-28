import { api } from '@/api';
import { Colors } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { tr } from '@/i18n/tr';
import { config } from '@/lib/config';
import { getReporterId } from '@/lib/reporter-id';

import { AppText } from './app-text';
import { Card } from './card';

/**
 * Shows which backend the app talks to and proves the data layer works end to end.
 * Development aid: remove before the demo.
 */
export function DevStatus() {
  const { data, error, loading } = useAsync(async () => {
    const [issues, reporterId] = await Promise.all([api.getIssues({ status: 'open' }), getReporterId()]);
    return { openIssues: issues.length, reporterId };
  });

  return (
    <Card>
      <AppText variant="caption" muted>
        {tr.dev.title}
      </AppText>
      <AppText variant="small">{config.useMock ? tr.dev.modeMock : tr.dev.modeHttp(config.apiUrl)}</AppText>
      {loading ? <AppText variant="small" muted>{tr.common.loading}</AppText> : null}
      {error ? (
        <AppText variant="small" color={Colors.danger}>
          {error.message}
        </AppText>
      ) : null}
      {data ? (
        <>
          <AppText variant="small" color={Colors.success}>
            {tr.dev.openIssues(data.openIssues)}
          </AppText>
          <AppText variant="small" muted>
            {tr.dev.reporterId(data.reporterId)}
          </AppText>
        </>
      ) : null}
    </Card>
  );
}
