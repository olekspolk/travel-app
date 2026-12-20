import { distanceKm } from './distances';

/** A flight that runs every day: its segments, and its starting price and seats for each date. */
export type ScheduledFlight = {
  airline: { code: string; name: string };
  /** Local time at the origin airport, HH:MM. */
  departs: string;
  segments: {
    flightNumber: string;
    to: string;
    minutes: number;
    aircraft: string;
    /** Minutes on the ground before this segment, at the airport the last segment landed at. */
    layoverMinutes?: number;
  }[];
  /** Basic economy for one adult, in CAD cents. */
  basePrice: number;
  seats: number;
};

const AIR_CANADA = { code: 'AC', name: 'Air Canada' };
const WESTJET = { code: 'WS', name: 'WestJet' };
const PORTER = { code: 'PD', name: 'Porter Airlines' };
const FLAIR = { code: 'F8', name: 'Flair Airlines' };

// Toronto to Vancouver is fixed so the app's examples (docs/specs) can use it.
const FIXED: Record<string, ScheduledFlight[]> = {
  'YYZ-YVR': [
    {
      airline: FLAIR,
      departs: '06:00',
      segments: [
        { flightNumber: 'F8 641', to: 'YYC', minutes: 275, aircraft: 'Boeing 737-800' },
        {
          flightNumber: 'F8 643',
          to: 'YVR',
          minutes: 130,
          aircraft: 'Boeing 737-800',
          layoverMinutes: 85,
        },
      ],
      basePrice: 21900,
      seats: 6,
    },
    {
      airline: PORTER,
      departs: '07:15',
      segments: [{ flightNumber: 'PD 2391', to: 'YVR', minutes: 315, aircraft: 'Embraer E195-E2' }],
      basePrice: 41800,
      seats: 12,
    },
    {
      airline: AIR_CANADA,
      departs: '08:00',
      segments: [{ flightNumber: 'AC 115', to: 'YVR', minutes: 325, aircraft: 'Boeing 737 MAX 8' }],
      basePrice: 38900,
      seats: 4,
    },
    {
      airline: WESTJET,
      departs: '10:30',
      segments: [{ flightNumber: 'WS 701', to: 'YVR', minutes: 325, aircraft: 'Boeing 737-800' }],
      basePrice: 34200,
      seats: 15,
    },
  ],
};

const AIRLINES = [
  AIR_CANADA,
  WESTJET,
  PORTER,
  FLAIR,
  { code: 'DL', name: 'Delta Air Lines' },
  { code: 'UA', name: 'United Airlines' },
  { code: 'AA', name: 'American Airlines' },
];
const AIRCRAFT = ['Airbus A220-300', 'Airbus A320neo', 'Boeing 737-800', 'Boeing 737 MAX 8'];

/** A random number generator that gives the same sequence for the same text (FNV-1a + mulberry32). */
function seededRandom(text: string): () => number {
  let seed = 0x811c9dc5;
  for (const char of text) seed = Math.imul(seed ^ char.charCodeAt(0), 0x01000193);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How long a flight takes and what it costs at first (docs/specs/mock-api.md, rule 6). */
function flownOver(km: number, random: () => number) {
  const minutes = 40 + km / 13 + random() * 10;
  const dollars = (90 + km * 0.09) * (0.7 + random() * 0.6);
  return { minutes: Math.round(minutes / 5) * 5, basePrice: Math.round(dollars) * 100 };
}

function generatedFlight(
  random: () => number,
  { to, km }: { to: string; km: number },
): ScheduledFlight {
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
  const { minutes: duration, basePrice } = flownOver(km, random);
  const airline = AIRLINES[between(0, AIRLINES.length - 1)] ?? AIR_CANADA;
  const minutesAfterSix = between(0, 180) * 5;
  const hours = String(6 + Math.floor(minutesAfterSix / 60)).padStart(2, '0');
  const minutes = String(minutesAfterSix % 60).padStart(2, '0');
  return {
    airline,
    departs: `${hours}:${minutes}`,
    segments: [
      {
        flightNumber: `${airline.code} ${between(100, 2999)}`,
        to,
        minutes: duration,
        aircraft: AIRCRAFT[between(0, AIRCRAFT.length - 1)] ?? 'Airbus A320neo',
      },
    ],
    basePrice,
    seats: between(3, 18),
  };
}

/** The daily flights between two airports: fixed for Toronto to Vancouver, generated from the route elsewhere. */
export function scheduleOf(from: string, to: string): ScheduledFlight[] {
  const fixed = FIXED[`${from}-${to}`];
  if (fixed) return fixed;
  const random = seededRandom(`${from}-${to}`);
  const km = distanceKm(from, to);
  const count = 3 + Math.floor(random() * 4);
  return Array.from({ length: count }, () => generatedFlight(random, { to, km })).sort((a, b) =>
    a.departs.localeCompare(b.departs),
  );
}
