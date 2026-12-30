/**
 * 墨卷修仙录 · 水墨精灵绘制
 * 以毛笔笔触、淡墨晕染与朱砂点染程序化绘制修士、妖兽、飞剑、魂魄与丹药。
 */
const INK = "#1c1a17";
const INK_SOFT = "#4a463e";
const PAPER = "#f2e9d5";
const CINNABAR = "#b23a2b";
const JADE = "#3f6f63";
const JADE_LIGHT = "#5f9c82";
const GOLD = "#c8a45c";
const SOUL = "#62507a";

function brush(ctx: CanvasRenderingContext2D, pts: number[][], width: number, color = INK) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
  ctx.stroke();
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function wash(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(242,233,213,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawCultivator(ctx: CanvasRenderingContext2D) {
  wash(ctx, 0, 2, 13, "rgba(28,26,23,0.13)");
  // 青袍
  ctx.fillStyle = JADE;
  ctx.beginPath();
  ctx.moveTo(-3, -7);
  ctx.quadraticCurveTo(-10, -1, -9, 10);
  ctx.quadraticCurveTo(0, 12, 9, 10);
  ctx.quadraticCurveTo(10, -1, 3, -7);
  ctx.closePath();
  ctx.fill();
  // 白衫内襟与飘带
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(-2, -6); ctx.lineTo(2, -6); ctx.lineTo(0, 8); ctx.closePath();
  ctx.fill();
  brush(ctx, [[-4, -2], [-9, 3], [-11, 7]], 2.2, JADE_LIGHT);
  brush(ctx, [[4, -2], [9, 2], [11, 6]], 2.2, JADE_LIGHT);
  brush(ctx, [[-8, 10], [-2, 12], [7, 11]], 1.6, INK);
  // 朱砂腰带
  ctx.fillStyle = CINNABAR;
  ctx.fillRect(-5, 1, 10, 2);
  // 头与发髻
  dot(ctx, 0, -10, 4.2, PAPER);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, -10, 4.2, 0, Math.PI * 2); ctx.stroke();
  dot(ctx, 0, -14.5, 2.1, INK);
  brush(ctx, [[-3, -12], [0, -14], [3, -12]], 1.5, INK);
  // 眉眼
  dot(ctx, -1.4, -10, 0.55, INK);
  dot(ctx, 1.4, -10, 0.55, INK);
}

function drawSword(ctx: CanvasRenderingContext2D, phase = 0) {
  // 剑身沿 X 轴
  ctx.fillStyle = "#5d8c83";
  ctx.beginPath();
  ctx.moveTo(-9, 0); ctx.lineTo(9, -1.6); ctx.lineTo(12, 0); ctx.lineTo(9, 1.6);
  ctx.closePath(); ctx.fill();
  brush(ctx, [[-8, 0], [4, -0.6], [11, 0]], 1.1, PAPER);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-11, -3.5, 2.4, 7);
  ctx.fillStyle = CINNABAR;
  ctx.fillRect(-14, -0.9, 3.5, 1.8);
  dot(ctx, -14, 0, 1.2, CINNABAR);
  wash(ctx, 8, 0, 5, "rgba(63,111,99,0.25)");
  if (phase) dot(ctx, -14, 0, 1, CINNABAR);
}

function drawWolf(ctx: CanvasRenderingContext2D) {
  wash(ctx, 0, 0, 12, "rgba(28,26,23,0.16)");
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-9, 4); ctx.quadraticCurveTo(-4, -6, 7, -3);
  ctx.lineTo(11, -8); ctx.lineTo(10, 0); ctx.lineTo(6, 5);
  ctx.quadraticCurveTo(-2, 8, -9, 4);
  ctx.closePath(); ctx.fill();
  brush(ctx, [[-8, 4], [-12, 9]], 2.6, INK);
  brush(ctx, [[2, 5], [4, 9]], 2.4, INK);
  brush(ctx, [[5, -3], [4, -9]], 2.2, INK);
  dot(ctx, 7, -3, 1.4, CINNABAR);
  brush(ctx, [[-2, 1], [4, 2]], 1, PAPER);
}

function drawSpider(ctx: CanvasRenderingContext2D) {
  wash(ctx, 0, 0, 11, "rgba(28,26,23,0.16)");
  for (let s = -1; s <= 1; s += 2) {
    for (let i = 0; i < 3; i++) {
      brush(ctx, [[s * 3, -2 + i * 3], [s * (8 + i), -5 + i * 5], [s * (10 + i), 4 + i * 2]], 1.8, INK);
    }
  }
  dot(ctx, 0, 0, 5.5, INK);
  dot(ctx, -1.8, -1.5, 0.9, CINNABAR);
  dot(ctx, 1.8, -1.5, 0.9, CINNABAR);
  brush(ctx, [[-2, 3], [0, 4], [2, 3]], 0.9, PAPER);
}

function drawCorpse(ctx: CanvasRenderingContext2D) {
  wash(ctx, 0, 1, 12, "rgba(98,80,122,0.18)");
  ctx.fillStyle = "#5f5a50";
  ctx.fillRect(-4, -2, 8, 11);
  brush(ctx, [[-4, -1], [-9, 3]], 2.4, INK_SOFT);
  brush(ctx, [[4, -1], [9, 4]], 2.4, INK_SOFT);
  brush(ctx, [[-3, 9], [-5, 13]], 2, INK_SOFT);
  brush(ctx, [[3, 9], [5, 13]], 2, INK_SOFT);
  dot(ctx, 0, -6, 4.8, "#c9c2b0");
  ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, -6, 4.8, 0, Math.PI * 2); ctx.stroke();
  dot(ctx, -1.7, -6, 1, CINNABAR);
  dot(ctx, 1.7, -6, 1, CINNABAR);
  brush(ctx, [[-2, -3.5], [2, -3.5]], 0.9, INK);
}

function drawWraith(ctx: CanvasRenderingContext2D, phase = 0) {
  wash(ctx, 0, 0, 13, "rgba(98,80,122,0.22)");
  ctx.fillStyle = "rgba(98,80,122,0.55)";
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(8, -4, 6, 4);
  ctx.quadraticCurveTo(3 + Math.sin(phase) * 2, 11, 0, 8);
  ctx.quadraticCurveTo(-3 - Math.sin(phase) * 2, 11, -6, 4);
  ctx.quadraticCurveTo(-8, -4, 0, -10);
  ctx.closePath(); ctx.fill();
  brush(ctx, [[-6, -2], [-10, 2]], 1.4, SOUL);
  brush(ctx, [[6, -2], [10, 2]], 1.4, SOUL);
  dot(ctx, -2, -4, 1, CINNABAR);
  dot(ctx, 2, -4, 1, CINNABAR);
}

function drawDemon(ctx: CanvasRenderingContext2D, phase = 0) {
  wash(ctx, 0, 0, 20, "rgba(178,58,43,0.22)");
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(13, -12, 14, 0);
  ctx.quadraticCurveTo(12, 12, 0, 15);
  ctx.quadraticCurveTo(-12, 12, -14, 0);
  ctx.quadraticCurveTo(-13, -12, 0, -14);
  ctx.closePath(); ctx.fill();
  // 朱砂犄角与纹
  brush(ctx, [[-8, -10], [-12, -17] ], 3, CINNABAR);
  brush(ctx, [[8, -10], [12, -17]], 3, CINNABAR);
  brush(ctx, [[-9, 3], [0, 6 + Math.sin(phase) * 1.5], [9, 3]], 2, CINNABAR);
  dot(ctx, -4.5, -4, 1.8, GOLD);
  dot(ctx, 4.5, -4, 1.8, GOLD);
}

function drawOrb(ctx: CanvasRenderingContext2D, color: string, glow: string) {
  wash(ctx, 0, 0, 8, glow);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -5); ctx.lineTo(4, 0); ctx.lineTo(0, 5); ctx.lineTo(-4, 0);
  ctx.closePath(); ctx.fill();
  dot(ctx, -1, -1.5, 1.2, PAPER);
}

function drawElixir(ctx: CanvasRenderingContext2D) {
  wash(ctx, 0, 0, 10, "rgba(178,58,43,0.25)");
  dot(ctx, 0, 1, 5.4, CINNABAR);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 1, 5.4, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.fillRect(-2.5, -6, 5, 2);
  dot(ctx, -1.8, -0.5, 1.2, PAPER);
}

function drawGoldPill(ctx: CanvasRenderingContext2D) {
  wash(ctx, 0, 0, 12, "rgba(200,164,92,0.32)");
  dot(ctx, 0, 0, 6, GOLD);
  ctx.strokeStyle = CINNABAR; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
  dot(ctx, -2, -2, 1.3, PAPER);
}

function drawTalisman(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#e8cf8c";
  ctx.fillRect(-4, -8, 8, 16);
  ctx.strokeStyle = CINNABAR; ctx.lineWidth = 1;
  ctx.strokeRect(-4, -8, 8, 16);
  brush(ctx, [[-2, -5], [2, -3], [-2, -1], [2, 1], [0, 5]], 1.2, CINNABAR);
}

function drawCrystal(ctx: CanvasRenderingContext2D, color: string) {
  wash(ctx, 0, 0, 10, "rgba(63,111,99,0.2)");
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(5, -2); ctx.lineTo(3, 7); ctx.lineTo(-3, 7); ctx.lineTo(-5, -2);
  ctx.closePath(); ctx.fill();
  brush(ctx, [[0, -7], [0, 6]], 1, PAPER);
}

function drawSoul(ctx: CanvasRenderingContext2D) {
  wash(ctx, 0, 0, 9, "rgba(98,80,122,0.28)");
  ctx.fillStyle = "rgba(98,80,122,0.7)";
  ctx.beginPath();
  ctx.moveTo(0, -7); ctx.quadraticCurveTo(5, -2, 3, 4);
  ctx.quadraticCurveTo(0, 8, -3, 4); ctx.quadraticCurveTo(-5, -2, 0, -7);
  ctx.closePath(); ctx.fill();
  dot(ctx, -1.2, -1, 0.8, GOLD);
  dot(ctx, 1.2, -1, 0.8, GOLD);
}

function drawMinion(ctx: CanvasRenderingContext2D) {
  wash(ctx, 0, 0, 10, "rgba(98,80,122,0.2)");
  ctx.fillStyle = "#4b4340";
  ctx.fillRect(-4, -3, 8, 9);
  dot(ctx, 0, -6, 4, "#8d8275");
  dot(ctx, -1.4, -6, 1, CINNABAR);
  dot(ctx, 1.4, -6, 1, CINNABAR);
  brush(ctx, [[-4, 0], [-8, 4]], 1.8, INK);
  brush(ctx, [[4, 0], [8, 4]], 1.8, INK);
}

function inkHalo(ctx: CanvasRenderingContext2D, color: string) {
  wash(ctx, 0, 1, 15, color);
  ctx.save();
  ctx.strokeStyle = "rgba(28,26,23,0.22)";
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(-5, -3, 9, 3.4, 4.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(5, 4, 8, 0.3, 1.5);
  ctx.stroke();
  ctx.restore();
}

export function drawInkSprite(
  ctx: CanvasRenderingContext2D,
  name: string,
  cx: number,
  cy: number,
  scale: number,
  phase = 0,
) {
  ctx.save();
  ctx.translate(cx, cy);
  const k = scale * 0.55;
  if (name === "sword") ctx.rotate(phase);
  ctx.scale(k, k);
  if (name === "wolf" || name === "spider") inkHalo(ctx, "rgba(28,26,23,0.14)");
  else if (name === "corpse" || name === "wraith" || name === "demon") inkHalo(ctx, "rgba(98,80,122,0.18)");
  switch (name) {
    case "cultivator": drawCultivator(ctx); break;
    case "sword": drawSword(ctx, phase); break;
    case "wolf": drawWolf(ctx); break;
    case "spider": drawSpider(ctx); break;
    case "corpse": drawCorpse(ctx); break;
    case "wraith": drawWraith(ctx, phase); break;
    case "demon": drawDemon(ctx, phase); break;
    case "orbJade": drawOrb(ctx, JADE_LIGHT, "rgba(63,111,99,0.25)"); break;
    case "orbAzure": drawOrb(ctx, "#5b7392", "rgba(91,115,146,0.24)"); break;
    case "orbGold": drawOrb(ctx, GOLD, "rgba(200,164,92,0.3)"); break;
    case "elixir": drawElixir(ctx); break;
    case "goldPill": drawGoldPill(ctx); break;
    case "talisman": drawTalisman(ctx); break;
    case "spiritStone": drawCrystal(ctx, "#8fb8ab"); break;
    case "swordStone": drawCrystal(ctx, JADE); break;
    case "poisonSac": drawCrystal(ctx, "#3b7a55"); break;
    case "soulCrystal": drawCrystal(ctx, SOUL); break;
    case "soul": drawSoul(ctx); break;
    case "minion": drawMinion(ctx); break;
    default: drawOrb(ctx, JADE, "rgba(63,111,99,0.2)"); break;
  }
  ctx.restore();
}
