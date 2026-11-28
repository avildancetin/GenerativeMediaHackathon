import { Link } from 'expo-router';

import { Button } from '@/components/button';
import { DevStatus } from '@/components/dev-status';
import { Placeholder } from '@/components/placeholder';
import { Screen } from '@/components/screen';
import { tr } from '@/i18n/tr';

/** Harita: open issues around the user (public map). */
export default function MapScreen() {
  return (
    <Screen title={tr.screens.map.title} subtitle={tr.screens.map.subtitle}>
      <Placeholder
        items={[
          'react-native-maps ile tam ekran harita, kullanıcının konumu ortada',
          'Açık sorunlar pin olarak; renk = şiddet (1–5), yanında numara',
          'Pine dokununca alt kart: fotoğraf, kategori, durum, bildirim sayısı',
          'Alt kartta "Hâlâ orada mı?" ile tek dokunuşla teyit',
          'Kategori filtresi',
        ]}
      />
      <Link href={{ pathname: '/issue/[id]', params: { id: 'iss_seed01' } }} asChild>
        <Button label={tr.dev.openSampleIssue} variant="secondary" />
      </Link>
      <DevStatus />
    </Screen>
  );
}
