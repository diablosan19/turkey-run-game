// The screenshot scenes behind ?shot=start|play|cornfield|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (jump the ground obstacles, slide under low knives,
// double-jump when still blocked), so the frame is what a real game looks like
// and the same seed always gives the same frame.
import { FIELD, GOAL_M, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_KNIFE, KIND_PUDDLE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 19;
const CORNFIELD_TARGET_M = 560;
const END_LIMIT_SECONDS = 120;
const SAMPLE = 1 / 30;
const JUMP_AHEAD = 230;
const SLIDE_AHEAD = 150;

const GROUND_BLOCKERS = new Set(['oven', 'fence', 'hay', 'pumpkin', 'puddle']);
const KNIFE_REST_Y = 402;

/**
 * Would a jump from the turkey's current state clip a swinging knife?
 * Simulates the jump arc (gravity, jump velocity) against every knife's
 * swing and approach for the flight's length: a knife only ever catches an
 * airborne turkey, so the pilot must know before leaving the ground.
 */
function jumpWouldHitKnife(state) {
  const player = state.player;
  const vy0 = player.grounded ? -PLAYER.jumpV : -PLAYER.doubleV;
  const speed = state.speed;
  const height = player.height;
  for (let t = SAMPLE; t <= 0.95; t += SAMPLE) {
    const y = player.y + vy0 * t + 0.5 * PLAYER.gravity * t * t;
    if (y >= FIELD.groundY - height) break; // landed: the flight is over
    for (const e of state.entities) {
      if (!e.active || e.kind !== KIND_KNIFE) continue;
      const kx = e.x - speed * t;
      if (kx + e.width < player.x || kx > player.x + player.width) continue;
      const ky = KNIFE_REST_Y + Math.sin((state.elapsed + t) * 3 + e.phase) * 46;
      if (ky < y + height && ky + e.height > y) return true;
    }
  }
  return false;
}

/** The nearest live hazard ahead of the turkey (obstacle or knife), or null.
 *  Collectibles are ignored: a corn cob in front of a fence must not hide it. */
function nearestAhead(state) {
  let best = null;
  for (const e of state.entities) {
    if (!e.active) continue;
    if (!GROUND_BLOCKERS.has(e.kind) && e.kind !== KIND_KNIFE) continue;
    const ahead = e.x - (state.player.x + state.player.width);
    if (ahead < -40 || ahead > 340) continue;
    if (!best || e.x < best.x) best = e;
  }
  return best;
}

/** The nearest live swinging knife ahead, or null. */
function nearestKnife(state) {
  let best = null;
  for (const e of state.entities) {
    if (!e.active || e.kind !== KIND_KNIFE) continue;
    const ahead = e.x - (state.player.x + state.player.width);
    if (ahead < -40 || ahead > 320) continue;
    if (!best || e.x < best.x) best = e;
  }
  return best;
}

/**
 * Jump ground obstacles, slide under low swinging knives, double-jump when
 * still blocked — and never jump into a knife's swing: if a knife is close
 * ahead, hold the jump until it has passed or slide under its low blade.
 */
function autopilot(state) {
  const player = state.player;
  if (emergencyDoubleJump(state) && !jumpWouldHitKnife(state)) {
    return { jump: true, slide: false };
  }
  const e = nearestAhead(state);
  const knife = nearestKnife(state);
  const knifeAhead = knife ? knife.x - (player.x + player.width) : Infinity;
  if (!e) return { jump: false, slide: false };
  const ahead = e.x - (player.x + player.width);
  if (e.kind === KIND_KNIFE) {
    // Blade low and close: slide under it instead of jumping into it.
    const bladeLow = e.y + e.height > FIELD.groundY - 120;
    if (bladeLow && ahead < SLIDE_AHEAD && player.grounded) return { jump: false, slide: true };
    return { jump: false, slide: false };
  }
  if (!GROUND_BLOCKERS.has(e.kind)) return { jump: false, slide: false };
  // A knife anywhere in the flight path: hold the jump until the swing is
  // safe, unless the obstacle is so close the jump is unavoidable.
  if (ahead > 80 && jumpWouldHitKnife(state)) {
    return { jump: false, slide: false };
  }
  if (ahead < JUMP_AHEAD && player.grounded) return { jump: true, slide: false };
  if (ahead < 150 && !player.grounded && player.jumps < 2 && !jumpWouldHitKnife(state)) {
    return { jump: true, slide: false };
  }
  return { jump: false, slide: false };
}

/**
 * Emergency double jump: the turkey is descending onto a ground obstacle
 * that is already passing underneath — one more jump lifts it clear.
 * Checked before the normal decision whenever the turkey is airborne.
 */
function emergencyDoubleJump(state) {
  const player = state.player;
  if (player.grounded || player.jumps >= 2 || player.vy <= 0) return false;
  for (const o of state.entities) {
    if (!o.active || !GROUND_BLOCKERS.has(o.kind)) continue;
    if (o.x + o.width > player.x - 10 && o.x < player.x + player.width + 40) return true;
  }
  return false;
}

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'cornfield' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { jump: false, slide: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'cornfield') {
    // Run until the cornfield stretch, then a few more seconds of it.
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (world.state.distance >= CORNFIELD_TARGET_M) break;
      if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
    }
    for (let i = 0; i < 3 / STEP; i += 1) {
      if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: Math.floor(world.state.distance) };
  }
  if (name === 'end') {
    // A clean escape: the pilot runs the whole 1000 m to freedom.
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
    }
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.distance) };
  }
  const limit = PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.distance) };
}
