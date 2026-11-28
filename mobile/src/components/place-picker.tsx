import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Colors, Fonts, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { PROVINCES, matchPlace, type District, type Province } from '@/lib/locations';
import { placeStore, type ChosenPlace } from '@/lib/place';

import { AppText } from './app-text';
import { Icon } from './icon';
import { SheetModal } from './sheet-modal';

type Level = 'neighbourhood' | 'district' | 'province';

/**
 * Mahalle seç: opens on the neighbourhoods of the current district. The path at the top ("İstanbul ›
 * Sarıyer") is tappable: the district goes up to the district list, the province to the provinces.
 */
export function PlacePicker({
  visible,
  onClose,
  current,
  detected,
}: {
  visible: boolean;
  onClose(): void;
  current: ChosenPlace | null;
  /** Names from the GPS reverse geocode, used to open on the right district. */
  detected: (string | null | undefined)[];
}) {
  const initial = useMemo(() => {
    if (current) {
      const p = PROVINCES.find((x) => x.name === current.province);
      const d = p?.districts.find((x) => x.name === current.district);
      if (p && d) return { province: p, district: d };
    }
    return matchPlace(detected) ?? { province: PROVINCES[0], district: PROVINCES[0].districts[0] };
  }, [current, detected]);

  const [province, setProvince] = useState<Province>(initial.province);
  const [district, setDistrict] = useState<District>(initial.district);
  const [level, setLevel] = useState<Level>('neighbourhood');
  const [query, setQuery] = useState('');

  // Every opening starts at the neighbourhoods of the current district.
  useEffect(() => {
    if (!visible) return;
    setProvince(initial.province);
    setDistrict(initial.district);
    setLevel('neighbourhood');
    setQuery('');
  }, [visible, initial]);

  const items = useMemo(() => {
    const all =
      level === 'province' ? PROVINCES.map((p) => p.name) : level === 'district' ? province.districts.map((d) => d.name) : district.neighbourhoods;
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return q ? all.filter((n) => n.toLocaleLowerCase('tr-TR').includes(q)) : all;
  }, [level, province, district, query]);

  const selectedName =
    level === 'province' ? province.name : level === 'district' ? district.name : current?.district === district.name ? current?.neighbourhood : null;

  // After a new province is picked the old district no longer belongs to it until one is chosen.
  const districtFits = province.districts.includes(district);

  /** Tapping the open cell again folds back to the neighbourhood list. */
  const switchLevel = (next: Level) => {
    setQuery('');
    if (level === next) setLevel(districtFits ? 'neighbourhood' : 'district');
    else setLevel(next);
  };

  const pick = (name: string) => {
    setQuery('');
    if (level === 'province') {
      const p = PROVINCES.find((x) => x.name === name)!;
      setProvince(p);
      setLevel('district');
    } else if (level === 'district') {
      setDistrict(province.districts.find((x) => x.name === name)!);
      setLevel('neighbourhood');
    } else {
      void placeStore.choose(province.name, district.name, name);
      onClose();
    }
  };

  return (
    <SheetModal visible={visible} onClose={onClose}>
      <View style={styles.head}>
        <AppText variant="title">{tr.place.title[level]}</AppText>
        <View style={styles.scope}>
          <ScopeCell
            label={tr.place.province}
            value={province.name}
            open={level === 'province'}
            onPress={() => switchLevel('province')}
          />
          <View style={styles.scopeDivider} />
          <ScopeCell
            label={tr.place.district}
            value={districtFits ? district.name : tr.place.pick}
            placeholder={!districtFits}
            open={level === 'district'}
            onPress={() => switchLevel('district')}
          />
        </View>
        <View style={styles.search}>
          <Icon name="search" size={16} color={Colors.faint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={tr.place.search[level]}
            placeholderTextColor={Colors.faint}
            style={styles.searchInput}
            selectionColor={Colors.ink}
            returnKeyType="search"
          />
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(n) => n}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          level === 'neighbourhood' && !query ? (
            <Pressable
              onPress={() => {
                placeStore.useCurrentLocation();
                onClose();
              }}
              style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}>
              <Icon name="locate" size={18} color={Colors.action} />
              <AppText variant="bodyMedium" color={Colors.action} style={styles.rowText}>
                {tr.place.useLocation}
              </AppText>
              {!current ? <Icon name="check" size={16} color={Colors.action} /> : null}
            </Pressable>
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <Pressable onPress={() => pick(item)} style={({ pressed }) => [styles.row, index < items.length - 1 && styles.divider, pressed && styles.pressed]}>
            <AppText variant="body" style={styles.rowText}>
              {item}
            </AppText>
            {item === selectedName ? <Icon name="check" size={16} color={Colors.action} /> : level !== 'neighbourhood' ? <Icon name="chevron" size={13} color={Colors.faint} /> : null}
          </Pressable>
        )}
        ListEmptyComponent={
          <AppText variant="sub" muted style={styles.empty}>
            {tr.place.noMatch}
          </AppText>
        }
        contentContainerStyle={styles.list}
      />
    </SheetModal>
  );
}

/** One half of the İl | İlçe selector: a small label over the chosen name, like a filled form field. */
function ScopeCell({ label, value, open, placeholder, onPress }: { label: string; value: string; open: boolean; placeholder?: boolean; onPress(): void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => [styles.cell, open && styles.cellOpen, pressed && styles.pressed]}>
      <View style={styles.cellText}>
        <AppText variant="meta" color={open ? Colors.action : Colors.muted}>
          {label}
        </AppText>
        <AppText variant="bodyMedium" numberOfLines={1} color={placeholder ? Colors.faint : Colors.ink}>
          {value}
        </AppText>
      </View>
      <View style={open ? styles.flip : undefined}>
        <Icon name="chevronDown" size={13} color={open ? Colors.action : Colors.muted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: Gutter, gap: Space[1.5], paddingBottom: Space[1] },
  scope: { flexDirection: 'row', borderRadius: Radius.tile, borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.hairline, overflow: 'hidden' },
  scopeDivider: { width: StyleSheet.hairlineWidth, backgroundColor: Colors.hairline },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Space[1], minHeight: 60, paddingHorizontal: Space[2], paddingVertical: Space[1] },
  cellOpen: { backgroundColor: Colors.actionSoft },
  cellText: { flex: 1, gap: 2 },
  flip: { transform: [{ rotate: '180deg' }] },
  search: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 44, paddingHorizontal: Space[1.5], borderRadius: Radius.tile, backgroundColor: Colors.ground },
  searchInput: { flex: 1, fontFamily: Fonts.regular, fontSize: 16, color: Colors.ink, height: 44 },
  list: { paddingHorizontal: Gutter, paddingBottom: Space[4] },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space[1.5], minHeight: 52 },
  rowText: { flex: 1 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  pressed: { opacity: 0.6 },
  empty: { paddingVertical: Space[3] },
});
