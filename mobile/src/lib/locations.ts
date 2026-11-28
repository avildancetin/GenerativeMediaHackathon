/**
 * İl → ilçe → mahalle names for the neighbourhood picker.
 *
 * DEMO SUBSET: a hand-picked part of the real administrative list (İstanbul, Ankara, İzmir), enough for
 * the hackathon demo around Vadistanbul. Replace with the full official dataset (e.g. from the
 * backend) before release. Coordinates are not stored here: the picker resolves a chosen
 * neighbourhood with the phone's geocoder.
 */
export type Province = { name: string; districts: District[] };
export type District = { name: string; neighbourhoods: string[] };

export const PROVINCES: Province[] = [
  {
    name: 'İstanbul',
    districts: [
      {
        name: 'Sarıyer',
        neighbourhoods: [
          'Ayazağa', 'Baltalimanı', 'Büyükdere', 'Cumhuriyet', 'Darüşşafaka', 'Emirgan', 'Fatih Sultan Mehmet',
          'Ferahevler', 'Huzur', 'İstinye', 'Kazım Karabekir', 'Kireçburnu', 'Kocataş', 'Maslak', 'Pınar',
          'Poligon', 'Reşitpaşa', 'Rumelihisarı', 'Rumelikavağı', 'Tarabya', 'Yeniköy', 'Zekeriyaköy',
        ],
      },
      {
        name: 'Beşiktaş',
        neighbourhoods: [
          'Abbasağa', 'Akat', 'Arnavutköy', 'Balmumcu', 'Bebek', 'Cihannüma', 'Dikilitaş', 'Etiler', 'Gayrettepe',
          'Konaklar', 'Kuruçeşme', 'Kültür', 'Levazım', 'Levent', 'Mecidiye', 'Muradiye', 'Nisbetiye', 'Ortaköy',
          'Sinanpaşa', 'Türkali', 'Ulus', 'Vişnezade', 'Yıldız',
        ],
      },
      {
        name: 'Şişli',
        neighbourhoods: [
          '19 Mayıs', 'Bozkurt', 'Cumhuriyet', 'Duatepe', 'Ergenekon', 'Esentepe', 'Eskişehir', 'Feriköy', 'Fulya',
          'Gülbahar', 'Halaskargazi', 'Harbiye', 'İnönü', 'İzzetpaşa', 'Kaptanpaşa', 'Kuştepe', 'Mahmut Şevket Paşa',
          'Mecidiyeköy', 'Merkez', 'Meşrutiyet', 'Paşa', 'Teşvikiye', 'Yayla',
        ],
      },
      {
        name: 'Kağıthane',
        neighbourhoods: [
          'Çeliktepe', 'Emniyetevleri', 'Gültepe', 'Gürsel', 'Hamidiye', 'Harmantepe', 'Hürriyet', 'Merkez',
          'Nurtepe', 'Ortabayır', 'Seyrantepe', 'Sultan Selim', 'Şirintepe', 'Talatpaşa', 'Telsizler',
          'Yahya Kemal', 'Yeşilce',
        ],
      },
      {
        name: 'Kadıköy',
        neighbourhoods: [
          'Acıbadem', 'Bostancı', 'Caddebostan', 'Caferağa', 'Erenköy', 'Fenerbahçe', 'Feneryolu', 'Fikirtepe',
          'Göztepe', 'Hasanpaşa', 'Koşuyolu', 'Kozyatağı', 'Merdivenköy', 'Osmanağa', 'Rasimpaşa', 'Sahrayıcedit',
          'Suadiye', 'Zühtüpaşa',
        ],
      },
      {
        name: 'Üsküdar',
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
        neighbourhoods: ['Ayrancı', 'Bahçelievler', 'Balgat', 'Çukurambar', 'Dikmen', 'Emek', 'Gaziosmanpaşa', 'Kavaklıdere', 'Oran', 'Ümitköy', 'Yıldız'],
      },
      { name: 'Yenimahalle', neighbourhoods: ['Batıkent', 'Çiğdemtepe', 'Demetevler', 'Ostim', 'Şentepe'] },
      { name: 'Keçiören', neighbourhoods: ['Aktepe', 'Etlik', 'Kalaba', 'Ovacık'] },
    ],
  },
  {
    name: 'İzmir',
    districts: [
      { name: 'Konak', neighbourhoods: ['Alsancak', 'Basmane', 'Göztepe', 'Güzelyalı', 'Hatay', 'Kahramanlar'] },
      { name: 'Karşıyaka', neighbourhoods: ['Alaybey', 'Bahariye', 'Bostanlı', 'Mavişehir', 'Tersane'] },
      { name: 'Bornova', neighbourhoods: ['Atatürk', 'Erzene', 'Kazımdirik'] },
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
