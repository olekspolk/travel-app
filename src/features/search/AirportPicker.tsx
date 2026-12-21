import type { Airport } from '@travel-app/contract';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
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

/** `text`, once the traveller has stopped typing it. */
function useSettled(text: string): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(text);
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [text]);
  return settled;
}

/** A sheet with the popular airports, and those found by code, city or name (docs/specs/search.md, rules 7–10). */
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
  const settledText = useSettled(text.trim());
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
        <Airports text={settledText} excluded={excluded} onChoose={onChoose} />
      </View>
    </Modal>
  );
}

/** The airports found by `text`, or the popular ones without it. */
function Airports({
  text,
  excluded,
  onChoose,
}: {
  text: string;
  excluded: Airport | undefined;
  onChoose: (airport: Airport) => void;
}) {
  const { t } = useTranslation('search');
  // currentData is for this text only, so an older answer never shows in its place.
  const { currentData, isFetching, refetch } = useAirportsQuery(text);
  return (
    // Shown before its airports are: it makes room for the keyboard only as that comes up.
    <FlatList
      data={currentData?.filter((each) => each.code !== excluded?.code)}
      keyExtractor={(airport) => airport.code}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      ListHeaderComponent={
        currentData && text === '' ? (
          <Text accessibilityRole="header" style={styles.hint}>
            {t('popularAirports')}
          </Text>
        ) : undefined
      }
      ListEmptyComponent={
        currentData ? (
          <Text style={styles.hint}>{t('noAirports')}</Text>
        ) : (
          <NoAnswer isFetching={isFetching} onRetry={refetch} />
        )
      }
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
          <Text style={styles.name}>{t('airportName', item)}</Text>
        </Pressable>
      )}
    />
  );
}

/** Stands in for the airports while they load, or says that they couldn't. */
function NoAnswer({ isFetching, onRetry }: { isFetching: boolean; onRetry: () => unknown }) {
  const { t } = useTranslation('search');
  if (isFetching) {
    return <ActivityIndicator accessibilityLabel={t('loadingAirports')} style={styles.loading} />;
  }
  return (
    <View style={styles.failed}>
      <Text style={styles.hint}>{t('lookupFailed')}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry}>
        <Text style={styles.retry}>{t('shared:tryAgain')}</Text>
      </Pressable>
    </View>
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
  loading: { padding: 32 },
  failed: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 16,
  },
  retry: { fontSize: 15, fontWeight: '600', color: PlatformColor('systemBlue') },
  row: { paddingHorizontal: 16, paddingVertical: 12, gap: 2 },
  city: { fontSize: 17, fontWeight: '600', color: PlatformColor('label') },
  name: { fontSize: 14, color: PlatformColor('secondaryLabel') },
});
