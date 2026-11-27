// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Day slides into dusk as the run nears freedom;
// parallax layers (clouds, hills, zone scenery, ground) scroll at different
// rates; the turkey, the farmer, every obstacle and the HUD are flat canvas
// shapes. Text that holds a number is rebuilt only when the number changes.
import { FIELD, FONT, GOAL_M, LIVES, PALETTE, ZONES } from './config.js';
import { clamp, hash01, lerpColor } from './random.js';
import {
  KIND_CORN, KIND_FENCE, KIND_FEATHER, KIND_GOLD, KIND_HAY, KIND_KNIFE,
  KIND_OVEN, KIND_PIE, KIND_PUDDLE, KIND_PUMPKIN, KIND_SAUCE, KIND_SHIELD,
} from './world.js';
import { BUTTONS } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 660, top: 150, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distLabel = cachedLabel('');
  const bestLabel = cachedLabel('BEST ');
  const finalLabel = cachedLabel('SCORE ');
  const comboLabel = cachedLabel('COMBO x');
  const farmerLabel = cachedLabel('FARMER ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function heart(x, y, size, filled) {
    context.fillStyle = filled ? '#ff5a4d' : 'rgba(255,255,255,0.25)';
    context.beginPath();
    context.moveTo(x, y + size * 0.35);
    context.bezierCurveTo(x - size * 0.55, y - size * 0.25, x - size * 0.2, y - size * 0.7, x, y - size * 0.2);
    context.bezierCurveTo(x + size * 0.2, y - size * 0.7, x + size * 0.55, y - size * 0.25, x, y + size * 0.35);
    context.fill();
  }

  // ---------- sky, light and scenery ----------

  /** Day slides into dusk as distance grows: 0 = morning, 1 = freedom at dusk. */
  function skyColors(state) {
    const t = clamp(state.distance / GOAL_M, 0, 1);
    const top = t < 0.5
      ? lerpColor(PALETTE.skyDay[0], PALETTE.skyNoon[0], t * 2)
      : lerpColor(PALETTE.skyNoon[0], PALETTE.skyDusk[0], (t - 0.5) * 2);
    const bottom = t < 0.5
      ? lerpColor(PALETTE.skyDay[1], PALETTE.skyNoon[1], t * 2)
      : lerpColor(PALETTE.skyNoon[1], PALETTE.skyDusk[1], (t - 0.5) * 2);
    return { top, bottom, t };
  }

  function drawSky(state) {
    const sky = skyColors(state);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, sky.top);
    gradient.addColorStop(1, sky.bottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // The sun sinks toward the horizon as freedom nears; the moon rises after.
    const sunX = 1050 - sky.t * 300;
    const sunY = 110 + sky.t * 260;
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(sunX, sunY, 42, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 217, 77, 0.25)';
    context.beginPath();
    context.arc(sunX, sunY, 62, 0, Math.PI * 2);
    context.fill();
    if (sky.t > 0.7) {
      context.fillStyle = PALETTE.moon;
      context.beginPath();
      context.arc(180, 90, 26, 0, Math.PI * 2);
      context.fill();
    }
    // Clouds drift slowly, far away.
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 340 - state.scrollX * 0.12) % 1500 + 1500) % 1500 - 110;
      const cy = 60 + hash01(i * 7 + 1) * 130;
      context.fillStyle = PALETTE.cloud;
      context.beginPath();
      context.ellipse(cx, cy, 70, 20, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 6, 48, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHills(state) {
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      const h = 60 + hash01(Math.floor((x + state.scrollX * 0.25) / 80)) * 70;
      context.lineTo(x, FIELD.groundY - h);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 64) {
      const h = 26 + hash01(Math.floor((x + state.scrollX * 0.45) / 64) + 50) * 34;
      context.lineTo(x, FIELD.groundY - h);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  /** Zone scenery, mid-ground: scarecrow and fences, the red barn, corn rows, pines. */
  function drawZoneScenery(state) {
    const tag = ZONES[state.zoneIndex].tag;
    const off = state.scrollX * 0.6;
    if (tag === 'farmyard') {
      // Scarecrow, planted every ~900 px of world.
      const sx = 900 - (off % 900);
      context.strokeStyle = '#7a5a33';
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(sx, FIELD.groundY - 130);
      context.lineTo(sx, FIELD.groundY);
      context.moveTo(sx - 42, FIELD.groundY - 96);
      context.lineTo(sx + 42, FIELD.groundY - 96);
      context.stroke();
      context.fillStyle = '#c9a227';
      context.beginPath();
      context.arc(sx, FIELD.groundY - 142, 18, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#b3392e';
      context.fillRect(sx - 34, FIELD.groundY - 108, 68, 52);
      context.fillStyle = '#d9b96a';
      context.fillRect(sx - 30, FIELD.groundY - 166, 60, 10);
      // Fence rails along the ground.
      context.fillStyle = PALETTE.fence;
      for (let x = -((off * 1.4) % 120); x < FIELD.width; x += 120) {
        context.fillRect(x, FIELD.groundY - 44, 8, 44);
        context.fillRect(x, FIELD.groundY - 40, 120, 7);
        context.fillRect(x, FIELD.groundY - 20, 120, 7);
      }
    } else if (tag === 'barn') {
      const bx = 760 - (off % 1400);
      context.fillStyle = '#a83226';
      context.fillRect(bx, FIELD.groundY - 210, 260, 210);
      context.fillStyle = '#7e241b';
      context.beginPath();
      context.moveTo(bx - 16, FIELD.groundY - 210);
      context.lineTo(bx + 130, FIELD.groundY - 300);
      context.lineTo(bx + 276, FIELD.groundY - 210);
      context.closePath();
      context.fill();
      context.fillStyle = '#f4f1e8';
      context.fillRect(bx + 108, FIELD.groundY - 150, 44, 150);
      context.fillRect(bx + 96, FIELD.groundY - 150, 68, 12);
      context.fillStyle = '#ffd94d';
      context.fillRect(bx + 30, FIELD.groundY - 180, 34, 34);
      context.fillRect(bx + 196, FIELD.groundY - 180, 34, 34);
      // Hay bales parked by the barn.
      context.fillStyle = PALETTE.hay;
      context.beginPath();
      context.arc(bx + 320, FIELD.groundY - 24, 30, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(bx - 40, FIELD.groundY - 20, 22, 0, Math.PI * 2);
      context.fill();
    } else if (tag === 'cornfield') {
      for (let x = -((off) % 90); x < FIELD.width; x += 90) {
        const h = 150 + hash01(Math.floor((x + off) / 90)) * 70;
        context.strokeStyle = '#4e7d32';
        context.lineWidth = 7;
        context.beginPath();
        context.moveTo(x, FIELD.groundY);
        context.lineTo(x + 8, FIELD.groundY - h);
        context.stroke();
        context.fillStyle = '#6fa055';
        context.beginPath();
        context.ellipse(x + 2, FIELD.groundY - h * 0.55, 12, 34, -0.5, 0, Math.PI * 2);
        context.ellipse(x + 14, FIELD.groundY - h * 0.7, 12, 30, 0.5, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.corn;
        context.beginPath();
        context.ellipse(x + 8, FIELD.groundY - h * 0.62, 7, 18, 0, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      // Forest: tall pines, trunks and dark canopies.
      for (let x = -((off) % 110); x < FIELD.width; x += 110) {
        const h = 190 + hash01(Math.floor((x + off) / 110) + 90) * 90;
        context.fillStyle = '#5a4632';
        context.fillRect(x - 6, FIELD.groundY - 60, 12, 60);
        context.fillStyle = '#2e5d33';
        context.beginPath();
        context.moveTo(x - 44, FIELD.groundY - 50);
        context.lineTo(x, FIELD.groundY - h);
        context.lineTo(x + 44, FIELD.groundY - 50);
        context.closePath();
        context.fill();
        context.fillStyle = '#3a7040';
        context.beginPath();
        context.moveTo(x - 34, FIELD.groundY - 110);
        context.lineTo(x, FIELD.groundY - h * 0.8);
        context.lineTo(x + 34, FIELD.groundY - 110);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    // Dirt clods and tufts scroll with the world.
    for (let i = 0; i < 26; i += 1) {
      const wx = i * 97;
      const x = ((wx - state.scrollX) % 1400 + 1400) % 1400 - 60;
      context.fillStyle = i % 3 === 0 ? PALETTE.grass : PALETTE.groundTop;
      context.beginPath();
      context.ellipse(x, FIELD.groundY + 30 + hash01(i) * 60, 14, 5, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  // ---------- characters ----------

  function drawTurkey(player, state) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const legSwing = Math.sin(player.runPhase * 2) * (player.grounded ? 10 : 0);
    // Legs first, so the body covers their tops. On the ground they reach
    // the dirt; mid-jump they tuck up under the body instead of stretching.
    const legEnd = player.grounded ? FIELD.groundY + 2 : base + 12;
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx - 12, base - 6);
    context.lineTo(cx - 12 + legSwing, legEnd);
    context.moveTo(cx + 12, base - 6);
    context.lineTo(cx + 12 - legSwing, legEnd);
    context.stroke();
    // Tail fan, five feathers.
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI * (0.15 + i * 0.175);
      context.fillStyle = PALETTE.tail[i];
      context.beginPath();
      context.ellipse(
        cx - 26 + Math.cos(angle) * 26, base - 26 + Math.sin(angle) * 26,
        13, 24, angle + Math.PI / 2, 0, Math.PI * 2,
      );
      context.fill();
    }
    // Body, wing, head, wattle, beak, eye.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, base - 24, 34, 26, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx + 4, base - 20, 20, 13, -0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(cx + 26, base - 52, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(cx + 30, base - 40, 5, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(cx + 36, base - 56);
    context.lineTo(cx + 50, base - 50);
    context.lineTo(cx + 36, base - 46);
    context.closePath();
    context.fill();
    context.fillStyle = '#1c2436';
    context.beginPath();
    context.arc(cx + 30, base - 56, 2.5, 0, Math.PI * 2);
    context.fill();
    // Apron shield shimmer when the power-up is held.
    if (state.shield) {
      context.strokeStyle = 'rgba(159, 216, 255, 0.9)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(cx, base - 28, 52, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawFarmer(state) {
    const gap = state.farmerGap;
    const fx = state.player.x - gap - 58;
    if (fx < -90) return;
    const base = FIELD.groundY;
    const bob = Math.abs(Math.sin(state.elapsed * 9)) * 6;
    const y = base - bob;
    // Legs pumping.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    const swing = Math.sin(state.elapsed * 9) * 14;
    context.beginPath();
    context.moveTo(fx + 22, y - 52);
    context.lineTo(fx + 22 + swing, base + 2);
    context.moveTo(fx + 40, y - 52);
    context.lineTo(fx + 40 - swing, base + 2);
    context.stroke();
    // Overalls and red shirt.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(fx + 12, y - 58, 48, 58);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(fx + 10, y - 104, 52, 52);
    context.strokeStyle = '#7e1f16';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(fx + 10, y - 84);
    context.lineTo(fx + 62, y - 84);
    context.moveTo(fx + 10, y - 64);
    context.lineTo(fx + 62, y - 64);
    context.stroke();
    // Arms reaching forward.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 10;
    context.beginPath();
    context.moveTo(fx + 56, y - 96);
    context.lineTo(fx + 84, y - 78);
    context.moveTo(fx + 56, y - 84);
    context.lineTo(fx + 82, y - 66);
    context.stroke();
    // Head, beard, straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(fx + 36, y - 122, 17, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#8a6b45';
    context.beginPath();
    context.ellipse(fx + 38, y - 108, 13, 8, 0, 0, Math.PI);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(fx + 36, y - 134, 30, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(fx + 20, y - 152, 32, 20);
    // Angry brows.
    context.strokeStyle = '#3a2a1a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(fx + 44, y - 130);
    context.lineTo(fx + 52, y - 126);
    context.stroke();
  }

  // ---------- entities ----------

  function drawOven(e, state) {
    context.fillStyle = PALETTE.oven;
    context.fillRect(e.x, e.y, e.width, e.height);
    context.fillStyle = '#24262e';
    context.fillRect(e.x + 12, e.y + 18, e.width - 24, 56);
    // Fire licking out of the oven door.
    for (let i = 0; i < 3; i += 1) {
      const flick = Math.sin(state.elapsed * 11 + i * 2.1 + e.phase) * 6;
      context.fillStyle = PALETTE.ovenFire[i];
      context.beginPath();
      context.moveTo(e.x + 22 + i * 22, e.y + 74);
      context.lineTo(e.x + 32 + i * 22, e.y + 34 + flick);
      context.lineTo(e.x + 42 + i * 22, e.y + 74);
      context.closePath();
      context.fill();
    }
    context.fillStyle = '#c9ced6';
    context.fillRect(e.x + 8, e.y + 84, e.width - 16, 6);
    context.fillStyle = '#6b6f7a';
    context.fillRect(e.x + e.width / 2 - 4, e.y - 26, 8, 26);
  }

  function drawKnife(e, state) {
    const pivotX = e.x + e.width / 2;
    const pivotY = e.y - 14;
    const angle = Math.sin(state.elapsed * 3 + e.phase) * 0.45;
    context.save();
    context.translate(pivotX, pivotY);
    context.rotate(angle);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-7, 0, 14, 26);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-13, 26);
    context.lineTo(13, 26);
    context.lineTo(0, e.height + 14);
    context.closePath();
    context.fill();
    context.restore();
    context.fillStyle = '#3a2a1a';
    context.beginPath();
    context.arc(pivotX, pivotY, 6, 0, Math.PI * 2);
    context.fill();
    // Warning chevron above the swinging blade.
    context.fillStyle = PALETTE.danger;
    context.font = `700 22px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('!', pivotX, pivotY - 34);
  }

  function drawFence(e) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(e.x, e.y + 8, 6, e.height - 8);
    context.fillRect(e.x + e.width - 6, e.y + 8, 6, e.height - 8);
    context.fillRect(e.x, e.y + 6, e.width, 8);
    context.fillRect(e.x, e.y + 30, e.width, 8);
    context.beginPath();
    context.moveTo(e.x, e.y + 6);
    context.lineTo(e.x + e.width / 2, e.y - 12);
    context.lineTo(e.x + e.width, e.y + 6);
    context.closePath();
    context.fill();
  }

  function drawHay(e) {
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.arc(e.x + e.width / 2, e.y + e.height / 2, e.width / 2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b98a35';
    context.lineWidth = 3;
    for (let r = 10; r < e.width / 2; r += 11) {
      context.beginPath();
      context.arc(e.x + e.width / 2, e.y + e.height / 2, r, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawPumpkin(e) {
    context.fillStyle = PALETTE.pumpkin;
    context.beginPath();
    context.ellipse(e.x + e.width / 2, e.y + e.height / 2, e.width / 2, e.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b95c14';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(e.x + e.width / 2 - 12, e.y + 4);
    context.quadraticCurveTo(e.x + e.width / 2 - 16, e.y + e.height / 2, e.x + e.width / 2 - 12, e.y + e.height - 4);
    context.moveTo(e.x + e.width / 2 + 12, e.y + 4);
    context.quadraticCurveTo(e.x + e.width / 2 + 16, e.y + e.height / 2, e.x + e.width / 2 + 12, e.y + e.height - 4);
    context.stroke();
    context.fillStyle = '#4e7d32';
    context.fillRect(e.x + e.width / 2 - 3, e.y - 10, 6, 12);
  }

  function drawPuddle(e) {
    context.fillStyle = PALETTE.puddle;
    context.beginPath();
    context.ellipse(e.x + e.width / 2, e.y + e.height / 2, e.width / 2, e.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.55)';
    context.beginPath();
    context.ellipse(e.x + e.width / 2 - 18, e.y + e.height / 2 - 2, 22, 3, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2e6ea6';
    context.font = `700 15px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('SLIPPERY!', e.x + e.width / 2, e.y - 8);
  }

  function drawCorn(e, golden) {
    context.fillStyle = golden ? PALETTE.goldCorn : PALETTE.corn;
    context.beginPath();
    context.ellipse(e.x + e.width / 2, e.y + e.height / 2, 11, 15, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(120, 80, 0, 0.35)';
    for (let row = -1; row <= 1; row += 1) {
      context.fillRect(e.x + e.width / 2 - 6, e.y + e.height / 2 + row * 8 - 1, 12, 2);
    }
    context.fillStyle = '#4e7d32';
    context.beginPath();
    context.moveTo(e.x + 4, e.y + e.height - 4);
    context.lineTo(e.x + 15, e.y + e.height + 8);
    context.lineTo(e.x + 26, e.y + e.height - 4);
    context.closePath();
    context.fill();
    if (golden) {
      context.fillStyle = '#ffffff';
      context.font = `700 16px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('✦', e.x + e.width / 2, e.y - 4);
    }
  }

  function drawFeather(e) {
    context.fillStyle = '#f4f1e8';
    context.beginPath();
    context.ellipse(e.x + 14, e.y + 14, 6, 13, 0.6, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b9a98a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(e.x + 8, e.y + 26);
    context.lineTo(e.x + 20, e.y + 4);
    context.stroke();
  }

  function drawPie(e) {
    context.fillStyle = PALETTE.pie;
    context.beginPath();
    context.moveTo(e.x, e.y + e.height);
    context.lineTo(e.x + e.width, e.y + e.height);
    context.lineTo(e.x + e.width - 6, e.y + 6);
    context.lineTo(e.x + 6, e.y + 6);
    context.closePath();
    context.fill();
    context.fillStyle = '#e8a33c';
    context.beginPath();
    context.ellipse(e.x + e.width / 2, e.y + 8, e.width / 2 - 4, 6, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawSauce(e) {
    context.fillStyle = '#7e1f16';
    context.fillRect(e.x + 12, e.y, 10, 10);
    context.fillStyle = PALETTE.sauce;
    roundRect(e.x + 4, e.y + 8, 26, 34, 6);
    context.fill();
    context.fillStyle = '#ffd23e';
    context.font = `700 20px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('🔥', e.x + 17, e.y + 32);
  }

  function drawShield(e) {
    context.fillStyle = PALETTE.shield;
    context.beginPath();
    context.moveTo(e.x + 19, e.y);
    context.lineTo(e.x + 38, e.y + 8);
    context.lineTo(e.x + 38, e.y + 22);
    context.quadraticCurveTo(e.x + 38, e.y + 38, e.x + 19, e.y + 38);
    context.quadraticCurveTo(e.x, e.y + 38, e.x, e.y + 22);
    context.lineTo(e.x, e.y + 8);
    context.closePath();
    context.fill();
    context.strokeStyle = '#3a5a8c';
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = '#3a5a8c';
    context.font = `700 18px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('✓', e.x + 19, e.y + 28);
  }

  function drawEntity(e, state) {
    switch (e.kind) {
      case KIND_OVEN: drawOven(e, state); break;
      case KIND_KNIFE: drawKnife(e, state); break;
      case KIND_FENCE: drawFence(e); break;
      case KIND_HAY: drawHay(e); break;
      case KIND_PUMPKIN: drawPumpkin(e); break;
      case KIND_PUDDLE: drawPuddle(e); break;
      case KIND_CORN: drawCorn(e, false); break;
      case KIND_GOLD: drawCorn(e, true); break;
      case KIND_FEATHER: drawFeather(e); break;
      case KIND_PIE: drawPie(e); break;
      case KIND_SAUCE: drawSauce(e); break;
      case KIND_SHIELD: drawShield(e); break;
      default: break;
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const alpha = 1 - p.life / p.max;
      context.globalAlpha = alpha;
      context.fillStyle = p.color;
      if (p.kind === 'leaf') {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.life * 3);
        context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        context.restore();
      } else if (p.kind === 'feather') {
        context.beginPath();
        context.ellipse(p.x, p.y, 3, 6, p.life, 0, Math.PI * 2);
        context.fill();
      } else {
        context.beginPath();
        context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  // ---------- HUD ----------

  function drawHud(state, muted) {
    context.fillStyle = 'rgba(20, 24, 38, 0.72)';
    context.fillRect(0, 0, FIELD.width, 64);
    context.textBaseline = 'top';
    text(scoreLabel(Math.floor(state.score)), 24, 18, 28, PALETTE.text, 'left', true);
    text(`x${state.mult}`, 200, 22, 22, state.mult > 1 ? PALETTE.goldCorn : PALETTE.muted, 'left', true);
    if (state.combo >= 2) {
      text(comboLabel(state.combo), 260, 22, 22, '#ffb347', 'left', true);
    }
    // Distance progress bar, centre: turkey marker, checkpoint ticks, zone name.
    const barX = 430;
    const barW = 420;
    const progress = clamp(state.distance / GOAL_M, 0, 1);
    context.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(barX, 22, barW, 18, 9);
    context.fill();
    context.fillStyle = PALETTE.good;
    if (progress > 0) {
      roundRect(barX, 22, Math.max(18, barW * progress), 18, 9);
      context.fill();
    }
    for (const mark of [0.25, 0.5, 0.75]) {
      context.fillStyle = '#ffffff';
      context.fillRect(barX + barW * mark - 1, 18, 2, 26);
    }
    context.fillStyle = '#ffd94d';
    context.beginPath();
    context.arc(barX + barW * progress, 31, 9, 0, Math.PI * 2);
    context.fill();
    text(
      distLabel(`${Math.floor(state.distance)}m / ${GOAL_M}m — ${ZONES[state.zoneIndex].name}`),
      barX + barW / 2, 46, 15, PALETTE.text, 'center',
    );
    // Hearts, top right.
    const hearts = Math.max(state.lives, 0);
    for (let i = 0; i < 4; i += 1) {
      heart(1120 + i * 30, 32, 22, i < hearts);
    }
    // Farmer gap warning.
    const gapM = Math.max(0, Math.round(state.farmerGap / 10));
    const gapColor = state.farmerGap < 60 ? PALETTE.danger : state.farmerGap < 110 ? '#ffb347' : PALETTE.muted;
    text(farmerLabel(`${gapM}m BEHIND!`), 880, 20, 20, gapColor, 'left', true);
    // Power-up timers.
    let px = 880;
    if (state.shield) {
      text('🛡 SHIELD', px, 44, 15, '#9fd8ff', 'left', true);
      px += 92;
    }
    if (state.boostTimer > 0) {
      text(`🌶 ${Math.ceil(state.boostTimer)}s`, px, 44, 15, '#ff8a5c', 'left', true);
      px += 74;
    }
    if (state.multTimer > 0) {
      text(`2x ${Math.ceil(state.multTimer)}s`, px, 44, 15, PALETTE.goldCorn, 'left', true);
    }
    // Controls hint, bottom left.
    text('SPACE / ↑ jump ×2   ↓ slide   P pause   M mute', 24, FIELD.height - 30, 16, 'rgba(244,241,232,0.75)', 'left');
    if (muted) text('🔇 MUTED', 24, FIELD.height - 56, 16, PALETTE.muted, 'left', true);
  }

  function drawTouchButtons(screen) {
    if (screen !== SCREEN_PLAY) return;
    for (const [name, b] of Object.entries(BUTTONS)) {
      context.fillStyle = 'rgba(20, 24, 38, 0.6)';
      roundRect(b.x, b.y, b.w, b.h, 16);
      context.fill();
      context.strokeStyle = 'rgba(244,241,232,0.5)';
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = PALETTE.text;
      context.font = `700 22px ${FONT}`;
      context.textAlign = 'center';
      context.fillText(name === 'jump' ? 'JUMP' : 'SLIDE', b.x + b.w / 2, b.y + b.h / 2 + 8);
    }
  }

  function drawBanner(state) {
    if (state.bannerTimer <= 0 || !state.banner) return;
    const alpha = clamp(state.bannerTimer, 0, 1);
    context.globalAlpha = alpha;
    text(state.banner, FIELD.width / 2, 84, 30, '#ffd94d', 'center', true);
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 23, PALETTE.corn, 'center', true);
  }

  /** Paint one frame: scenery, entities, characters, HUD or a panel. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawHills(state);
    drawZoneScenery(state);
    drawGround(state);
    for (const e of state.entities) {
      if (e.active) drawEntity(e, state);
    }
    drawFarmer(state);
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state);
    }
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'TURKEY TROT',
        [
          'The Great Escape — Thanksgiving is coming, and you are dinner.',
          'Outrun the farmer through the farmyard, the barn, the cornfield,',
          'and the forest. 1000 metres to freedom. Dodge ovens, swinging',
          'carving knives, fences, hay bales and puddles. Grab corn, feathers,',
          'pie, hot sauce, shields and golden corn on the way.',
          '',
          'SPACE / ↑ jump (twice = double jump)      ↓ slide',
          'P pause      M mute',
          bestLabel(`DISTANCE ${best}m`),
        ],
        'Press SPACE or click to start the escape',
        PALETTE.panelEdge,
      );
      return;
    }
    drawHud(state, muted);
    drawBanner(state);
    drawTouchButtons(screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The farmer waits. The oven stays hot.', ''], 'Press P or click to keep running');
    } else if (screen === SCREEN_OVER) {
      const title = state.escaped ? 'ESCAPED! FREEDOM!' : 'CAUGHT FOR DINNER!';
      const lines = state.escaped
        ? [
          'You outran the farmer, the knives and the oven.',
          `Distance ${Math.floor(state.distance)}m  •  Score ${Math.floor(state.score)}`,
          `Corn ${state.corn}  •  Feathers ${state.feathers}  •  Pies ${state.pies}`,
          `Near misses ${state.nearMisses}  •  Hits taken ${state.hits}`,
          '',
          bestLabel(`DISTANCE ${best}m`),
        ]
        : [
          'The farmer caught up — Thanksgiving dinner is served.',
          `Distance ${Math.floor(state.distance)}m of ${GOAL_M}m  •  Score ${Math.floor(state.score)}`,
          `Corn ${state.corn}  •  Feathers ${state.feathers}  •  Pies ${state.pies}`,
          `Near misses ${state.nearMisses}  •  Hits taken ${state.hits}`,
          '',
          bestLabel(`DISTANCE ${best}m`),
        ];
      drawPanel(title, lines, 'Press SPACE or click to run again', state.escaped ? PALETTE.good : PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
