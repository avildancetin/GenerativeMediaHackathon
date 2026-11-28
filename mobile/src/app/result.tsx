import { Placeholder } from '@/components/placeholder';
import { Screen } from '@/components/screen';

/** Bildirim sonucu (modal): shown after api.submitReport returns. */
export default function ResultScreen() {
  return (
    <Screen>
      <Placeholder
        items={[
          'Kabul: kategori, şiddet, kazanılan puan',
          'Birleştirildi: kaç kişinin daha bildirdiği, önceliğe katkı',
          'Red: tr.rejectReason içindeki açıklama ve "Tekrar dene"',
          'Analiz süresi ve maliyeti (report.pipeline.totalMs / totalCostUsd)',
        ]}
      />
    </Screen>
  );
}
