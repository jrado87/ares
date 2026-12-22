import type { Place } from './types';
import { km } from './store';
/** Kraji za oznake na zemljevidu, prepoznavanje v pogovoru in opis samodejne lokacije. */
const RAW: [string, number, number, 1 | 2 | 3][] = [
  ['Ljubljana', 46.051, 14.506, 1], ['Maribor', 46.555, 15.646, 2], ['Celje', 46.231, 15.26, 3], ['Kranj', 46.239, 14.356, 3], ['Koper', 45.548, 13.73, 2], ['Piran', 45.528, 13.568, 3],
  ['Izola', 45.537, 13.662, 3], ['Portorož', 45.514, 13.592, 3], ['Nova Gorica', 45.956, 13.648, 3], ['Postojna', 45.774, 14.215, 3], ['Novo mesto', 45.804, 15.169, 3], ['Bled', 46.369, 14.114, 3], ['Bovec', 46.338, 13.552, 3],
  ['Ajdovščina', 45.888, 13.905, 3], ['Sežana', 45.709, 13.874, 3], ['Kranjska Gora', 46.485, 13.786, 3], ['Murska Sobota', 46.662, 16.166, 3], ['Velenje', 46.359, 15.11, 3], ['Ptuj', 46.42, 15.87, 3],
  ['Trst', 45.65, 13.77, 2], ['Videm', 46.063, 13.236, 3], ['Benetke', 45.438, 12.327, 2], ['Pulj', 44.867, 13.848, 2], ['Reka', 45.327, 14.442, 2], ['Rovinj', 45.081, 13.64, 3], ['Zadar', 44.119, 15.231, 2],
  ['Split', 43.508, 16.44, 2], ['Dubrovnik', 42.65, 18.094, 2], ['Zagreb', 45.815, 15.982, 1], ['Celovec', 46.624, 14.308, 2], ['Gradec', 47.07, 15.439, 2], ['Beljak', 46.614, 13.846, 3], ['Bologna', 44.494, 11.343, 2],
  ['Ancona', 43.616, 13.519, 3], ['Firence', 43.77, 11.256, 2], ['Milano', 45.464, 9.19, 1], ['Rim', 41.893, 12.483, 1], ['Dunaj', 48.208, 16.373, 1], ['Salzburg', 47.8, 13.045, 2], ['München', 48.137, 11.575, 1],
  ['Budimpešta', 47.498, 19.04, 1], ['Beograd', 44.787, 20.457, 1], ['Sarajevo', 43.856, 18.413, 2], ['Praga', 50.075, 14.437, 1], ['Bratislava', 48.148, 17.107, 2], ['Zürich', 47.377, 8.541, 2], ['Pariz', 48.857, 2.352, 1],
  ['London', 51.507, -0.128, 1], ['Berlin', 52.52, 13.405, 1], ['Madrid', 40.417, -3.704, 1], ['Atene', 37.984, 23.728, 1], ['Varšava', 52.23, 21.012, 1], ['Oslo', 59.914, 10.752, 1], ['Stockholm', 59.329, 18.069, 1],
  ['Istanbul', 41.008, 28.978, 1], ['Kairo', 30.044, 31.236, 1], ['New York', 40.713, -74.006, 1], ['Los Angeles', 34.052, -118.244, 1], ['Tokio', 35.677, 139.65, 1], ['Sydney', -33.869, 151.209, 1], ['São Paulo', -23.55, -46.633, 1], ['Nairobi', -1.292, 36.822, 1], ['Delhi', 28.614, 77.209, 1], ['Singapur', 1.352, 103.82, 1],
];
export const CITIES = RAW.map(([name, lat, lon, rank]) => ({ id: `c${name}`, name, lat, lon, rank }) as Place & { rank: number });
export function describe(lat: number, lon: number) {
  const c = CITIES.reduce((a, b) => (km(a, { lat, lon }) < km(b, { lat, lon }) ? a : b)), d = km(c, { lat, lon });
  return d < 60 ? `${d < 3 ? '' : `${Math.round(d)} km od kraja `}${c.name}` : `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
}
