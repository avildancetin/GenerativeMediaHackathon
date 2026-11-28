import { DevStatus } from '@/components/dev-status';
import { Placeholder } from '@/components/placeholder';
import { Screen } from '@/components/screen';
import { tr } from '@/i18n/tr';

/** Profil: the citizen's contributions, anonymous (no login). */
export default function ProfileScreen() {
  return (
    <Screen title={tr.screens.profile.title} subtitle={tr.screens.profile.subtitle}>
      <Placeholder
        items={[
          'Puan ve seviye (api.getReporter)',
          'Rozetler',
          'Bildirimlerim: her biri için durum zaman çizelgesi (açık → çalışma sürüyor → çözüldü)',
          'Çözülen sorunlar için "Gerçekten düzeldi mi?" teyidi',
        ]}
      />
      <DevStatus />
    </Screen>
  );
}
