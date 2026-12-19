// main.js — SULU POST: season flow, input, sortie lifecycle, feats, saving.
// 9 sorties · 6 airfields · 12 refits · 3 monsoon fronts · 16 feats.

import { REFITS, SORTIES, distKm, fieldById } from './world.js';
import { Sortie, fuelCapacity, newCareer } from './flight.js';
import { SoundBank } from './audio.js';
import {
  drawBrief, drawCampaign, drawDebrief, drawFlight, drawHangar,
  drawHelp, drawLog, drawTitle,
} from './render.js';

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const sound = new SoundBank();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function loadCareer() {
  try {
    const raw = localStorage.getItem('sulu-post-career');
    if (raw) return Object.assign(newCareer(), JSON.parse(raw));
  } catch (e) { /* fresh season */ }
  return newCareer();
}

let career = loadCareer();
let screen = 'title'; // title|campaign|brief|hangar|log|help|flight|debrief
let selected = Math.min(8, career.unlocked - 1);
let fuelLoad = 80;
let sortie = null;
let result = null;
let clickables = [];
let paused = false;
let endTimer = 0;
let settled = false;

const keys = {};
let mouseSteer = null;

function save() {
  try { localStorage.setItem('sulu-post-career', JSON.stringify(career)); } catch (e) { /* private mode */ }
}

function awardFeat(name) {
  if (!career.feats[name]) {
    career.feats[name] = true;
    career.log.push(`★ Feat: ${name}`);
  }
}

function startSortie() {
  const def = SORTIES[selected];
  sortie = new Sortie(def, career, fuelLoad);
  screen = 'flight';
  paused = false;
  endTimer = 0;
  settled = false;
  sound.ensure();
}

function settleSortie() {
  if (settled || !sortie) return;
  settled = true;
  result = sortie.score();
  career.credits += result.total;
  career.sortiesFlown++;
  career.hours += sortie.time / 360;
  career.ringsTotal += sortie.ringsHit;
  if (sortie.phase === 'landed') {
    career.landings++;
    const prev = career.done[sortie.def.id];
    if (!prev || sortie.grade < prev) career.done[sortie.def.id] = sortie.grade;
    if (sortie.def.id >= career.unlocked && career.unlocked < 9) career.unlocked = sortie.def.id + 1;
    awardFeat('First delivery');
    if (sortie.grade === 'A') awardFeat('Greased it (A landing)');
    if (sortie.diverted) awardFeat('Diverted & delivered');
    if (sortie.pushedOn) awardFeat('Storm dodger');
    if (sortie.night) awardFeat('Night owl');
    if (sortie.fuel < 15) awardFeat('Fuel miser (land <15%)');
    if (sortie.def.kind === 'rescue') awardFeat('Fever run hero');
    if (sortie.def.id === 9) { awardFeat('Monsoon veteran'); awardFeat('Three fronts beaten'); awardFeat('Postmaster of Sulu'); }
    if (Object.keys(career.fieldsVisited).length >= 6) awardFeat('Cay hopper (all 6 fields)');
    if (career.ringsTotal >= 25) awardFeat('Ring master (25 rings)');
    const totalDamage = Object.values(sortie.damage).reduce((a, b) => a + b, 0);
    if (totalDamage === 0) awardFeat('No scratch season');
    if (sortie.damage.prop > 0) awardFeat('Bird strike survivor');
    if (sortie.fuel <= 0) awardFeat('Dead-stick landing');
    if (sortie.ringsHit === sortie.rings.length && sortie.rings.length >= 5) awardFeat('Full mailbag');
  }
  career.log.push(
    `Sortie ${sortie.def.id} ${sortie.def.name}: ${sortie.phase === 'landed' ? 'delivered, grade ' + sortie.grade : 'down'} · +${result.total} cr`);
  save();
  if (sortie.phase === 'landed') sound.fanfare();
  screen = 'debrief';
}

function handleAction(id) {
  sound.ensure();
  if (id === 'campaign') screen = 'campaign';
  else if (id === 'title') screen = 'title';
  else if (id === 'hangar') screen = 'hangar';
  else if (id === 'log') screen = 'log';
  else if (id === 'help') screen = 'help';
  else if (id.startsWith('sortie:')) { selected = Number(id.slice(7)); sound.blip(660, 0.08); }
  else if (id === 'brief') {
    const def = SORTIES[selected];
    const d = distKm(fieldById(def.from), fieldById(def.to));
    fuelLoad = Math.min(fuelCapacity(career), Math.max(40, Math.round(d * 0.85)));
    screen = 'brief';
  }
  else if (id === 'fuel-') fuelLoad = Math.max(20, fuelLoad - 10);
  else if (id === 'fuel+') fuelLoad = Math.min(fuelCapacity(career), fuelLoad + 10);
  else if (id === 'fuelmax') fuelLoad = fuelCapacity(career);
  else if (id === 'launch') startSortie();
  else if (id === 'retry') { screen = 'brief'; }
  else if (id === 'reset') { career = newCareer(); selected = 0; save(); screen = 'title'; }
  else if (id.startsWith('buy:')) {
    const refit = REFITS.find(r => r.id === id.slice(4));
    if (refit && career.credits >= refit.cost && !career.refits[refit.id]) {
      career.credits -= refit.cost;
      career.refits[refit.id] = true;
      career.log.push(`Refit fitted: ${refit.name} (−${refit.cost} cr)`);
      save();
      sound.fanfare();
    }
  }
}

cv.addEventListener('click', e => {
  const rect = cv.getBoundingClientRect();
  const x = (e.clientX - rect.left) * cv.width / rect.width;
  const y = (e.clientY - rect.top) * cv.height / rect.height;
  const hit = clickables.find(c => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
  if (hit) handleAction(hit.id);
});

cv.addEventListener('mousedown', e => { mouseSteer = { x: e.clientX, y: e.clientY }; sound.ensure(); });
window.addEventListener('mouseup', () => { mouseSteer = null; });
cv.addEventListener('mousemove', e => {
  if (!mouseSteer || screen !== 'flight' || !sortie) return;
  const dx = e.clientX - mouseSteer.x, dy = e.clientY - mouseSteer.y;
  sortie.bank = Math.max(-1, Math.min(1, dx / 160));
  sortie.pitch = Math.max(-1, Math.min(1, -dy / 160));
});

window.addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
  sound.ensure();
  if (e.key.toLowerCase() === 'm') sound.toggleMute();
  if (screen === 'flight' && sortie) {
    const k = e.key.toLowerCase();
    if (k === 'f') { sortie.flaps = sortie.flaps ? 0 : 1; sortie.say(sortie.flaps ? 'Flaps down.' : 'Flaps up.', 2); }
    if (k === 'b') sortie.brake = !sortie.brake;
    if (k === ' ') sortie.tryDrop(sound);
    if (k === '1') sortie.resolveDecision('push');
    if (k === '2') sortie.resolveDecision('divert');
    if (k === 'p') paused = !paused;
    if (k === 'r' && career.refits.spares && !sortie.repaired) {
      sortie.repaired = true;
      for (const p of Object.keys(sortie.damage)) sortie.damage[p] = Math.max(0, sortie.damage[p] - 45);
      sortie.say('Spares crate opened — patched her up in the air.', 4);
      sound.radio();
    }
    if (k === 'escape') { screen = 'campaign'; sound.stopFlight(); }
  } else if (e.key === 'Enter' && screen === 'title') handleAction('campaign');
  else if (e.key === 'Escape') screen = 'title';
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

function readInput() {
  return {
    throttleUp: keys['w'] || keys['shift'],
    throttleDown: keys['s'] || keys['control'],
    pitchUp: keys['arrowup'],
    pitchDown: keys['arrowdown'],
    left: keys['arrowleft'] || keys['a'],
    right: keys['arrowright'] || keys['d'],
    rudder: (keys['q'] ? -1 : 0) + (keys['e'] ? 1 : 0),
  };
}

// ---- screenshot staging (real renders of the game's own screens) ----
function stageShot(name) {
  if (name === 'title') { screen = 'title'; return; }
  if (name === 'flight' || name === 'storm') {
    career.refits = { radar: true, engine1: true, gear: true };
    selected = name === 'flight' ? 1 : 8;
    fuelLoad = 90;
    startSortie();
    const b = fieldById(sortie.def.to);
    sortie.rings.forEach((r, i) => { if (i < 2) { r.hit = true; sortie.ringsHit++; } });
    const ring = sortie.rings[2];
    const back = name === 'flight' ? 6.5 : 11;
    const hdgRad = Math.atan2(b.x - ring.x, b.y - ring.y);
    sortie.x = ring.x - Math.sin(hdgRad) * back;
    sortie.y = ring.y - Math.cos(hdgRad) * back;
    sortie.alt = ring.alt + 120;
    sortie.speed = 122; sortie.throttle = 0.78;
    sortie.heading = hdgRad * 180 / Math.PI;
    sortie.onGround = false; sortie.phase = 'fly';
    sortie.bank = name === 'flight' ? 0.3 : -0.2;
    if (name === 'storm') {
      sortie.front.x = sortie.x + Math.sin(sortie.heading * Math.PI / 180) * 19;
      sortie.front.y = sortie.y + Math.cos(sortie.heading * Math.PI / 180) * 19;
      sortie.damage.wing = 18; sortie.damage.radio = 26;
      sortie.say('Front dead ahead — Jolo is closing. 1 push on, 2 divert.', 99);
    } else {
      sortie.say('Ring ahead over the Simunul channel — crosswind on final.', 99);
    }
    screen = 'flight';
    return;
  }
  if (name === 'log') {
    career.credits = 840; career.unlocked = 7; career.landings = 8;
    career.ringsTotal = 31; career.hours = 6.4;
    career.done = { 1: 'A', 2: 'B', 3: 'A', 4: 'B', 5: 'C', 6: 'B' };
    career.feats = {
      'First delivery': true, 'Ring master (25 rings)': true, 'Greased it (A landing)': true,
      'Storm dodger': true, 'Fever run hero': true, 'Night owl': true,
      'Diverted & delivered': true, 'Fuel miser (land <15%)': true,
    };
    career.log = [
      'Sortie 3 Cay Drop: delivered, grade A · +342 cr',
      'Refit fitted: Storm radar (−220 cr)',
      'Sortie 4 Reef Fever: delivered, grade B · +418 cr',
      '★ Feat: Fever run hero',
      'Sortie 6 First Front: delivered, grade B · +512 cr',
      '★ Feat: Storm dodger',
    ];
    screen = 'log';
  }
}
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  clickables = [];

  if (screen === 'title') clickables = drawTitle(ctx, career, t);
  else if (screen === 'campaign') clickables = drawCampaign(ctx, career, selected, t);
  else if (screen === 'brief') clickables = drawBrief(ctx, career, SORTIES[selected], fuelLoad, t);
  else if (screen === 'hangar') clickables = drawHangar(ctx, career, t);
  else if (screen === 'log') clickables = drawLog(ctx, career, t);
  else if (screen === 'help') clickables = drawHelp(ctx, t);
  else if (screen === 'debrief') clickables = drawDebrief(ctx, sortie, result, career, t);
  else if (screen === 'flight' && sortie) {
    if (!paused && !shot) {
      sortie.update(dt, readInput(), sound);
      if ((sortie.phase === 'landed' || sortie.phase === 'crashed')) {
        endTimer += dt;
        if (sortie.speed < 6 || endTimer > 3.2) { sound.stopFlight(); settleSortie(); }
      }
    }
    drawFlight(ctx, sortie, career, t);
    if (paused) {
      ctx.fillStyle = 'rgba(10,20,27,.55)'; ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = '#f3e9d2'; ctx.font = '44px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED — P to resume · ESC to abandon sortie', 640, 360);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
