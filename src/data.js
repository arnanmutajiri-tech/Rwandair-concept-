// Kigali and a selection of RwandAir destinations from public route information.
export const KGL = { code: 'KGL', city: 'Kigali', country: 'Rwanda', lat: -1.9686, lon: 30.1395, tz: 'Africa/Kigali' };
export const DEST = [
  { code: 'NBO', city: 'Nairobi', country: 'Kenya', lat: -1.3192, lon: 36.9278, tz: 'Africa/Nairobi', region: 'East Africa' },
  { code: 'EBB', city: 'Entebbe', country: 'Uganda', lat: .0424, lon: 32.4435, tz: 'Africa/Kampala', region: 'East Africa' },
  { code: 'DAR', city: 'Dar es Salaam', country: 'Tanzania', lat: -6.8781, lon: 39.2026, tz: 'Africa/Dar_es_Salaam', region: 'East Africa' },
  { code: 'JRO', city: 'Kilimanjaro', country: 'Tanzania', lat: -3.4294, lon: 37.0745, tz: 'Africa/Dar_es_Salaam', region: 'East Africa' },
  { code: 'JNB', city: 'Johannesburg', country: 'South Africa', lat: -26.1392, lon: 28.246, tz: 'Africa/Johannesburg', region: 'Southern Africa' },
  { code: 'LUN', city: 'Lusaka', country: 'Zambia', lat: -15.3308, lon: 28.4526, tz: 'Africa/Lusaka', region: 'Southern Africa' },
  { code: 'HRE', city: 'Harare', country: 'Zimbabwe', lat: -17.9318, lon: 31.0928, tz: 'Africa/Harare', region: 'Southern Africa' },
  { code: 'FIH', city: 'Kinshasa', country: 'DR Congo', lat: -4.3858, lon: 15.4446, tz: 'Africa/Kinshasa', region: 'Central Africa' },
  { code: 'LOS', city: 'Lagos', country: 'Nigeria', lat: 6.5774, lon: 3.3212, tz: 'Africa/Lagos', region: 'West Africa' },
  { code: 'ABV', city: 'Abuja', country: 'Nigeria', lat: 9.0068, lon: 7.2632, tz: 'Africa/Lagos', region: 'West Africa' },
  { code: 'ACC', city: 'Accra', country: 'Ghana', lat: 5.6052, lon: -.1668, tz: 'Africa/Accra', region: 'West Africa' },
  { code: 'DXB', city: 'Dubai', country: 'UAE', lat: 25.2532, lon: 55.3657, tz: 'Asia/Dubai', region: 'Middle East' },
  { code: 'DOH', city: 'Doha', country: 'Qatar', lat: 25.2731, lon: 51.6081, tz: 'Asia/Qatar', region: 'Middle East' },
  { code: 'LHR', city: 'London', country: 'United Kingdom', lat: 51.47, lon: -.4543, tz: 'Europe/London', region: 'Europe' },
  { code: 'BRU', city: 'Brussels', country: 'Belgium', lat: 50.9014, lon: 4.4844, tz: 'Europe/Brussels', region: 'Europe' },
  { code: 'CDG', city: 'Paris', country: 'France', lat: 49.0097, lon: 2.5479, tz: 'Europe/Paris', region: 'Europe' },
  { code: 'FRA', city: 'Frankfurt', country: 'Germany', lat: 50.0379, lon: 8.5622, tz: 'Europe/Berlin', region: 'Europe', note: 'From February 2027' }
];

const R = 6371;
export function distanceKm(a, b) {
  const t = Math.PI / 180, dLat = (b.lat - a.lat) * t, dLon = (b.lon - a.lon) * t;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
// Rough block time: cruise ~820 km/h plus 30 minutes for taxi, climb and descent.
export function flightMinutes(km) { return Math.round((km / 820) * 60 + 30); }
export function fmtDuration(min) { const h = Math.floor(min / 60), m = min % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`; }
export function localTime(tz, addMin = 0) {
  const d = new Date(Date.now() + addMin * 60000);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz });
}
export function onboardPlan(min) {
  const h = min / 60;
  if (h < 1.5) return 'Just long enough for a coffee, a snack and the view over the lakes.';
  if (h < 3) return 'Time for a meal, one film and a look at the clouds.';
  if (h < 6) return `Time for a meal, ${Math.floor(h / 2)} films and a short nap.`;
  return `Time for two meals, ${Math.floor(h / 2.2)} films and a proper sleep.`;
}
