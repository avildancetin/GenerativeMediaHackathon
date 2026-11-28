/**
 * İl → ilçe → mahalle names for the neighbourhood picker.
 *
 * DEMO SUBSET: a hand-picked part of the real administrative list (İstanbul, Ankara, İzmir), enough for
 * the hackathon demo around Vadistanbul. Replace with the full official dataset (e.g. from the
 * backend) before release. A chosen neighbourhood is resolved with the phone's geocoder; each district
 * keeps an approximate centre so the map still goes to the right area when the geocoder has no answer.
 */
export type Province = { name: string; districts: District[] };
export type District = { name: string; center: { lat: number; lng: number }; neighbourhoods: string[] };

export const PROVINCES: Province[] = [
  {
    name: 'İstanbul',
    districts: [
      {
        name: 'Sarıyer',
        center: { lat: 41.109, lng: 29.021 },
        neighbourhoods: [
          'Ayazağa', 'Baltalimanı', 'Büyükdere', 'Cumhuriyet', 'Darüşşafaka', 'Emirgan', 'Fatih Sultan Mehmet',
          'Ferahevler', 'Huzur', 'İstinye', 'Kazım Karabekir', 'Kireçburnu', 'Kocataş', 'Maslak', 'Pınar',
          'Poligon', 'Reşitpaşa', 'Rumelihisarı', 'Rumelikavağı', 'Tarabya', 'Yeniköy', 'Zekeriyaköy',
        ],
      },
      {
        name: 'Beşiktaş',
        center: { lat: 41.043, lng: 29.007 },
        neighbourhoods: [
          'Abbasağa', 'Akat', 'Arnavutköy', 'Balmumcu', 'Bebek', 'Cihannüma', 'Dikilitaş', 'Etiler', 'Gayrettepe',
          'Konaklar', 'Kuruçeşme', 'Kültür', 'Levazım', 'Levent', 'Mecidiye', 'Muradiye', 'Nisbetiye', 'Ortaköy',
          'Sinanpaşa', 'Türkali', 'Ulus', 'Vişnezade', 'Yıldız',
        ],
      },
      {
        name: 'Şişli',
        center: { lat: 41.06, lng: 28.987 },
        neighbourhoods: [
          '19 Mayıs', 'Bozkurt', 'Cumhuriyet', 'Duatepe', 'Ergenekon', 'Esentepe', 'Eskişehir', 'Feriköy', 'Fulya',
          'Gülbahar', 'Halaskargazi', 'Harbiye', 'İnönü', 'İzzetpaşa', 'Kaptanpaşa', 'Kuştepe', 'Mahmut Şevket Paşa',
          'Mecidiyeköy', 'Merkez', 'Meşrutiyet', 'Paşa', 'Teşvikiye', 'Yayla',
        ],
      },
      {
        name: 'Kağıthane',
        center: { lat: 41.08, lng: 28.973 },
        neighbourhoods: [
          'Çeliktepe', 'Emniyetevleri', 'Gültepe', 'Gürsel', 'Hamidiye', 'Harmantepe', 'Hürriyet', 'Merkez',
          'Nurtepe', 'Ortabayır', 'Seyrantepe', 'Sultan Selim', 'Şirintepe', 'Talatpaşa', 'Telsizler',
          'Yahya Kemal', 'Yeşilce',
        ],
      },
      {
        name: 'Kadıköy',
        center: { lat: 40.99, lng: 29.028 },
        neighbourhoods: [
          'Acıbadem', 'Bostancı', 'Caddebostan', 'Caferağa', 'Erenköy', 'Fenerbahçe', 'Feneryolu', 'Fikirtepe',
          'Göztepe', 'Hasanpaşa', 'Koşuyolu', 'Kozyatağı', 'Merdivenköy', 'Osmanağa', 'Rasimpaşa', 'Sahrayıcedit',
          'Suadiye', 'Zühtüpaşa',
        ],
      },
      {
        name: 'Üsküdar',
        center: { lat: 41.023, lng: 29.015 },
        neighbourhoods: [
          'Altunizade', 'Barbaros', 'Beylerbeyi', 'Bulgurlu', 'Burhaniye', 'Çengelköy', 'Kandilli', 'Kısıklı',
          'Kuzguncuk', 'Küçüksu', 'Mimar Sinan', 'Salacak', 'Selimiye', 'Sultantepe', 'Ünalan', 'Valide-i Atik',
        ],
      },
    ],
  },
  {
    name: 'Ankara',
    districts: [
      {
        name: 'Çankaya',
        center: { lat: 39.918, lng: 32.862 },
        neighbourhoods: ['Ayrancı', 'Bahçelievler', 'Balgat', 'Çukurambar', 'Dikmen', 'Emek', 'Gaziosmanpaşa', 'Kavaklıdere', 'Oran', 'Ümitköy', 'Yıldız'],
      },
      { name: 'Yenimahalle',
        center: { lat: 39.969, lng: 32.81 }, neighbourhoods: ['Batıkent', 'Çiğdemtepe', 'Demetevler', 'Ostim', 'Şentepe'] },
      { name: 'Keçiören',
        center: { lat: 39.989, lng: 32.863 }, neighbourhoods: ['Aktepe', 'Etlik', 'Kalaba', 'Ovacık'] },
    ],
  },
  {
    name: 'İzmir',
    districts: [
      { name: 'Konak',
        center: { lat: 38.419, lng: 27.129 }, neighbourhoods: ['Alsancak', 'Basmane', 'Göztepe', 'Güzelyalı', 'Hatay', 'Kahramanlar'] },
      { name: 'Karşıyaka',
        center: { lat: 38.46, lng: 27.11 }, neighbourhoods: ['Alaybey', 'Bahariye', 'Bostanlı', 'Mavişehir', 'Tersane'] },
      { name: 'Bornova',
        center: { lat: 38.47, lng: 27.216 }, neighbourhoods: ['Atatürk', 'Erzene', 'Kazımdirik'] },
    ],
  },
];

/** Find il/ilçe for names reported by the OS geocoder (district / subregion / city). */
export function matchPlace(names: (string | null | undefined)[]): { province: Province; district: District } | null {
  const want = names.filter(Boolean).map((n) => n!.toLocaleLowerCase('tr-TR'));
  for (const province of PROVINCES) {
    for (const district of province.districts) {
      if (want.includes(district.name.toLocaleLowerCase('tr-TR'))) return { province, district };
    }
  }
  return null;
}
