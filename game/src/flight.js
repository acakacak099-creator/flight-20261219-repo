// flight.js — the aeroplane: a 1930s mailplane with throttle discipline,
// part-by-part damage, fuel that turns sorties into decisions, and weather
// fronts that close fields and force land-or-divert calls.

import { AIRFIELDS, PARTS, bearingDeg, distKm, fieldById, terrainFt } from './world.js';

export function newCareer() {
  return {
    credits: 260, unlocked: 1, done: {}, refits: {}, feats: {},
    log: [], hours: 0, landings: 0, ringsTotal: 0, fieldsVisited: {},
    season: 1, sortiesFlown: 0,
  };
}

export function refitPower(career) {
  let p = 1;
  if (career.refits.engine1) p += 0.12;
  if (career.refits.engine2) p += 0.22;
  if (career.refits.prop) p += 0.05;
  return p;
}

export function fuelCapacity(career) { return career.refits.tanks ? 145 : 100; }

export class Sortie {
  constructor(sortie, career, fuelLoad) {
    this.def = sortie;
    this.career = career;
    const from = fieldById(sortie.from);
    this.dest = fieldById(sortie.to);
    this.home = from;
    this.x = from.x; this.y = from.y;
    this.alt = from.elev; this.heading = from.rwy;
    this.speed = 0; this.throttle = 0; this.pitch = 0; this.bank = 0;
    this.vsi = 0; this.onGround = true; this.flaps = 0; this.brake = false;
    this.fuel = fuelLoad; this.fuelCap = fuelCapacity(career);
    this.damage = {}; for (const p of PARTS) this.damage[p] = 0;
    this.time = 0; this.phase = 'takeoff'; // takeoff|fly|drop|pickup|return|landed|crashed
    this.message = 'Throttle up (W) and roll down the strip.';
    this.messageT = 6;
    this.decision = null; this.diverted = false; this.pushedOn = false;
    this.dropped = false; this.pickedUp = false; this.repaired = false;
    this.grade = null; this.birdT = 14 + Math.random() * 20;
    this.windDir = 40 + sortie.id * 23 % 200;
    this.windKt = 6 + sortie.id * 2 + (sortie.storm ? 10 : 0);
    this.night = !!sortie.night;
    this.front = sortie.storm
      ? { x: this.dest.x + 55, y: this.dest.y + 30, r: 34, vx: -0.55, vy: -0.3, strength: sortie.storm }
      : (sortie.kind === 'stormrun'
        ? { x: (from.x + this.dest.x) / 2 + 40, y: (from.y + this.dest.y) / 2 + 26, r: 30, vx: -0.5, vy: -0.28, strength: 1 }
        : null);
    this.rings = this.makeRings(sortie);
    this.ringsHit = 0;
    this.closedWarned = false;
    this.events = [];
  }

  makeRings(sortie) {
    const a = fieldById(sortie.from), b = fieldById(sortie.to);
    const rings = [];
    const n = sortie.rings || 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / (n + 1);
      const bend = Math.sin(t * Math.PI) * 9 * (i % 2 ? 1 : -1);
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      rings.push({
        x: a.x + dx * t - dy / len * bend,
        y: a.y + dy * t + dx / len * bend,
        alt: 1400 + (i % 3) * 700,
        hit: false,
      });
    }
    return rings;
  }

  target() {
    if (this.phase === 'return') return this.home;
    const next = this.rings.find(r => !r.hit);
    if (next && this.phase === 'fly') return next;
    return this.dest;
  }

  rainHere() {
    if (!this.front) return 0;
    const d = Math.hypot(this.x - this.front.x, this.y - this.front.y);
    return Math.max(0, Math.min(1, 1 - d / this.front.r));
  }

  fieldClosed(f) {
    if (!this.front) return false;
    return Math.hypot(f.x - this.front.x, f.y - this.front.y) < this.front.r * 0.72;
  }

  say(msg, secs = 5) { this.message = msg; this.messageT = secs; this.events.push(msg); }

  hurt(part, amount, why) {
    this.damage[part] = Math.min(100, this.damage[part] + amount);
    this.say(`${why} — ${part} damage ${Math.round(this.damage[part])}%`, 4);
  }

  update(dt, input, sound) {
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    if (this.front) { this.front.x += this.front.vx * dt; this.front.y += this.front.vy * dt; }

    const power = refitPower(this.career) * (1 - this.damage.engine / 160) * (1 - this.damage.prop / 220);
    if (input.throttleUp) this.throttle = Math.min(1, this.throttle + dt * 0.55);
    if (input.throttleDown) this.throttle = Math.max(0, this.throttle - dt * 0.7);
    if (this.fuel <= 0) this.throttle = 0;

    const stallKt = 52 - this.flaps * 9 - (this.career.refits.flaps ? 5 : 0);
    const targetSpeed = this.onGround
      ? this.throttle * 95 * power
      : 38 + this.throttle * 118 * power - Math.max(0, this.pitch) * 26 + this.flaps * -6;
    const accel = this.onGround ? 0.5 : 0.35;
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * accel);
    if (this.brake && this.onGround) this.speed = Math.max(0, this.speed - dt * 42);

    const turnRate = (this.onGround ? 26 : 30) * (this.speed > 30 ? 1 : this.speed / 30);
    if (input.left) { this.bank = Math.max(-1, this.bank - dt * 2.4); }
    else if (input.right) { this.bank = Math.min(1, this.bank + dt * 2.4); }
    else this.bank *= Math.max(0, 1 - dt * 1.8);
    this.heading = (this.heading + this.bank * turnRate * dt + (input.rudder || 0) * 9 * dt + 360) % 360;

    if (input.pitchUp) this.pitch = Math.min(1, this.pitch + dt * 1.7);
    else if (input.pitchDown) this.pitch = Math.max(-1, this.pitch - dt * 1.7);
    else this.pitch *= Math.max(0, 1 - dt * 1.1);

    const rain = this.rainHere();
    const turbulence = rain * (Math.sin(this.time * 7.3) + Math.sin(this.time * 13.1)) * 90;
    let climb = 0;
    if (!this.onGround) {
      const lift = Math.max(0, (this.speed - stallKt) / 55);
      climb = this.pitch * 1150 * lift * power + (this.throttle - 0.42) * 420 + turbulence;
      if (this.speed < stallKt) climb -= (stallKt - this.speed) * 34;
    }
    this.vsi = climb;
    this.alt += climb * dt / 60;

    const rad = this.heading * Math.PI / 180;
    const windRad = (this.windDir + 180) * Math.PI / 180;
    const windKmH = this.windKt * 1.852 * (1 + rain * 1.6);
    const groundKt = this.speed;
    this.x += (Math.sin(rad) * groundKt * 1.852 + Math.sin(windRad) * windKmH * (this.onGround ? 0 : 0.55)) * dt / 3600 * 6;
    this.y += (Math.cos(rad) * groundKt * 1.852 + Math.cos(windRad) * windKmH * (this.onGround ? 0 : 0.55)) * dt / 3600 * 6;
    // (time is compressed 6x so a 60 km leg is a few minutes of flying)

    if (this.throttle > 0.02 && this.fuel > 0) {
      this.fuel = Math.max(0, this.fuel - dt * (0.045 + this.throttle * 0.21) * (this.career.refits.prop ? 0.9 : 1));
    }

    const ground = Math.max(terrainFt(this.x, this.y), 0);
    const nearField = AIRFIELDS.map(f => ({ f, d: distKm(this, f) })).sort((a, b) => a.d - b.d)[0];

    if (this.onGround) {
      this.alt = Math.max(this.alt, nearField.d < 3 ? nearField.f.elev : ground);
      if (this.speed > stallKt + 8 && this.pitch > 0.25) {
        this.onGround = false;
        this.alt = Math.max(this.alt, ground + 28);
        this.phase = this.phase === 'takeoff' ? 'fly' : this.phase;
        this.say(this.pickedUp ? 'Airborne with the patient. Home to ' + this.home.name + '.' : 'Airborne. Rings and ' + this.dest.name + ' ahead.');
      }
    } else if (this.alt <= ground + 12 && this.vsi < 80) {
      this.touchdown(nearField, ground, sound);
    }

    // Rings
    for (const r of this.rings) {
      if (!r.hit && !this.onGround && Math.hypot(this.x - r.x, this.y - r.y) < 2.6 && Math.abs(this.alt - r.alt) < 650) {
        r.hit = true; this.ringsHit++;
        this.say(`Ring ${this.ringsHit}/${this.rings.length} — the divers wave below.`, 3.5);
        if (sound) sound.ring();
      }
    }

    // Hazards
    this.birdT -= dt;
    if (this.birdT < 0 && !this.onGround && this.alt < 2600) {
      this.birdT = 40 + Math.random() * 45;
      if (Math.random() < 0.4) { this.hurt('prop', 5 + Math.random() * 6, 'Bird strike!'); if (sound) sound.thud(); }
      else this.say('Gulls scatter off the nose — close one.', 3);
    }
    if (rain > 0.55 && Math.random() < dt * 0.05) {
      this.hurt('radio', 14, 'Lightning crackles over the airframe');
      if (sound) sound.thunder();
    }
    if (this.damage.wing > 55 && Math.random() < dt * 0.2) this.bank += (Math.random() - 0.5) * 0.5;

    // Decision: destination closing or fuel critical
    const destField = this.phase === 'return' ? this.home : this.dest;
    if (!this.decision && !this.onGround && this.front && this.fieldClosed(destField) && !this.closedWarned) {
      this.closedWarned = true;
      this.decision = { kind: 'closed', field: destField };
      if (sound) sound.radio();
    }
    if (!this.decision && !this.onGround && this.fuel < 12 && this.fuel > 0 && distKm(this, destField) > 26) {
      this.decision = { kind: 'fuel', field: destField };
      if (sound) sound.radio();
    }

    if (sound) sound.setFlight(this.throttle, this.speed, rain);
    return this.phase;
  }

  touchdown(nearField, ground, sound) {
    const sink = -this.vsi;
    const onStrip = nearField.d < 2.4;
    const align = Math.abs(((this.heading - nearField.f.rwy + 540) % 360) - 180);
    const aligned = align > 150 || align < 30;
    this.onGround = true;
    this.alt = onStrip ? nearField.f.elev : ground;
    const forgiving = this.career.refits.gear ? 1.7 : 1;
    if (!onStrip && ground < 30) {
      // Ditching in the sea
      const hullSave = this.career.refits.hull ? 0.45 : 1;
      if (sink < 520 * forgiving && this.speed < 78) {
        this.hurt('hull', 26 * hullSave, 'Ditched in the swell — she floats');
        this.phase = 'landed'; this.grade = 'D';
        this.say('Down in the sea, mail held high. A banca is already rowing out.');
      } else this.crash('She cartwheeled in the swell.');
      return;
    }
    if (sink > 950 * forgiving || this.speed > 112 || Math.abs(this.bank) > 0.75) {
      this.crash(onStrip ? 'Gear folded on arrival.' : 'Struck the hillside.');
      if (sound) sound.thud();
      return;
    }
    if (sink > 560 * forgiving) this.hurt('gear', 22, 'Heavy arrival');
    else if (sink > 380) this.hurt('gear', 7, 'Firm arrival');
    if (!aligned && onStrip) this.hurt('wing', 8, 'Ground-looped off the strip edge');
    if (sound) sound.thud();

    const here = nearField.f;
    this.career.fieldsVisited[here.id] = true;
    if (this.def.kind === 'rescue' && here.id === this.dest.id && !this.pickedUp) {
      this.pickedUp = true; this.phase = 'return';
      this.say('Patient aboard, wrapped in sailcloth. Throttle up — home to ' + this.home.name + '.', 7);
      return;
    }
    const goal = this.phase === 'return' ? this.home : this.dest;
    if (here.id === goal.id) {
      this.phase = 'landed';
      this.grade = sink < 190 && aligned ? 'A' : sink < 360 ? 'B' : sink < 600 ? 'C' : 'D';
      this.say(`Down at ${here.name}. Landing grade ${this.grade}.`);
    } else {
      this.say(`Down at ${here.name} — not the destination. Refuel here is impossible; take off again when ready.`, 6);
      this.phase = 'fly';
    }
  }

  crash(why) {
    this.phase = 'crashed';
    this.grade = 'F';
    this.say(why + ' The mail, mostly, survives.');
    this.speed = 0; this.throttle = 0;
  }

  tryDrop(sound) {
    if (this.def.kind !== 'drop' || this.dropped || this.onGround) return false;
    const d = distKm(this, this.dest);
    const window = this.career.refits.hooks ? 5.2 : 3.4;
    if (d < window && this.alt > 500 && this.alt < 3200) {
      this.dropped = true;
      this.say('Cargo away — chute blooms over ' + this.dest.name + '. Now land her.', 5);
      if (sound) sound.radio();
      return true;
    }
    this.say(`Too far to drop — get within ${window.toFixed(0)} km of ${this.dest.name}, 500–3200 ft.`, 4);
    return false;
  }

  resolveDecision(choice) {
    if (!this.decision) return;
    if (choice === 'push') {
      this.pushedOn = true;
      this.say('Pushing on. The front can do its worst; the mail goes through.', 5);
    } else {
      this.diverted = true;
      const open = AIRFIELDS.filter(f => !this.fieldClosed(f) && f.id !== this.dest.id)
        .sort((a, b) => distKm(this, a) - distKm(this, b))[0];
      if (open) {
        this.say(`Diverting to ${open.name}. Land there, wait out the front, then finish the leg.`, 6);
        this.dest = open;
      }
    }
    this.decision = null;
  }

  objectivesMet() {
    const d = this.def;
    if (d.kind === 'drop' && !this.dropped) return false;
    if (d.kind === 'rescue' && !this.pickedUp) return false;
    return this.phase === 'landed';
  }

  score() {
    const ringBonus = this.ringsHit * 18;
    const gradeBonus = { A: 90, B: 55, C: 25, D: 5, F: 0 }[this.grade || 'F'];
    const damageCost = Math.round(PARTS.reduce((s, p) => s + this.damage[p], 0) * 0.55);
    const fuelBonus = Math.round(this.fuel * 0.4);
    const divertBonus = this.diverted ? 30 : 0;
    const pushBonus = this.pushedOn && this.phase === 'landed' ? 45 : 0;
    const base = this.objectivesMet() ? this.def.pay : Math.round(this.def.pay * 0.25);
    return { base, ringBonus, gradeBonus, damageCost, fuelBonus, divertBonus, pushBonus,
             total: Math.max(0, base + ringBonus + gradeBonus + fuelBonus + divertBonus + pushBonus - damageCost) };
  }
}

export { bearingDeg, distKm };
