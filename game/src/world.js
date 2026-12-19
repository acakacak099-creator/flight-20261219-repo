// world.js — the Sulu Archipelago: islands, airfields, sorties, refits, feats.
// Map units are kilometres, x east, y north. Altitudes are feet.

export const AIRFIELDS = [
  { id: 'jolo',    name: 'Jolo Town',     x: 0,    y: 0,    rwy: 90,  elev: 120,  kind: 'hub' },
  { id: 'siasi',   name: 'Siasi Strip',   x: 46,   y: -30,  rwy: 45,  elev: 60,   kind: 'strip' },
  { id: 'bongao',  name: 'Bongao Field',  x: 96,   y: -64,  rwy: 120, elev: 90,   kind: 'field' },
  { id: 'mapun',   name: 'Mapun Cay',     x: -58,  y: -74,  rwy: 160, elev: 25,   kind: 'cay' },
  { id: 'panglima',name: 'Panglima Reef', x: 38,   y: 52,   rwy: 20,  elev: 40,   kind: 'reef' },
  { id: 'turtle',  name: 'Turtle Isles',  x: -44,  y: 66,   rwy: 75,  elev: 35,   kind: 'cay' },
];

export const ISLANDS = [
  { x: 0, y: 0, r: 17, peak: 2600, name: 'Jolo' },
  { x: 46, y: -30, r: 11, peak: 900, name: 'Siasi' },
  { x: 96, y: -64, r: 14, peak: 1500, name: 'Bongao' },
  { x: -58, y: -74, r: 8, peak: 300, name: 'Mapun' },
  { x: 38, y: 52, r: 9, peak: 700, name: 'Panglima' },
  { x: -44, y: 66, r: 10, peak: 500, name: 'Turtle' },
  { x: 24, y: -8, r: 6, peak: 1100, name: 'Pata' },
  { x: -26, y: -34, r: 7, peak: 800, name: 'Tapul' },
  { x: 70, y: -18, r: 5, peak: 600, name: 'Simunul' },
  { x: -12, y: 38, r: 6, peak: 950, name: 'Lapac' },
  { x: 64, y: 30, r: 7, peak: 1300, name: 'Sibutu' },
  { x: -78, y: 8, r: 6, peak: 450, name: 'Cagayan' },
  { x: 118, y: -30, r: 8, peak: 1000, name: 'Sitangkai' },
  { x: 8, y: -58, r: 5, peak: 350, name: 'Tongkil' },
];

// kind: rings | drop | land | rescue | stormrun
export const SORTIES = [
  { id: 1, name: 'First Post', from: 'jolo', to: 'siasi', kind: 'land', rings: 3,
    pay: 120, brief: 'Carry the morning mail to Siasi. Thread 3 harbour rings, then put her down on the strip.' },
  { id: 2, name: 'Pearl Run', from: 'siasi', to: 'bongao', kind: 'rings', rings: 6,
    pay: 170, brief: 'Six pearl-diver rings over the Simunul channel. Crosswind on final at Bongao.' },
  { id: 3, name: 'Cay Drop', from: 'jolo', to: 'mapun', kind: 'drop', rings: 2,
    pay: 210, brief: 'Airdrop quinine to Mapun Cay (SPACE over the smoke), then land on the cay strip.' },
  { id: 4, name: 'Reef Fever', from: 'bongao', to: 'panglima', kind: 'rescue', rings: 2,
    pay: 280, brief: 'Medevac: land at Panglima Reef, take the fever patient aboard, bring her home to Bongao.' },
  { id: 5, name: 'Turtle Post', from: 'panglima', to: 'turtle', kind: 'land', rings: 5,
    pay: 260, brief: 'North to the Turtle Isles. Five rings past Lapac, dusk landing, watch the gulls.' },
  { id: 6, name: 'First Front', from: 'turtle', to: 'jolo', kind: 'stormrun', rings: 4,
    pay: 340, brief: 'The first monsoon front is crossing. Beat it home to Jolo — or divert and keep the mail dry.' },
  { id: 7, name: 'Night Ferry', from: 'jolo', to: 'bongao', kind: 'rings', rings: 7, night: true,
    pay: 380, brief: 'Night ferry to Bongao. Seven lit rings, instruments only between them.' },
  { id: 8, name: 'Second Front', from: 'bongao', to: 'mapun', kind: 'drop', rings: 3, storm: 2,
    pay: 460, brief: 'Drop rice to Mapun ahead of the second front. The front will try to close the cay.' },
  { id: 9, name: 'Monsoon Post', from: 'mapun', to: 'jolo', kind: 'stormrun', rings: 6, storm: 3,
    pay: 650, brief: 'The big one. Full mailbag, third front dead ahead, every field a decision. Bring her home.' },
];

export const REFITS = [
  { id: 'engine1', name: 'Rebuilt radial', cost: 150, desc: '+12% power, climbs like she means it' },
  { id: 'engine2', name: 'Supercharger', cost: 380, desc: '+22% power, thin air no longer argues', needs: 'engine1' },
  { id: 'tanks', name: 'Long-range tanks', cost: 170, desc: '+45% fuel capacity for the long legs' },
  { id: 'prop', name: 'Three-blade prop', cost: 160, desc: 'Quicker throttle answer, better cruise' },
  { id: 'gear', name: 'Reinforced gear', cost: 140, desc: 'Forgives hard arrivals on rough strips' },
  { id: 'hull', name: 'Sealed hull', cost: 180, desc: 'Ditching hurts less; spray stays outside' },
  { id: 'radar', name: 'Storm radar', cost: 220, desc: 'See the front on the map before it sees you' },
  { id: 'radio', name: 'Long-wire radio', cost: 120, desc: 'Fields warn you when they are closing' },
  { id: 'hooks', name: 'Cargo hooks', cost: 130, desc: 'Airdrops fall truer, wider drop window' },
  { id: 'flaps', name: 'Split flaps', cost: 150, desc: 'Slower, steeper, shorter landings' },
  { id: 'lights', name: 'Landing lamps', cost: 110, desc: 'Night strips and rings glow brighter' },
  { id: 'spares', name: 'Spares crate', cost: 200, desc: 'One free field repair per sortie (R)' },
];

export const FEATS = [
  'First delivery', 'Ring master (25 rings)', 'Greased it (A landing)', 'Storm dodger',
  'Diverted & delivered', 'Night owl', 'Dead-stick landing', 'Full mailbag',
  'No scratch season', 'Fever run hero', 'Cay hopper (all 6 fields)', 'Monsoon veteran',
  'Fuel miser (land <15%)', 'Bird strike survivor', 'Three fronts beaten', 'Postmaster of Sulu',
];

export const PARTS = ['engine', 'prop', 'wing', 'gear', 'hull', 'radio'];

export function fieldById(id) { return AIRFIELDS.find(f => f.id === id); }

export function distKm(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

export function bearingDeg(from, to) {
  const d = Math.atan2(to.x - from.x, to.y - from.y) * 180 / Math.PI;
  return (d + 360) % 360;
}

export function terrainFt(x, y) {
  let h = 0;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, y - isl.y);
    if (d < isl.r) h = Math.max(h, isl.peak * Math.cos(d / isl.r * Math.PI / 2) ** 1.5);
  }
  // Strips are graded flat: terrain eases down to field elevation nearby.
  for (const f of AIRFIELDS) {
    const d = Math.hypot(x - f.x, y - f.y);
    if (d < 5) h = Math.min(h, f.elev + (h - f.elev) * Math.max(0, (d - 1.6) / 3.4));
  }
  return h;
}
