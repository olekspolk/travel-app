import type { Airport } from '@contrail/contract';

const MAX_AIRPORTS = 10;

const AIRPORTS: readonly Airport[] = [
  { code: 'YYZ', name: 'Toronto Pearson', city: 'Toronto', timeZone: 'America/Toronto' },
  { code: 'YTZ', name: 'Billy Bishop Toronto City', city: 'Toronto', timeZone: 'America/Toronto' },
  { code: 'YUL', name: 'Montréal–Trudeau', city: 'Montréal', timeZone: 'America/Toronto' },
  { code: 'YOW', name: 'Ottawa Macdonald–Cartier', city: 'Ottawa', timeZone: 'America/Toronto' },
  {
    code: 'YQB',
    name: 'Québec City Jean Lesage',
    city: 'Québec City',
    timeZone: 'America/Toronto',
  },
  { code: 'YHM', name: 'John C. Munro Hamilton', city: 'Hamilton', timeZone: 'America/Toronto' },
  { code: 'YXU', name: 'London International', city: 'London', timeZone: 'America/Toronto' },
  {
    code: 'YQT',
    name: 'Thunder Bay International',
    city: 'Thunder Bay',
    timeZone: 'America/Toronto',
  },
  {
    code: 'YVR',
    name: 'Vancouver International',
    city: 'Vancouver',
    timeZone: 'America/Vancouver',
  },
  { code: 'YYJ', name: 'Victoria International', city: 'Victoria', timeZone: 'America/Vancouver' },
  { code: 'YLW', name: 'Kelowna International', city: 'Kelowna', timeZone: 'America/Vancouver' },
  { code: 'YYC', name: 'Calgary International', city: 'Calgary', timeZone: 'America/Edmonton' },
  { code: 'YEG', name: 'Edmonton International', city: 'Edmonton', timeZone: 'America/Edmonton' },
  { code: 'YZF', name: 'Yellowknife', city: 'Yellowknife', timeZone: 'America/Edmonton' },
  {
    code: 'YXY',
    name: 'Erik Nielsen Whitehorse',
    city: 'Whitehorse',
    timeZone: 'America/Whitehorse',
  },
  { code: 'YWG', name: 'Winnipeg Richardson', city: 'Winnipeg', timeZone: 'America/Winnipeg' },
  { code: 'YQR', name: 'Regina International', city: 'Regina', timeZone: 'America/Regina' },
  {
    code: 'YXE',
    name: 'Saskatoon John G. Diefenbaker',
    city: 'Saskatoon',
    timeZone: 'America/Regina',
  },
  { code: 'YHZ', name: 'Halifax Stanfield', city: 'Halifax', timeZone: 'America/Halifax' },
  { code: 'YYG', name: 'Charlottetown', city: 'Charlottetown', timeZone: 'America/Halifax' },
  {
    code: 'YQM',
    name: 'Greater Moncton Roméo LeBlanc',
    city: 'Moncton',
    timeZone: 'America/Moncton',
  },
  {
    code: 'YFC',
    name: 'Fredericton International',
    city: 'Fredericton',
    timeZone: 'America/Moncton',
  },
  { code: 'YSJ', name: 'Saint John', city: 'Saint John', timeZone: 'America/Moncton' },
  {
    code: 'YYT',
    name: 'St. John’s International',
    city: 'St. John’s',
    timeZone: 'America/St_Johns',
  },
  {
    code: 'JFK',
    name: 'John F. Kennedy International',
    city: 'New York',
    timeZone: 'America/New_York',
  },
  { code: 'LGA', name: 'LaGuardia', city: 'New York', timeZone: 'America/New_York' },
  {
    code: 'EWR',
    name: 'Newark Liberty International',
    city: 'Newark',
    timeZone: 'America/New_York',
  },
  { code: 'BOS', name: 'Logan International', city: 'Boston', timeZone: 'America/New_York' },
  {
    code: 'PHL',
    name: 'Philadelphia International',
    city: 'Philadelphia',
    timeZone: 'America/New_York',
  },
  {
    code: 'IAD',
    name: 'Washington Dulles International',
    city: 'Washington',
    timeZone: 'America/New_York',
  },
  {
    code: 'DCA',
    name: 'Ronald Reagan Washington National',
    city: 'Washington',
    timeZone: 'America/New_York',
  },
  {
    code: 'CLT',
    name: 'Charlotte Douglas International',
    city: 'Charlotte',
    timeZone: 'America/New_York',
  },
  {
    code: 'ATL',
    name: 'Hartsfield–Jackson Atlanta International',
    city: 'Atlanta',
    timeZone: 'America/New_York',
  },
  { code: 'MIA', name: 'Miami International', city: 'Miami', timeZone: 'America/New_York' },
  {
    code: 'FLL',
    name: 'Fort Lauderdale–Hollywood International',
    city: 'Fort Lauderdale',
    timeZone: 'America/New_York',
  },
  { code: 'MCO', name: 'Orlando International', city: 'Orlando', timeZone: 'America/New_York' },
  { code: 'TPA', name: 'Tampa International', city: 'Tampa', timeZone: 'America/New_York' },
  { code: 'DTW', name: 'Detroit Metropolitan', city: 'Detroit', timeZone: 'America/Detroit' },
  { code: 'ORD', name: 'O’Hare International', city: 'Chicago', timeZone: 'America/Chicago' },
  { code: 'MDW', name: 'Midway International', city: 'Chicago', timeZone: 'America/Chicago' },
  {
    code: 'MSP',
    name: 'Minneapolis–Saint Paul International',
    city: 'Minneapolis',
    timeZone: 'America/Chicago',
  },
  {
    code: 'DFW',
    name: 'Dallas Fort Worth International',
    city: 'Dallas',
    timeZone: 'America/Chicago',
  },
  {
    code: 'IAH',
    name: 'George Bush Intercontinental',
    city: 'Houston',
    timeZone: 'America/Chicago',
  },
  {
    code: 'AUS',
    name: 'Austin–Bergstrom International',
    city: 'Austin',
    timeZone: 'America/Chicago',
  },
  { code: 'BNA', name: 'Nashville International', city: 'Nashville', timeZone: 'America/Chicago' },
  { code: 'DEN', name: 'Denver International', city: 'Denver', timeZone: 'America/Denver' },
  {
    code: 'SLC',
    name: 'Salt Lake City International',
    city: 'Salt Lake City',
    timeZone: 'America/Denver',
  },
  {
    code: 'PHX',
    name: 'Phoenix Sky Harbor International',
    city: 'Phoenix',
    timeZone: 'America/Phoenix',
  },
  {
    code: 'LAS',
    name: 'Harry Reid International',
    city: 'Las Vegas',
    timeZone: 'America/Los_Angeles',
  },
  {
    code: 'LAX',
    name: 'Los Angeles International',
    city: 'Los Angeles',
    timeZone: 'America/Los_Angeles',
  },
  {
    code: 'SAN',
    name: 'San Diego International',
    city: 'San Diego',
    timeZone: 'America/Los_Angeles',
  },
  {
    code: 'SFO',
    name: 'San Francisco International',
    city: 'San Francisco',
    timeZone: 'America/Los_Angeles',
  },
  {
    code: 'SEA',
    name: 'Seattle–Tacoma International',
    city: 'Seattle',
    timeZone: 'America/Los_Angeles',
  },
  {
    code: 'PDX',
    name: 'Portland International',
    city: 'Portland',
    timeZone: 'America/Los_Angeles',
  },
  {
    code: 'HNL',
    name: 'Daniel K. Inouye International',
    city: 'Honolulu',
    timeZone: 'Pacific/Honolulu',
  },
];

/** The busiest airports in Canada, busiest first. */
const POPULAR = ['YYZ', 'YVR', 'YUL', 'YYC', 'YEG', 'YOW', 'YWG', 'YHZ', 'YTZ', 'YLW'];

const AIRPORT_BY_CODE = new Map(AIRPORTS.map((airport) => [airport.code, airport]));

export function airportByCode(code: string): Airport | undefined {
  return AIRPORT_BY_CODE.get(code);
}

/** Lower case, accents removed, split into words: "Montréal–Trudeau" → ["montreal", "trudeau"]. */
function words(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** The airports that match what a traveller typed; the popular ones while that is nothing. */
export function findAirports(query: string): Airport[] {
  const [prefix] = words(query);
  if (prefix === undefined) return POPULAR.flatMap((code) => airportByCode(code) ?? []);
  const byCode = (airport: Airport) => airport.code.toLowerCase().startsWith(prefix);
  const byWord = (airport: Airport) =>
    [...words(airport.city), ...words(airport.name)].some((word) => word.startsWith(prefix));
  const byCity = (a: Airport, b: Airport) => {
    const city = a.city.localeCompare(b.city);
    return city !== 0 ? city : a.code.localeCompare(b.code);
  };
  const codeMatches = AIRPORTS.filter(byCode).sort(byCity);
  const wordMatches = AIRPORTS.filter((airport) => !byCode(airport) && byWord(airport)).sort(
    byCity,
  );
  return [...codeMatches, ...wordMatches].slice(0, MAX_AIRPORTS);
}
