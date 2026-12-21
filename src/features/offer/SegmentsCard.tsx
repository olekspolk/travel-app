import type { Segment } from '@travel-app/contract';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text, View } from 'react-native';

import { cardStyles, useFlightTexts } from '@/shared';

const minutesBetween = (start: string, end: string) =>
  (Date.parse(end) - Date.parse(start)) / 60_000;

/** An offer's segments, with the time on the ground between them. */
export function SegmentsCard({ segments }: { segments: Segment[] }) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  return (
    <View style={[cardStyles.shape, styles.card]}>
      {segments.map((segment, index) => {
        const previous = segments[index - 1];
        return (
          <Fragment key={segment.flightNumber}>
            {previous ? (
              <View style={styles.ground}>
                <View style={styles.line} />
                <Text style={styles.secondary}>
                  {t('onTheGround', {
                    duration: texts.duration(
                      minutesBetween(previous.arrival.at, segment.departure.at),
                    ),
                    city: segment.fromCity,
                  })}
                </Text>
                <View style={styles.line} />
              </View>
            ) : null}
            <SegmentRows segment={segment} />
          </Fragment>
        );
      })}
    </View>
  );
}

function SegmentRows({ segment }: { segment: Segment }) {
  const { t } = useTranslation('offer');
  const flightTexts = useFlightTexts();
  const { departure, arrival } = segment;
  const texts = {
    from: t('airport', { city: segment.fromCity, code: segment.from }),
    departure: flightTexts.clockTime(departure.at),
    to: t('airport', { city: segment.toCity, code: segment.to }),
    arrival: flightTexts.arrivalTime(departure.at, arrival.at),
    duration: flightTexts.duration(minutesBetween(departure.at, arrival.at)),
    aircraft: segment.aircraft,
  };
  return (
    <View accessible accessibilityLabel={t('segmentLabel', texts)} style={styles.segment}>
      <View style={styles.row}>
        <Text style={styles.airport}>{texts.from}</Text>
        <Text style={styles.time}>{texts.departure}</Text>
      </View>
      <Text style={styles.secondary}>{t('segmentDetails', texts)}</Text>
      <View style={styles.row}>
        <Text style={styles.airport}>{texts.to}</Text>
        <Text style={styles.time}>{texts.arrival}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  segment: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  airport: { flexShrink: 1, fontSize: 17, fontWeight: '600', color: PlatformColor('label') },
  time: {
    fontSize: 20,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: PlatformColor('label'),
  },
  secondary: { fontSize: 13, color: PlatformColor('secondaryLabel') },
  ground: { gap: 10 },
  // Not a border: React Native draws those in the system's appearance, whichever the app has.
  line: { height: StyleSheet.hairlineWidth, backgroundColor: PlatformColor('separator') },
});
