import type { Airport } from '@contrail/contract';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Modal,
  PlatformColor,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAirportsQuery } from './api';

/** How long the picker waits after the last keystroke before it looks airports up. */
const TYPING_PAUSE_MS = 300;
const MIN_LETTERS = 2;

/** `text`, once it has stayed the same for `ms`. */
function useSettled(text: string, ms: number): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(text);
    }, ms);
    return () => {
      clearTimeout(timer);
    };
  }, [text, ms]);
  return settled;
}

/** A sheet to find an airport by its code, city or name (docs/specs/search.md, rules 7–10). */
export function AirportPicker({
  excluded,
  onChoose,
  onCancel,
}: {
  /** The airport chosen for the other field, which the list leaves out. */
  excluded: Airport | undefined;
  onChoose: (airport: Airport) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation('search');
  const [text, setText] = useState('');
  const q = useSettled(text.trim(), TYPING_PAUSE_MS);
  const tooShort = text.trim().length < MIN_LETTERS;
  // currentData is the answer for this q only, so an older answer never shows in its place.
  const { currentData } = useAirportsQuery(q, { skip: q.length < MIN_LETTERS });
  const airports = tooShort
    ? []
    : (currentData ?? []).filter((each) => each.code !== excluded?.code);
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <View style={styles.sheet}>
        <View style={styles.bar}>
          <TextInput
            accessibilityLabel={t('searchAirports')}
            placeholder={t('searchAirports')}
            value={text}
            onChangeText={setText}
            autoFocus
            autoCorrect={false}
            clearButtonMode="while-editing"
            style={styles.input}
          />
          <Pressable accessibilityRole="button" onPress={onCancel}>
            <Text style={styles.cancel}>{t('cancel')}</Text>
          </Pressable>
        </View>
        {tooShort ? <Text style={styles.hint}>{t('typeTwoLetters')}</Text> : null}
        <FlatList
          data={airports}
          keyExtractor={(airport) => airport.code}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('airportLabel', item)}
              onPress={() => {
                onChoose(item);
              }}
              style={styles.row}
            >
              <Text style={styles.city}>{item.city}</Text>
              <Text style={styles.name}>{`${item.code} · ${item.name}`}</Text>
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, paddingTop: 16, backgroundColor: PlatformColor('systemGroupedBackground') },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  input: {
    flex: 1,
    fontSize: 17,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    color: PlatformColor('label'),
    backgroundColor: PlatformColor('tertiarySystemFill'),
  },
  cancel: { fontSize: 17, color: PlatformColor('systemBlue') },
  hint: { padding: 16, fontSize: 15, color: PlatformColor('secondaryLabel') },
  row: { paddingHorizontal: 16, paddingVertical: 12, gap: 2 },
  city: { fontSize: 17, fontWeight: '600', color: PlatformColor('label') },
  name: { fontSize: 14, color: PlatformColor('secondaryLabel') },
});
