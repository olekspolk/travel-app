/** Where each airport is: degrees north, degrees east. */
const PLACES: Record<string, [latitude: number, longitude: number]> = {
  YYZ: [43.68, -79.63],
  YTZ: [43.63, -79.4],
  YUL: [45.47, -73.74],
  YOW: [45.32, -75.67],
  YQB: [46.79, -71.39],
  YHM: [43.17, -79.94],
  YXU: [43.03, -81.15],
  YQT: [48.37, -89.32],
  YVR: [49.19, -123.18],
  YYJ: [48.65, -123.43],
  YLW: [49.96, -119.38],
  YYC: [51.11, -114.02],
  YEG: [53.31, -113.58],
  YZF: [62.46, -114.44],
  YXY: [60.71, -135.07],
  YWG: [49.91, -97.24],
  YQR: [50.43, -104.67],
  YXE: [52.17, -106.7],
  YHZ: [44.88, -63.51],
  YYG: [46.29, -63.12],
  YQM: [46.11, -64.68],
  YFC: [45.87, -66.53],
  YSJ: [45.32, -65.89],
  YYT: [47.62, -52.75],
  JFK: [40.64, -73.78],
  LGA: [40.78, -73.87],
  EWR: [40.69, -74.17],
  BOS: [42.36, -71.01],
  PHL: [39.87, -75.24],
  IAD: [38.94, -77.46],
  DCA: [38.85, -77.04],
  CLT: [35.21, -80.94],
  ATL: [33.64, -84.43],
  MIA: [25.79, -80.29],
  FLL: [26.07, -80.15],
  MCO: [28.43, -81.31],
  TPA: [27.98, -82.53],
  DTW: [42.21, -83.35],
  ORD: [41.98, -87.9],
  MDW: [41.79, -87.75],
  MSP: [44.88, -93.22],
  DFW: [32.9, -97.04],
  IAH: [29.98, -95.34],
  AUS: [30.19, -97.67],
  BNA: [36.12, -86.68],
  DEN: [39.86, -104.67],
  SLC: [40.79, -111.98],
  PHX: [33.43, -112.01],
  LAS: [36.08, -115.15],
  LAX: [33.94, -118.41],
  SAN: [32.73, -117.19],
  SFO: [37.62, -122.38],
  SEA: [47.45, -122.31],
  PDX: [45.59, -122.6],
  HNL: [21.32, -157.92],
};

const EARTH_RADIUS_KM = 6371;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The airport's place, in radians. */
function placeOf(code: string) {
  const place = PLACES[code];
  if (!place) throw new Error(`No place for airport ${code}.`);
  const [latitude, longitude] = place;
  return { latitude: radians(latitude), longitude: radians(longitude) };
}

/** The great circle between two airports, in kilometres (the haversine formula). */
export function distanceKm(from: string, to: string): number {
  const a = placeOf(from);
  const b = placeOf(to);
  const half =
    Math.sin((b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(a.latitude) * Math.cos(b.latitude) * Math.sin((b.longitude - a.longitude) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(half));
}
