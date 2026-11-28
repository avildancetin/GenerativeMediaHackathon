import { Link } from 'expo-router';

import { Button } from '@/components/button';
import { Placeholder } from '@/components/placeholder';
import { Screen } from '@/components/screen';
import { tr } from '@/i18n/tr';

/** Bildir: camera → location → note → submit. The core flow of the app. */
export default function ReportScreen() {
  return (
    <Screen title={tr.screens.report.title} subtitle={tr.screens.report.subtitle}>
      <Placeholder
        items={[
          'Kamera ile çekim (expo-image-picker), galeriden seçme seçeneği',
          'Fotoğrafı lib/photo.ts ile 1024 px’e küçült',
          'GPS ile konum al (expo-location), küçük haritada pin sürükleyerek düzelt',
          'İsteğe bağlı not alanı',
          'Gönder → api.submitReport → aşamalı bekleme ekranı → sonuç ekranı',
        ]}
      />
      <Link href="/result" asChild>
        <Button label={tr.dev.previewResult} variant="secondary" />
      </Link>
    </Screen>
  );
}
