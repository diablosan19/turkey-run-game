// The game's rules and state, with no drawing and no browser in it: a
// side-scrolling escape — the turkey runs right, the world scrolls left, the
// farmer closes in on every stumble and falls back on every clean stretch.
// Obstacles, collectibles, power-ups, zones, checkpoints, combos and particles
// all live here. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react (and play sounds) without the world
// knowing about screens. Nothing here allocates after createWorld returns.
import { FARMER, FIELD, GOAL_M, LIVES, PLAYER, PX_PER_M, SCORE, SPEED, ZONES } from './config.js';

export const KIND_OVEN = 'oven';
export const KIND_KNIFE = 'knife';
export const KIND_FENCE = 'fence';
export const KIND_HAY = 'hay';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_PUDDLE = 'puddle';
export const KIND_CORN = 'corn';
export const KIND_FEATHER = 'feather';
export const KIND_PIE = 'pie';
export const KIND_SAUCE = 'sauce';
export const KIND_SHIELD = 'shield';
export const KIND_GOLD = 'gold';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_CHECKPOINT = 16;
export const EVENT_STUMBLE = 32;
export const EVENT_POWER = 64;
export const EVENT_NEAR_MISS = 128;
export const EVENT_SLIP = 256;

const GROUND_KINDS = [KIND_OVEN, KIND_FENCE, KIND_HAY, KIND_PUMPKIN];
const POOL_SIZE = 96;
const PARTICLE_POOL = 160;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Size and rest height of each kind, in logical pixels, above the ground line. */
function kindBox(kind) {
  switch (kind) {
    case KIND_OVEN: return { w: 92, h: 112 };
    case KIND_KNIFE: return { w: 30, h: 86 };
    case KIND_FENCE: return { w: 72, h: 62 };
    case KIND_HAY: return { w: 86, h: 66 };
    case KIND_PUMPKIN: return { w: 58, h: 42 };
    case KIND_PUDDLE: return { w: 116, h: 14 };
    case KIND_CORN: return { w: 30, h: 30 };
    case KIND_FEATHER: return { w: 28, h: 28 };
    case KIND_PIE: return { w: 38, h: 30 };
    case KIND_SAUCE: return { w: 34, h: 42 };
    case KIND_SHIELD: return { w: 38, h: 38 };
    case KIND_GOLD: return { w: 32, h: 32 };
    default: return { w: 30, h: 30 };
  }
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x, y: FIELD.groundY - PLAYER.h, width: PLAYER.w, height: PLAYER.h,
    vy: 0, grounded: true, jumps: 0, sliding: false, invulnerable: 0, runPhase: 0,
  };
  const entities = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    entities.push({ active: false, kind: KIND_CORN, x: 0, y: 0, width: 0, height: 0, phase: 0, passed: false });
  }
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#ffffff', kind: 'dot' });
  }
  const state = {
    player, entities, particles,
    score: 0, lives: LIVES, distance: 0, scrollX: 0, speed: SPEED.base,
    farmerGap: FARMER.startGap, elapsed: 0, dustTimer: 0, leafTimer: 0,
    lastSpawnScroll: 0, nextGap: 520,
    combo: 0, comboTimer: 0, mult: 1, multTimer: 0, boostTimer: 0, shield: false,
    zoneIndex: 0, nextCheckpoint: 0, banner: '', bannerTimer: 0,
    corn: 0, feathers: 0, pies: 0, nearMisses: 0, hits: 0,
    over: false, escaped: false,
  };

  function freeEntity() {
    for (let i = 0; i < entities.length; i += 1) if (!entities[i].active) return entities[i];
    return null;
  }

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function burst(x, y, count, color, kind, spread, up) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (!p) return;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = (random() - 0.5) * spread;
      p.vy = -random() * up;
      p.life = 0;
      p.max = 0.5 + random() * 0.7;
      p.size = 3 + random() * 5;
      p.color = color;
      p.kind = kind;
    }
  }

  function zoneOf(distance) {
    for (let i = 0; i < ZONES.length; i += 1) {
      if (distance < ZONES[i].until) return i;
    }
    return ZONES.length - 1;
  }

  function reset() {
    player.y = FIELD.groundY - PLAYER.h;
    player.vy = 0;
    player.grounded = true;
    player.jumps = 0;
    player.sliding = false;
    player.invulnerable = 0;
    player.runPhase = 0;
    player.height = PLAYER.h;
    for (const e of entities) e.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.scrollX = 0;
    state.speed = SPEED.base;
    state.farmerGap = FARMER.startGap;
    state.elapsed = 0;
    state.lastSpawnScroll = 0;
    state.nextGap = 520;
    state.dustTimer = 0;
    state.leafTimer = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.mult = 1;
    state.multTimer = 0;
    state.boostTimer = 0;
    state.shield = false;
    state.zoneIndex = 0;
    state.nextCheckpoint = 0;
    state.banner = '';
    state.bannerTimer = 0;
    state.corn = 0;
    state.feathers = 0;
    state.pies = 0;
    state.nearMisses = 0;
    state.hits = 0;
    state.over = false;
    state.escaped = false;
  }

  function spawnAt(kind, x, yOffset) {
    const e = freeEntity();
    if (!e) return;
    const box = kindBox(kind);
    e.active = true;
    e.kind = kind;
    e.width = box.w;
    e.height = box.h;
    e.x = x;
    e.y = FIELD.groundY - box.h - (yOffset || 0);
    e.phase = random() * Math.PI * 2;
    e.passed = false;
  }

  /** One spawn wave: an obstacle, sometimes a collectible arc above it. */
  function spawnWave() {
    const roll = random();
    const zone = ZONES[state.zoneIndex].tag;
    let kind = KIND_FENCE;
    if (roll < 0.2) kind = KIND_OVEN;
    else if (roll < 0.36) kind = KIND_KNIFE;
    else if (roll < 0.52) kind = KIND_FENCE;
    else if (roll < 0.66) kind = KIND_HAY;
    else if (roll < 0.78) kind = KIND_PUMPKIN;
    else if (roll < 0.88) kind = KIND_PUDDLE;
    else kind = zone === 'cornfield' ? KIND_CORN : KIND_FENCE;
    const x = FIELD.width + 40 + random() * 120;
    spawnAt(kind, x, kind === KIND_KNIFE ? 130 : 0);
    // A corn arc over low obstacles rewards the jump that clears them.
    if (GROUND_KINDS.includes(kind) && random() < 0.55) {
      for (let i = 0; i < 3; i += 1) spawnAt(KIND_CORN, x + 10 + i * 44, 120);
    } else if (random() < 0.3) {
      spawnAt(KIND_FEATHER, x + 60, 150);
    }
    // Rare treats and power-ups, never on top of an obstacle.
    const treat = random();
    if (treat < 0.05) spawnAt(KIND_PIE, x + 220, 0);
    else if (treat < 0.09) spawnAt(KIND_SAUCE, x + 220, 0);
    else if (treat < 0.13) spawnAt(KIND_SHIELD, x + 220, 40);
    else if (treat < 0.17) spawnAt(KIND_GOLD, x + 220, 120);
    else if (treat < 0.3) spawnAt(KIND_CORN, x + 220, 0);
  }

  function currentSpeed() {
    const ramp = Math.min(SPEED.cap, SPEED.base + state.distance * SPEED.perMetre);
    return state.boostTimer > 0 ? ramp + SPEED.sauceBonus : ramp;
  }

  function scoreGain(base) {
    return base * state.mult;
  }

  function bumpCombo() {
    state.combo = Math.min(9, state.combo + 1);
    state.comboTimer = 3;
  }

  /**
   * One fixed step. `input` is { jump: bool (edge), slide: bool (held) }.
   * With `harmless` set (the title screen's backdrop) things scroll and fall
   * but nothing touches the player and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.speed = currentSpeed();

    // --- player physics: run, jump, double jump, slide ---
    player.sliding = !!input.slide && player.grounded;
    player.height = player.sliding ? PLAYER.slideH : PLAYER.h;
    if (input.jump && !player.sliding) {
      if (player.grounded) {
        player.vy = -PLAYER.jumpV;
        player.grounded = false;
        player.jumps = 1;
        burst(player.x + 20, FIELD.groundY, 5, '#cbb98f', 'dot', 120, 60);
      } else if (player.jumps < 2) {
        player.vy = -PLAYER.doubleV;
        player.jumps = 2;
        burst(player.x + 30, player.y + player.height, 8, '#ffffff', 'feather', 160, 90);
      }
    }
    if (!player.grounded) {
      player.vy += PLAYER.gravity * dt;
      player.y += player.vy * dt;
      if (player.y >= FIELD.groundY - player.height) {
        player.y = FIELD.groundY - player.height;
        player.vy = 0;
        player.grounded = true;
        player.jumps = 0;
      }
    }
    player.runPhase += dt * (state.speed / 40);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // --- world scroll, distance, score for ground covered ---
    const moved = state.speed * dt;
    state.scrollX += moved;
    if (!harmless) {
      state.distance += moved / PX_PER_M;
      state.score += (moved / PX_PER_M) * SCORE.perMetre;
    }

    // --- farmer chase: clean running opens the gap, stumbles close it ---
    if (!harmless) {
      state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.cleanGain * dt - FARMER.drift * dt);
      if (state.farmerGap <= 0) {
        state.over = true;
        state.escaped = false;
        return EVENT_OVER;
      }
    }

    // --- timers: combo, power-ups, banner ---
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.multTimer > 0) {
      state.multTimer -= dt;
      if (state.multTimer <= 0) state.mult = 1;
    }
    if (state.boostTimer > 0) state.boostTimer -= dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    // --- checkpoints and zones ---
    if (!harmless) {
      const marks = [250, 500, 750];
      if (state.nextCheckpoint < marks.length && state.distance >= marks[state.nextCheckpoint]) {
        state.nextCheckpoint += 1;
        state.zoneIndex = zoneOf(state.distance);
        state.score += SCORE.checkpoint;
        state.banner = `CHECKPOINT — ${ZONES[state.zoneIndex].name}`;
        state.bannerTimer = 2.5;
        events |= EVENT_CHECKPOINT;
      }
      state.zoneIndex = zoneOf(state.distance);
    }

    // --- spawning: waves are spaced in DISTANCE, not time, so the pixel
    // gap between hazards stays clearable at any speed: a jump's flight
    // always fits between two waves. ---
    if (state.scrollX - state.lastSpawnScroll >= state.nextGap) {
      spawnWave();
      state.lastSpawnScroll = state.scrollX;
      state.nextGap = 460 + random() * 220;
    }

    // --- ambient particles: dust at the turkey's feet, drifting leaves ---
    state.dustTimer -= dt;
    if (state.dustTimer <= 0 && player.grounded) {
      const p = freeParticle();
      if (p) {
        p.active = true;
        p.x = player.x + 8;
        p.y = FIELD.groundY - 4;
        p.vx = -state.speed * 0.35;
        p.vy = -20 - random() * 30;
        p.life = 0;
        p.max = 0.5;
        p.size = 3 + random() * 3;
        p.color = '#cbb98f';
        p.kind = 'dot';
      }
      state.dustTimer = 0.12;
    }
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      const p = freeParticle();
      if (p) {
        p.active = true;
        p.x = FIELD.width + 10;
        p.y = 60 + random() * 260;
        p.vx = -(60 + random() * 80);
        p.vy = 30 + random() * 40;
        p.life = 0;
        p.max = 4;
        p.size = 5 + random() * 5;
        p.color = ['#d2691e', '#e8a33c', '#a83226', '#c97b2d'][Math.floor(random() * 4)];
        p.kind = 'leaf';
      }
      state.leafTimer = 0.7 + random() * 1.2;
    }

    // --- entities: scroll, swing, collide, pass ---
    // The turkey's hitbox is inset from its drawn body: a graze of a few
    // pixels is a near-miss, not a hit. That is what makes jumps feel fair.
    const hitbox = {
      x: player.x + 10, y: player.y + 8,
      width: player.width - 20, height: player.height - 8,
    };
    for (let i = 0; i < entities.length; i += 1) {
      const e = entities[i];
      if (!e.active) continue;
      e.x -= moved;
      if (e.kind === KIND_KNIFE) {
        // The blade swings on its hook: its hitbox bobs up and down.
        const swing = Math.sin(state.elapsed * 3 + e.phase);
        e.y = FIELD.groundY - 86 - 130 + swing * 46;
      }
      if (e.x + e.width < -40) {
        e.active = false;
        continue;
      }
      // Near-miss: a ground obstacle slips past the turkey untouched.
      if (!e.passed && e.x + e.width < player.x) {
        e.passed = true;
        if (!harmless && GROUND_KINDS.includes(e.kind)) {
          const verticalGap = Math.abs((player.y + player.height) - (e.y + e.height));
          if (verticalGap < 90) {
            state.nearMisses += 1;
            bumpCombo();
            state.score += scoreGain(SCORE.nearMiss);
            events |= EVENT_NEAR_MISS;
          }
        }
      }
      if (harmless || !overlaps(e, hitbox)) continue;
      if (e.kind === KIND_CORN) {
        e.active = false;
        state.corn += 1;
        bumpCombo();
        state.score += scoreGain(SCORE.corn);
        burst(e.x + 15, e.y + 15, 6, '#f2c94c', 'dot', 140, 120);
        events |= EVENT_PICKUP;
      } else if (e.kind === KIND_FEATHER) {
        e.active = false;
        state.feathers += 1;
        bumpCombo();
        state.score += scoreGain(SCORE.feather);
        burst(e.x + 14, e.y + 14, 8, '#ffffff', 'feather', 160, 140);
        events |= EVENT_PICKUP;
      } else if (e.kind === KIND_PIE) {
        e.active = false;
        state.pies += 1;
        state.lives = Math.min(4, state.lives + 1);
        state.score += scoreGain(SCORE.pie);
        burst(e.x + 19, e.y + 15, 10, '#e8a33c', 'dot', 160, 140);
        events |= EVENT_PICKUP;
      } else if (e.kind === KIND_SAUCE) {
        e.active = false;
        state.boostTimer = SPEED.sauceSeconds;
        state.banner = 'HOT SAUCE! SPEED BURST';
        state.bannerTimer = 1.6;
        events |= EVENT_POWER;
      } else if (e.kind === KIND_SHIELD) {
        e.active = false;
        state.shield = true;
        state.banner = 'APRON SHIELD — ONE FREE HIT';
        state.bannerTimer = 1.6;
        events |= EVENT_POWER;
      } else if (e.kind === KIND_GOLD) {
        e.active = false;
        state.mult = 2;
        state.multTimer = 8;
        state.banner = 'GOLDEN CORN — 2x SCORE!';
        state.bannerTimer = 1.6;
        events |= EVENT_POWER;
      } else if (e.kind === KIND_PUDDLE) {
        e.active = false;
        state.farmerGap = Math.max(1, state.farmerGap - FARMER.slipLoss);
        state.combo = 0;
        events |= EVENT_SLIP;
      } else if (player.invulnerable === 0) {
        // Oven, knife, fence, hay bale, pumpkin: a real hit.
        e.active = false;
        if (state.shield) {
          state.shield = false;
          state.banner = 'SHIELD ABSORBED THE HIT!';
          state.bannerTimer = 1.4;
          burst(player.x + 33, player.y + 20, 12, '#9fd8ff', 'dot', 200, 160);
          events |= EVENT_POWER;
        } else {
          state.lives -= 1;
          state.hits += 1;
          state.farmerGap = Math.max(0, state.farmerGap - FARMER.hitLoss);
          state.combo = 0;
          player.invulnerable = PLAYER.invuln;
          burst(player.x + 33, player.y + 20, 14, '#ffffff', 'feather', 220, 200);
          events |= EVENT_HIT;
          if (state.lives <= 0 || state.farmerGap <= 0) {
            state.over = true;
            state.escaped = false;
            return events | EVENT_OVER;
          }
        }
      }
    }

    // --- particles age and drift ---
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.max) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.kind === 'leaf' ? 12 * dt : 260 * dt;
      p.vx *= 1 - 0.4 * dt;
    }

    // --- freedom: the far side of the forest ---
    if (!harmless && state.distance >= GOAL_M) {
      state.over = true;
      state.escaped = true;
      state.score += SCORE.escape;
      return events | EVENT_OVER | EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
