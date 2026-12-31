import type { DropKind, GameState } from "./engine";
import type { PaintSet } from "./art";

type Brush = CanvasRenderingContext2D;
type Blade = (ctx: Brush, x: number, y: number, length: number, angle: number) => void;

const TAU = 2 * Math.PI;
const INK = "#113d40";
const GOLD = "#ffda82";
const IVORY = "#fffbdf";

// 战斗和画面共用世界坐标半径，呼吸、流光仅在圈内变化。
export function getSwordRadius(state: GameState) {
  return 42 + state.levels.giantSword * 3;
}

export function getSwordLength(state: GameState) {
  return 12 + (13 + state.levels.giantSword * 5) * 1.4;
}

export function getPoisonRadius(state: GameState) {
  return 56 + state.levels.spiritPattern * 16 + (state.buffs.poisonBurst > 0 ? 26 : 0);
}

function disk(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function arc(c: Brush, r: number, start: number, end: number, width: number, color: string) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, r, start, end);
  c.stroke();
}

// 两段内切弧在尾端汇成笔尖，不依赖阴影或逐像素渐变。
function sweep(c: Brush, r: number, span: number, inset: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(0, 0, r, -span, 0);
  c.arc(inset * Math.cos(span), -inset * Math.sin(span), r - inset, 0, -span, true);
  c.fill();
}

function gleam(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r * 0.72, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r * 0.72, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
}

function jadeBlade(c: Brush, x: number, y: number, length: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(length / 32, length / 32);
  c.fillStyle = INK;
  c.fillRect(-16, -1.4, 9, 2.8);
  c.beginPath();
  c.moveTo(-8, -3);
  c.lineTo(16, 0);
  c.lineTo(-8, 3);
  c.strokeStyle = "#102f32";
  c.lineJoin = "round";
  c.lineWidth = 1.8 * 32 / length;
  c.stroke();
  c.fill();
  c.fillStyle = "#aeffed";
  c.beginPath();
  c.moveTo(-8, -2);
  c.lineTo(14, 0);
  c.lineTo(-8, 0.6);
  c.fill();
  c.fillStyle = "#b47a20";
  c.fillRect(-10, -5, 2, 10);
  disk(c, -9, 0, 1.7, GOLD);
  c.restore();
}

// 两层淡墨在剑身处相叠，末端收成细锋。多剑时用角间距限制拖尾长度。
function inkTrail(c: Brush, r: number, span: number, hot: boolean) {
  const inset = Math.min(r * 0.55, 6.5 / (1 - Math.cos(span)));
  const pigment = hot ? "#993e1b" : "#0b494e";
  c.globalAlpha = 0.36;
  sweep(c, r + 3.5, span, inset, pigment);
  c.globalAlpha = 0.32;
  sweep(c, r + 2, span * 0.84, inset, hot ? GOLD : "#64f4da");
  c.globalAlpha = 0.48;
  arc(c, r + 4, -span * 0.76, -0.1, 1.15, IVORY);
  gleam(c, r + 4, -7, 3.2, GOLD);
  c.globalAlpha = 0.28;
  arc(c, r - 4, -span * 0.88, -span * 0.54, 1, hot ? GOLD : pigment);
  disk(c, (r + 6) * Math.cos(span), -(r + 6) * Math.sin(span), 1.1, pigment);
}

// 在剑柄至剑尖的局部坐标内放电。等级每升一级，交替增加分叉与主弧。
function bladeStorm(c: Brush, length: number, level: number, time: number) {
  const tip = length * 0.5;
  const guard = -length * 0.15;
  const reach = tip - guard;
  const tick = Math.floor(time * (11 + level)) * 2.37;
  const amplitude = 3.2 + level * 0.68;
  c.beginPath();
  for (let i = 0; i < level; i++) {
    const fork = i % 2;
    const side = (i & 2) ? -1 : 1;
    const branch = i - fork;
    const n = Math.sin(tick + branch * 5.6);
    const x = guard + reach * (0.29 + n * 0.1);
    const y = amplitude * side * (0.94 + 0.25 * Math.cos(tick + branch * 4.6));
    if (fork) {
      c.moveTo(x, y);
      c.lineTo(x + 2, y * 1.55);
      c.lineTo(x + 5, y * 1.4);
      c.lineTo(x + 9 + n * 4, y * 2.08);
    } else {
      c.moveTo(guard, 0);
      c.lineTo(x, y);
      c.lineTo(x - 1, y * 0.22);
      c.lineTo(tip - reach * 0.22, y * (0.84 - n * 0.42));
      c.lineTo(tip - reach * 0.27, -y * 0.25);
      c.lineTo(tip + n * 1.8, 0);
      if (i === 0) {
        c.moveTo(x, y);
        c.lineTo(x + 2, y * 1.72);
        c.lineTo(x + 4, y * 1.43);
        c.lineTo(x + 8 + n * 2, y * 2.15);
      }
    }
  }
  c.lineJoin = "round";
  c.lineWidth = 2 + level * 0.26;
  c.strokeStyle = "rgba(233,132,4,0.72)";
  c.stroke();
  c.lineWidth = 0.88 + level * 0.08;
  c.strokeStyle = "#fff966";
  c.stroke();
  gleam(c, tip, 0, 2.2 + level * 0.58 + Math.sin(tick) * 0.75, IVORY);
}

export function drawSwordOrbit(c: Brush, state: GameState, drawBlade: Blade = jadeBlade) {
  const { player: p, swords, levels } = state;
  const r = getSwordRadius(state);
  const length = getSwordLength(state);
  const hot = state.buffs.swordBurst > 0;
  const span = Math.min(1.42, (TAU / swords.length) * 0.64);
  c.save();
  c.translate(p.x, p.y);
  arc(c, r, 0, TAU, 1, "rgba(15,78,79,0.12)");
  for (let i = 0; i < swords.length; i++) {
    const sword = swords[i];
    const slash = state.time - (sword.hitTimes[-1] ?? -10);
    c.save();
    c.rotate(sword.angle);
    if (slash < 0.24) {
      c.globalAlpha = (1 - slash / 0.24) * 0.42;
      sweep(c, 30 + levels.giantSword * 4, span, 3, "#e7b954");
    }
    inkTrail(c, r, span, hot);
    // 刃尖银光与墨痕一同淡出，恢复画布后再绘制实体剑身和金电。
    const tip = r + length / 2;
    const glint = Math.sin(state.time * 4 + i * 1.8);
    c.globalAlpha = 0.48;
    arc(c, tip, -0.34 - glint * 0.1, 0, 1.3, hot ? GOLD : IVORY);
    c.globalAlpha = 0.34;
    arc(c, tip - 2, -0.2, 0, 1, hot ? "#d86c23" : "#2e928b");
    c.restore();
  }
  c.restore();
  // 保持剑身与判定线段共用同一径向角，剑柄朝内，刃尖朝外。
  for (let i = 0; i < swords.length; i++) {
    const a = swords[i].angle;
    const x = p.x + Math.cos(a) * r;
    const y = p.y + Math.sin(a) * r;
    drawBlade(c, x, y, length, a);
    if (levels.swordIntent > 0) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      bladeStorm(c, length, levels.swordIntent, state.time + i * 0.32);
      c.restore();
    }
  }
}

export function drawPoisonAura(c: Brush, state: GameState, art?: PaintSet) {
  const r = getPoisonRadius(state);
  const hot = state.buffs.poisonBurst > 0;
  const t = state.time;
  const pulse = Math.min(1, Math.max(0, 1 - (state.poisonTimer * (1 + state.levels.dayan * 0.16)) / 0.95));
  c.save();
  c.translate(state.player.x, state.player.y);
  const wash = c.createRadialGradient(0, 0, r * 0.24, 0, 0, r);
  wash.addColorStop(0, "rgba(41,95,54,0)");
  wash.addColorStop(0.79, hot ? "rgba(19,115,47,0.30)" : "rgba(14,103,48,0.19)");
  wash.addColorStop(1, "rgba(42,115,54,0.03)");
  c.fillStyle = wash;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  // 各缕毒烟错开约 1.54 秒的聚散周期，先向外涌起，再没入空气。
  for (let i = 0; i < 7; i++) {
    const phase = (t / 1.54 + i * 0.393) % 1;
    const a = t * 0.68 + TAU * i / 7 + 0.15 * Math.sin(i + t * 1.3);
    const d = r * (0.54 + phase * 0.23);
    const x = d * Math.cos(a);
    const y = d * Math.sin(a) - (phase - 0.4) * r * 0.21;
    const size = r * (0.73 + phase * 0.49);
    const swell = Math.sin(phase * Math.PI);
    c.globalAlpha = swell * (hot ? 0.97 : 0.86);
    if (!art?.effect?.(c, "mist", phase, x, y, size, size, 0, i % 2 === 0)) {
      disk(c, x, y, size * 0.39, "rgba(60,187,68,0.58)");
      disk(c, x - size * 0.11, y - size * 0.09, size * 0.23, "rgba(177,249,123,0.56)");
    }
  }
  // 外沿保留实际攻击半径，淡出的内波随伤害脉冲发出。
  c.globalAlpha = 1;
  arc(c, r, 0, TAU, 1, "rgba(21,83,45,0.12)");
  for (let i = 0; i < 5; i++) {
    const a = t * 0.47 + TAU * i / 5;
    arc(c, r, a, a + 0.62, 1.5, "rgba(47,123,34,0.64)");
    arc(c, r - 1.7, a, a + 0.43, 1, "rgba(236,255,129,0.85)");
  }
  c.globalAlpha = 0.58 * (1 - pulse);
  arc(c, r * (0.36 + 0.64 * pulse), 0, TAU, 2, "#dfff88");
  for (let i = 0; i < 16; i++) {
    const u = (t * (0.53 + (i % 4) * 0.08) + i * 0.618) % 1;
    const a = t * 0.67 + i * 2.4;
    const d = r * (0.48 + (i % 5) * 0.078);
    const x = d * Math.cos(a);
    const y = d * Math.sin(a) + (0.5 - u) * r * 0.41;
    c.globalAlpha = Math.sin(u * Math.PI);
    if (i % 4 === 0) gleam(c, x, y, 3.1, "#fcffe1");
    else disk(c, x, y, 0.85 + (i % 3) * 0.32, "#dfff80");
  }
  c.restore();
}

export function drawBanner(c: Brush, b: GameState["banners"][number], time: number) {
  const wave = Math.sin(time * 3) * 3;
  c.save();
  c.translate(b.x, b.y);
  c.globalAlpha = Math.min(1, b.life * 2);
  disk(c, 0, 0, b.radius, "rgba(70,40,105,0.09)");
  arc(c, b.radius, 0, TAU, 1, "rgba(79,43,113,0.52)");
  for (let i = 0; i < 4; i++) {
    const a = time * 0.38 + i * TAU / 4;
    arc(c, b.radius - 4, a, a + 1.2, 2, "rgba(103,65,142,0.56)");
    gleam(c, Math.cos(a) * b.radius, Math.sin(a) * b.radius, 6, "#754296");
  }
  c.fillStyle = "#32213e";
  c.fillRect(-1.5, -31, 3, 47);
  disk(c, 0, -32, 3, "#ac7933");
  c.fillStyle = "#4e2d66";
  c.beginPath();
  c.moveTo(1, -29);
  c.bezierCurveTo(11, -34, 12, -22, 24, -26 + wave);
  c.lineTo(21, -4 + wave);
  c.lineTo(14, -10 + wave);
  c.lineTo(9, -6 + wave);
  c.lineTo(1, -9);
  c.closePath();
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = "#d5a650";
  c.stroke();
  gleam(c, 11, -19 + wave * 0.5, 7, GOLD);
  disk(c, 11, -19 + wave * 0.5, 1.5, IVORY);
  c.restore();
}

export function drawSoulFlight(c: Brush, soul: GameState["souls"][number], time: number, art?: PaintSet) {
  const flick = 5 * Math.sin(time * 12 + soul.id);
  c.save();
  c.translate(soul.x, soul.y);
  c.rotate(Math.atan2(soul.vy, soul.vx));
  c.globalAlpha = Math.min(1, Math.max(0, soul.life * 2));
  // 原序列的亮核先从左侧出现，再推到右侧。以亮核对齐弹道，保留身后的黑焰。
  const age = Math.max(0, 3.5 - soul.life);
  const birth = Math.min(1, age / 0.24);
  const phase = age < 0.24
    ? 0.06 + birth * 0.22
    : 0.39 - 0.11 * Math.cos((age - 0.24) * 8.4);
  const head = phase < 0.13 ? 0.21 + (phase - 0.06)
    : phase < 0.21 ? 0.28 + (phase - 0.13) * 3.4
      : Math.min(0.7, 0.552 + (phase - 0.21) * 1.1);
  const w = 40 + birth * 31;
  const h = w * 410 / 681;
  const strength = c.globalAlpha;
  c.globalAlpha = strength * 0.96;
  if (art?.effect?.(c, "soul", phase, (0.5 - head) * w, -0.18 * h, w, h)) {
    c.globalAlpha = strength;
    c.fillStyle = "rgba(112,44,174,0.86)";
    c.beginPath();
    c.moveTo(-48, flick * 0.7 - 6);
    c.bezierCurveTo(-26, -flick - 1, -13, -15, 3, -4);
    c.quadraticCurveTo(-15, -10, -28, -3);
    c.fill();
    for (let i = 0; i < 5; i++) {
      const t = (age * 2.3 + i * 0.2) % 1;
      const py = (i % 2 ? 1 : -1) * (4 + Math.sin(i + t * 5) * 3.4);
      disk(c, -5 - t * 41, py - t * 7, 2.3 - t * 1.9, i % 2 ? "#df99ff" : "#8243b2");
    }
    disk(c, 0, 0, 5.6 + flick * 0.18, "rgba(225,108,255,0.4)");
    gleam(c, 0, 0, 3.2 + flick * 0.13, "#fff1ff");
    c.restore();
    return;
  }
  c.globalAlpha = strength;
  c.fillStyle = "rgba(70,28,109,0.78)";
  c.beginPath();
  c.moveTo(-39, flick);
  c.quadraticCurveTo(-23, -flick, -14, -5);
  c.lineTo(-22, 0);
  c.bezierCurveTo(-14, 1 - flick, -6, -14, 5, -6);
  c.bezierCurveTo(14, 3, 2, 14, -13, 5);
  c.quadraticCurveTo(-18, 3, -22, 8 + flick);
  c.lineTo(-16, 1);
  c.fill();
  c.fillStyle = "#b87bff";
  c.beginPath();
  c.moveTo(-26, flick * 0.72);
  c.quadraticCurveTo(-10, -flick - 3, 0, -4);
  c.lineTo(0, 4);
  c.quadraticCurveTo(-11, -flick, -26, flick * 0.72);
  c.fill();
  disk(c, -32, flick + 3, 1.5, "#9264bb");
  disk(c, 0, 0, 5.5, "#c494ff");
  gleam(c, 0, 0, 6, IVORY);
  disk(c, -12, -flick * 0.6, 1.6, "#ddaafa");
  c.restore();
}

export function drawMinion(c: Brush, state: GameState, m: GameState["minions"][number], art?: PaintSet) {
  const age = m.maxLife - m.life;
  const rise = Math.min(1, Math.max(0, age / 0.35));
  const fade = Math.min(1, Math.max(0, 1 - m.life / 0.62));
  const bob = Math.sin(state.time * 6 + m.phase);
  // 出场用序列前段的烟团凝形，持刀时循环实体段，离场时切换成溃散段。
  const phase = rise < 1 ? 0.04 + rise * 0.19
    : fade > 0 ? 0.47 + fade * 0.37
      : 0.34 - 0.11 * Math.cos((age - 0.35) * 7);
  const hit = Math.max(0, Math.min(1, m.strike / 0.24));
  c.save();
  c.translate(m.x, m.y);
  if (m.facing < 0) c.scale(-1, 1);
  c.globalAlpha = 1 - fade;
  c.save();
  c.translate(0, 13);
  c.scale(1, 0.33);
  disk(c, 0, 0, 10, "rgba(51,22,67,0.29)");
  arc(c, 13 + 5 * (1 - rise), 0, TAU, 2.4, "#9d6ad5");
  c.restore();
  const h = 38 * 322 / 377;
  const y = bob * 1.5 - 2;
  const lunge = Math.sin(Math.PI * (1 - hit) ** .65) * 3.6;
  if (!art?.effect?.(c, "imp", phase, lunge - 2.5, y, 38, h)) {
    // 纹理尚未到达时仍保留独立的小鬼轮廓。
    c.globalAlpha *= rise;
    disk(c, 0, y - 6, 6.7, "#29153c");
    disk(c, 0, y + 4, 7.4, "#2e1645");
    disk(c, 3, y - 7, 1.4, "#f9cbff");
    c.strokeStyle = "#582370";
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(1, y + 2);
    c.quadraticCurveTo(11, y + 1, 17, y - 7);
    c.stroke();
  }
  if (hit > 0) {
    c.globalAlpha *= hit;
    c.rotate(1.38 - hit * 1.49);
    sweep(c, 21, 1.72, 6, "#602090");
    sweep(c, 20, 1.52, 4.5, "#d493ff");
    arc(c, 21, -1.38, -0.1, 1.2, "#fff1ff");
    gleam(c, 20, -4, 4, IVORY);
  }
  c.restore();
}

// 灵石用小型切面，特殊掉落物用独立轮廓和金环，避免依赖颜色辨认。
function crystal(c: Brush, x: number, y: number, r: number, dark: string, light: string) {
  c.fillStyle = dark;
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r * 0.76, y - 1);
  c.lineTo(x, y + r);
  c.lineTo(x - r * 0.76, y - 1);
  c.fill();
  c.fillStyle = light;
  c.beginPath();
  c.moveTo(x, y - r + 1);
  c.lineTo(x, y + r - 2);
  c.lineTo(x - r * 0.62, y - 1);
  c.fill();
  // 迎光面的白色棱线与背面的彩色折光，在明亮石径上也保留深色外缘。
  c.fillStyle = IVORY;
  c.beginPath();
  c.moveTo(x, y - r + 1);
  c.lineTo(x + r * 0.45, y - 1);
  c.lineTo(x - r * 0.52, y - 1);
  c.fill();
  c.fillStyle = light;
  c.fillRect(x + r * 0.12, y - 1, r * 0.3, r * 0.32);
}

function relic(c: Brush, kind: DropKind) {
  switch (kind) {
    case "elixir":
      disk(c, 0, 3, 6.5, "#992d22");
      disk(c, 0, -4.5, 4.5, "#c53b23");
      c.fillStyle = GOLD;
      c.fillRect(-5, -2, 10, 2);
      gleam(c, 0, 4, 4, IVORY);
      break;
    case "talisman":
      c.rotate(0.25);
      c.fillStyle = "#a93823";
      c.fillRect(-6, -9, 12, 18);
      c.fillStyle = GOLD;
      c.fillRect(-5, -8, 10, 16);
      c.fillStyle = "#a93823";
      c.fillRect(-3, -6, 6, 2);
      gleam(c, 0, 1, 6, "#a93823");
      break;
    case "windCharm":
      c.rotate(0.28);
      c.fillStyle = "#104c68";
      c.fillRect(-6.5, -9.5, 13, 19);
      c.fillStyle = "#198ca0";
      c.fillRect(-5, -8, 10, 16);
      c.fillStyle = GOLD;
      c.fillRect(-4, -7, 8, 1.3);
      c.fillRect(-4, 6, 8, 1.3);
      c.lineWidth = 1.6;
      c.strokeStyle = IVORY;
      c.beginPath();
      c.moveTo(-10, -0.8);
      c.lineTo(1, -0.8);
      c.bezierCurveTo(6, -0.8, 3, -6, 0, -3);
      c.moveTo(-8, 1.7);
      c.lineTo(2, 1.7);
      c.bezierCurveTo(9, 1.7, 5, 7.5, 2, 4);
      c.stroke();
      break;
    case "swordStone":
      jadeBlade(c, 0, 0, 21, -1);
      break;
    case "poisonSac":
      disk(c, 0, 2, 7, "#24634b");
      disk(c, -1, 1, 5, "#6dc948");
      c.fillStyle = "#206342";
      c.fillRect(-3, -9, 6, 5);
      c.fillStyle = GOLD;
      c.fillRect(-5, -6, 10, 2);
      gleam(c, -2, 0, 3, IVORY);
      break;
    case "soulCrystal": crystal(c, 0, 0, 10, "#562880", "#d09dee"); break;
    case "spiritStone": crystal(c, 0, 0, 10, "#0e747a", "#55ebd0"); break;
    case "foundationPill":
    case "corePill":
      disk(c, 0, 0, 7.5, "#8b471b");
      disk(c, 0, -1, 6, kind === "corePill" ? "#e25122" : "#f9af23");
      disk(c, -2, -3, 2, IVORY);
      if (kind === "corePill") arc(c, 9, -0.6, 3.1, 1.5, "#ffbc34");
      break;
  }
}

// 图集下标与显示边长分开指定，丹丸略小，符纸和细长的丹瓶保留足够的识别空间。
const LOOT: Record<DropKind, { tile: number; size: number }> = {
  elixir: { tile: 0, size: 31 },
  foundationPill: { tile: 1, size: 23 },
  corePill: { tile: 2, size: 25 },
  talisman: { tile: 3, size: 29 },
  windCharm: { tile: 4, size: 30 },
  spiritStone: { tile: 5, size: 26 },
  swordStone: { tile: 6, size: 29 },
  poisonSac: { tile: 7, size: 28 },
  soulCrystal: { tile: 8, size: 30 },
};

function floatingTreasure(c: Brush, sheet: HTMLImageElement, kind: DropKind, beat: number) {
  const { tile, size } = LOOT[kind];
  // 金色涟漪贴地，悬空起伏只作用于实物和星芒。
  c.save();
  c.translate(0, 11);
  c.scale(1, 0.32);
  disk(c, 0, 0, 11 + beat, "rgba(46,36,21,0.36)");
  arc(c, 13 + beat, 0, TAU, 2, "rgba(255,232,151,0.84)");
  c.restore();
  c.translate(0, beat * 1.8 - 3);
  disk(c, 0, 0, 12, "rgba(247,236,203,0.25)");
  c.drawImage(sheet, (tile % 3) * 128, Math.floor(tile / 3) * 128, 128, 128, -size / 2, -size / 2, size, size);
  gleam(c, 9, -9, 4 + beat, "#b97828");
  gleam(c, 9, -9, 3 + beat, IVORY);
}

export function drawLoot(c: Brush, state: GameState, halfWidth: number, halfHeight: number, sheet?: HTMLImageElement) {
  const { time, player, orbs, drops } = state;
  const magnet = 58 + state.levels.spiritSense * 24;
  c.save();
  for (let i = 0; i < orbs.length; i++) {
    const o = orbs[i];
    const dx = player.x - o.x;
    const dy = player.y - o.y;
    if (Math.abs(dx) > halfWidth + 10 || Math.abs(dy) > halfHeight + 10) continue;
    const pulling = dx * dx + dy * dy < magnet * magnet;
    const y = pulling ? o.y : o.y + Math.sin(time * 4 + o.id) * 1.5;
    if (pulling) {
      c.strokeStyle = "rgba(17,133,122,0.38)";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(o.x, y);
      c.lineTo(o.x - dx * 0.25, y - dy * 0.25);
      c.stroke();
    }
    if (o.tier === "gold") crystal(c, o.x, y, 7, "#a95c12", "#ffce37");
    else if (o.tier === "azure") crystal(c, o.x, y, 6, "#214787", "#68bcff");
    else crystal(c, o.x, y, 5.5, "#086358", "#5ee6bb");
  }
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    if (Math.abs(d.x - player.x) > halfWidth + 20 || Math.abs(d.y - player.y) > halfHeight + 20) continue;
    const beat = Math.sin(time * 4 + d.id);
    c.save();
    c.translate(d.x, d.y);
    if (d.life < 3) c.globalAlpha = 0.68 + Math.sin(d.life * 14) * 0.3;
    if (sheet) {
      floatingTreasure(c, sheet, d.kind, beat);
    } else {
      c.translate(0, beat * 1.8);
      disk(c, 0, 0, 12, "rgba(255,249,218,0.87)");
      arc(c, 12, 0, TAU, 1, "#966129");
      arc(c, 14, time * 2, time * 2 + 2.4, 1.5, "#e19a31");
      gleam(c, 8, -9, 4 + beat, IVORY);
      relic(c, d.kind);
    }
    c.restore();
  }
  c.restore();
}
