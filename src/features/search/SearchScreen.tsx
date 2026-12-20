import {
  CabinSchema,
  MAX_ADULTS,
  PUBLISHED_DAYS,
  type Airport,
  type Cabin,
} from '@contrail/contract';
import { DatePicker, Host, Picker, Stepper, Text as NativeText } from '@expo/ui/swift-ui';
import { environment, pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import { router, Stack } from 'expo-router';
import { useReducer, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PlatformColor, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useLocale } from '@/i18n';
import { useFlightTexts } from '@/shared';

import { AirportPicker } from './AirportPicker';
import {
  calendarDateOf,
  changeForm,
  dateOf,
  noonOf,
  searchOfForm,
  startingForm,
  type AirportField,
  type FormChange,
  type SearchForm,
} from './search-form';
import { useToday } from './use-today';

/** The Search tab: the form that opens the offers of a search (docs/specs/search.md, rules 1–6). */
export function SearchScreen() {
  const { t } = useTranslation('search');
  const [form, change] = useReducer(changeForm, startingForm);
  const [picking, setPicking] = useState<AirportField>();
  const today = useToday();
  const search = searchOfForm(form, today);
  return (
    <>
      <Stack.Title large>{t('title')}</Stack.Title>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
        <View style={styles.group}>
          <AirportRow field="from" airport={form.from} onPress={setPicking} />
          <View style={styles.separator} />
          <AirportRow field="to" airport={form.to} onPress={setPicking} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('swap')}
            onPress={() => {
              change({ kind: 'swap' });
            }}
            style={styles.swap}
          >
            <Text style={styles.swapIcon}>⇅</Text>
          </Pressable>
        </View>
        <TripControls form={form} today={today} change={change} />
        <Pressable
          accessibilityRole="button"
          disabled={!search}
          onPress={() => {
            if (search)
              router.push({
                pathname: '/search/offers',
                params: search,
              });
          }}
          style={[styles.button, !search && styles.disabled]}
        >
          <Text style={styles.buttonText}>{t('searchFlights')}</Text>
        </Pressable>
      </ScrollView>
      {picking ? (
        <AirportPicker
          excluded={picking === 'from' ? form.to : form.from}
          onCancel={() => {
            setPicking(undefined);
          }}
          onChoose={(airport) => {
            change({ kind: 'airport', field: picking, airport });
            setPicking(undefined);
          }}
        />
      ) : null}
    </>
  );
}

function AirportRow({
  field,
  airport,
  onPress,
}: {
  field: AirportField;
  airport: Airport | undefined;
  onPress: (field: AirportField) => void;
}) {
  const { t } = useTranslation('search');
  const value = airport ? t('airportSummary', airport) : t('chooseAirport');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t(field)}, ${value}`}
      onPress={() => {
        onPress(field);
      }}
      style={styles.field}
    >
      <Text style={styles.label}>{t(field)}</Text>
      <Text style={styles.city}>{airport?.city ?? t('chooseAirport')}</Text>
      {airport ? <Text style={styles.label}>{t('airportName', airport)}</Text> : null}
    </Pressable>
  );
}

/** The date, the adults and the cabin, as the system's own controls. */
function TripControls({
  form,
  today,
  change,
}: {
  form: SearchForm;
  today: string;
  change: (change: FormChange) => void;
}) {
  const { t } = useTranslation('search');
  const texts = useFlightTexts();
  // SwiftUI names locales "fr_CA".
  const nativeLocale = useLocale().replace('-', '_');
  return (
    <View style={[styles.group, styles.controls]}>
      <Host matchContents={{ vertical: true }}>
        <DatePicker
          testID="search-date"
          title={t('date')}
          selection={noonOf(dateOf(form, today))}
          range={{ start: noonOf(today), end: noonOf(today, PUBLISHED_DAYS) }}
          displayedComponents={['date']}
          modifiers={[environment({ key: 'locale', value: nativeLocale })]}
          onDateChange={(day) => {
            change({ kind: 'date', date: calendarDateOf(day) });
          }}
        />
      </Host>
      <Host matchContents={{ vertical: true }}>
        <Stepper
          testID="search-adults"
          label={texts.adults(form.adults)}
          value={form.adults}
          min={1}
          max={MAX_ADULTS}
          onValueChange={(adults) => {
            change({ kind: 'adults', adults });
          }}
        />
      </Host>
      <View style={styles.controlRow}>
        <Text style={styles.controlLabel}>{t('cabin')}</Text>
        <Host matchContents>
          <Picker
            testID="search-cabin"
            label={t('cabin')}
            selection={form.cabin}
            onSelectionChange={(selection) => {
              const cabin = CabinSchema.safeParse(selection);
              if (cabin.success) change({ kind: 'cabin', cabin: cabin.data });
            }}
            modifiers={[pickerStyle('menu')]}
          >
            {CabinSchema.options.map((cabin: Cabin) => (
              <NativeText key={cabin} modifiers={[tag(cabin)]}>
                {texts.cabin(cabin)}
              </NativeText>
            ))}
          </Picker>
        </Host>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, padding: 16 },
  group: {
    borderRadius: 26,
    borderCurve: 'continuous',
    backgroundColor: PlatformColor('secondarySystemGroupedBackground'),
  },
  controls: { gap: 12, paddingHorizontal: 18, paddingVertical: 12 },
  controlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  controlLabel: { fontSize: 17, color: PlatformColor('label') },
  field: { gap: 2, paddingHorizontal: 18, paddingVertical: 14 },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 18,
    backgroundColor: PlatformColor('separator'),
  },
  label: { fontSize: 13, color: PlatformColor('secondaryLabel') },
  city: { fontSize: 22, fontWeight: '600', color: PlatformColor('label') },
  swap: {
    position: 'absolute',
    right: 18,
    top: '50%',
    marginTop: -24,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PlatformColor('tertiarySystemFill'),
  },
  swapIcon: { fontSize: 22, color: PlatformColor('systemBlue') },
  button: {
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 27,
    backgroundColor: PlatformColor('systemBlue'),
  },
  disabled: { opacity: 0.4 },
  buttonText: { fontSize: 17, fontWeight: '600', color: 'white' },
});
