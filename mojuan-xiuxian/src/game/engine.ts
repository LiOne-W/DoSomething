/**
 * 墨卷修仙录 · 核心玩法引擎
 * 国风水墨割草：剑修 / 毒修 / 尸修三道，凡人修仙功法与丹药掉落，炼气至化神境界体系。
 */
import type { PaintSet } from "./art";
import { BEASTS, beastIndex, type Rank } from "./bestiary";
import { beginCast, octant, still, updateMotion, type Motion } from "./motion";
import { clearWild, createWildState, drawThunderRim, drawWild, updateWild, wildBusy, wildHint, type WildState } from "./wild-attacks";
import { oilBossMultiplier } from "./oil-boss";
import { confine, finishOilFrame, oilSpeed, oilTurn, restorePoint, takeChoice } from "./oil-run";
import { breathe, giveWick, hint, makeOil, oilHud, oilLearned, oilLevels, oilXp, type OilOps, type OilState, type OilUpgrade } from "./oil-state";
import { poisonEntry, setLamp, spreadMist, updateOilSkill } from "./oil-skills";
import { drawMine } from "./oil-field";
import { drawBanner, drawLoot, drawMinion, drawPoisonAura, drawSoulFlight, drawSwordOrbit, getPoisonRadius, getSwordLength, getSwordRadius } from "./new-effects";
import { drawCultivator } from "./field";
import { drawDeaths, drawFoe, drawImpact } from "./foes";
import { drawTerrain, landscape, updateLandscape } from "./terrain";

import { GAME_W, GAME_H } from "./viewport";
export { GAME_W, GAME_H };
const HUD_BOTTOM = 170;
const MAX_ENEMIES = 80;
const MAX_ORBS = 256;
const MAX_DEATHS = 20;
const HASTE_TIME = 6;
const ELITE_CYCLE = ["wolf", "spider", "corpse", "wraith"] as const;
// 屏幕正 Y 向下。从正东顺时针依次对应修士和妖兽的八个朝向。
const D = Math.SQRT1_2;
const DIRECTIONS = [[1, 0], [D, D], [0, 1], [-D, D], [-1, 0], [-D, -D], [0, -1], [D, -D]] as const;

export type GameStatus = "menu" | "playing" | "levelup" | "paused" | "gameover" | "choice" | "ending";
export type PathId = "sword" | "poison" | "corpse";

export const PATH_INFO: Record<PathId, { name: string; tag: string; desc: string; color: string }> = {
  sword: { name: "剑修", tag: "近战", desc: "飞剑绕身，贴近妖兽挥剑横扫", color: "#14616a" },
  poison: { name: "毒修", tag: "范围", desc: "毒雾随行，引群妖入阵持续侵蚀", color: "#407340" },
  corpse: { name: "尸修", tag: "远攻", desc: "游魂索敌，拉开距离御魂追击", color: "#664586" },
};

export type UpgradeId = OilUpgrade
  | "giantSword"
  | "gengArray"
  | "swordIntent"
  | "viperPoison"
  | "spiritPattern"
  | "myriadPoison"
  | "corpseRefining"
  | "soulFire"
  | "ghostBanner"
  | "soulCapture"
  | "dayan"
  | "windRiding"
  | "elephantArmor"
  | "spiritSense";

export type UpgradeOption = {
  id: UpgradeId;
  detail?: string;
  tile?: number;
  title: string;
  desc: string;
  icon: string;
  path: PathId | "common";
};

export type Enemy = {
  rank?: Rank;
  wildReady?: number;
  motion?: Motion;
  recoil?: { x: number; y: number; left: number };
  enteredMist?: boolean;
  inMist?: boolean;
  id: number;
  kind: "wolf" | "spider" | "corpse" | "wraith" | "demon";
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  xp: number;
  radius: number;
  scale: number;
  heading: number;
  stride: number;
  attack: number;
  hitFlash: number;
  hitX: number;
  hitY: number;
  poisonTime: number;
  poisonTick: number;
  poisonDps: number;
  phase: number;
};

type Death = Pick<Enemy, "kind" | "rank" | "x" | "y" | "radius" | "scale" | "heading" | "hitX" | "hitY" | "motion"> & {
  progress: number;
};

const ATTACK_DURATION: Record<Enemy["kind"], number> = {
  wolf: 0.62, spider: 0.58, corpse: 0.76, wraith: 0.66, demon: 0.88,
};

type Orb = {
  id: number;
  x: number;
  y: number;
  value: number;
  tier: "jade" | "azure" | "gold";
};

export type DropKind =
  | "elixir"
  | "spiritStone"
  | "foundationPill"
  | "corePill"
  | "talisman"
  | "windCharm"
  | "swordStone"
  | "poisonSac"
  | "soulCrystal";

export const DROP_INFO: Record<DropKind, { name: string; desc: string }> = {
  elixir: { name: "丹药", desc: "回复生命" },
  spiritStone: { name: "灵石", desc: "境界修为" },
  foundationPill: { name: "筑基丹", desc: "大量修为" },
  corePill: { name: "结丹丹", desc: "突破修为" },
  talisman: { name: "护身符箓", desc: "短时护体" },
  windCharm: { name: "轻身符", desc: "飞行速度提升45%，持续6秒" },
  swordStone: { name: "剑意石", desc: "剑气迸发" },
  poisonSac: { name: "毒囊", desc: "毒雾扩散" },
  soulCrystal: { name: "魂晶", desc: "阴魂增幅" },
};

const COMMON_DROPS: DropKind[] = ["elixir", "spiritStone", "foundationPill", "talisman", "corePill", "windCharm"];

type Drop = {
  id: number;
  kind: DropKind;
  x: number;
  y: number;
  life: number;
};

type OrbitSword = {
  angle: number;
  hitTimes: Record<number, number>;
};

type Soul = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  targetId: number;
};

type Minion = {
  remaining?: number;
  id: number;
  x: number;
  y: number;
  damage: number;
  life: number;
  maxLife: number;
  facing: number;
  strike: number;
  attackCd: number;
  phase: number;
};

type Banner = {
  id: number;
  x: number;
  y: number;
  life: number;
  radius: number;
  bonus: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  size: number;
};

type FloatText = {
  impact?: { x: number; y: number; angle: number; radius: number };
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
};

export type RealmInfo = {
  major: string;
  stage: string;
  full: string;
  breakthrough: boolean;
  majorName: string;
};

export type HudSnapshot = {
  oil: ReturnType<typeof oilHud> | null;
  status: GameStatus;
  hasMoved: boolean;
  path: PathId;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpNeed: number;
  kills: number;
  spiritStones: number;
  seconds: number;
  wave: number;
  realm: RealmInfo;
  upgrades: UpgradeOption[];
  shieldLeft: number;
  hasteLeft: number;
  bannerActive: boolean;
  armor: number;
  learned: { option: UpgradeOption; level: number }[];
  lastDrop: string;
};

export type GameState = {
  landscape: ReturnType<typeof landscape>;
  oil: OilState | null;
  wild: WildState;
  eliteWave: number;
  status: GameStatus;
  time: number;
  path: PathId;
  level: number;
  xp: number;
  xpNeed: number;
  kills: number;
  spiritStones: number;
  hp: number;
  maxHp: number;
  player: {
    x: number;
    y: number;
    dirX: number;
    dirY: number;
    facing: number;
    heading: number;
    walking: boolean;
    moved: boolean;
    invuln: number;
    hurtLeft: number;
    airTime: number;
    motion: Motion;
    castLeft: number;
    nextGesture: number;
    fallLeft: number;
    walkPhase: number;
  };
  stick: {
    active: boolean;
    touchId: number | null;
    originX: number;
    originY: number;
    curX: number;
    curY: number;
    scaleY: number;
  };
  enemies: Enemy[];
  deaths: Death[];
  orbs: Orb[];
  drops: Drop[];
  swords: OrbitSword[];
  souls: Soul[];
  minions: Minion[];
  banners: Banner[];
  particles: Particle[];
  floats: FloatText[];
  spawnTimer: number;
  dropTimer: number;
  bossTimer: number;
  poisonTimer: number;
  soulTimer: number;
  minionTimer: number;
  bannerTimer: number;
  swordSpin: number;
  levels: Record<UpgradeId, number>;
  buffs: {
    shield: number;
    haste: number;
    swordBurst: number;
    poisonBurst: number;
    soulBurst: number;
  };
  upgrades: UpgradeOption[];
  bannerFlash: string;
  bannerFlashLife: number;
  flash: number;
  nextId: number;
  lastDrop: string;
};

const UPGRADE_POOL: UpgradeOption[] = [
  { id: "giantSword", title: "巨剑术", desc: "绕身飞剑体积增大，剑气更沉", icon: "剑", path: "sword" },
  { id: "gengArray", title: "大庚剑阵", desc: "飞剑数量 +1，布成剑阵", icon: "阵", path: "sword" },
  { id: "swordIntent", title: "青元剑诀", desc: "飞剑伤害提升，剑身逐层聚雷", icon: "诀", path: "sword" },
  { id: "viperPoison", title: "蝮尸之毒", desc: "附加中毒状态，持续掉血", icon: "毒", path: "poison" },
  { id: "spiritPattern", title: "灵纹术", desc: "毒气范围扩大，灵纹扩散", icon: "纹", path: "poison" },
  { id: "myriadPoison", title: "万毒混元", desc: "毒气与中毒伤害大幅提升", icon: "万", path: "poison" },
  { id: "corpseRefining", title: "炼尸之法", desc: "定期召唤小鬼助战一段时间", icon: "尸", path: "corpse" },
  { id: "soulFire", title: "玄魂阴火", desc: "基础魂魄攻击力提升", icon: "火", path: "corpse" },
  { id: "ghostBanner", title: "鬼罗幡", desc: "立幡布阵，范围内全攻击提升", icon: "幡", path: "corpse" },
  { id: "soulCapture", title: "摄魂诀", desc: "基础魂魄生成间隔缩短", icon: "魂", path: "corpse" },
  { id: "dayan", title: "大衍诀", desc: "剑速 / 毒气频率 / 魂魄生成加快", icon: "衍", path: "common" },
  { id: "windRiding", title: "御风诀", desc: "身法轻灵，移动速度 +12%", icon: "风", path: "common" },
  { id: "elephantArmor", title: "象甲功", desc: "护体减伤增强，气血上限 +10", icon: "甲", path: "common" },
  { id: "spiritSense", title: "灵识术", desc: "灵石与丹药吸附范围扩大", icon: "识", path: "common" },
];

const MAX_UPGRADE_LEVEL: Partial<Record<UpgradeId, number>> = {
  giantSword: 4,
  gengArray: 4,
  swordIntent: 6,
  viperPoison: 4,
  spiritPattern: 4,
  myriadPoison: 6,
  corpseRefining: 4,
  soulFire: 6,
  ghostBanner: 4,
  soulCapture: 4,
  dayan: 6,
  windRiding: 5,
  elephantArmor: 6,
  spiritSense: 4,
};

const PAPER = "#f2e9d5";
const INK = "#1c1a17";
const CINNABAR = "#b23a2b";
const JADE = "#3f6f63";
const GOLD = "#c8a45c";
const SOUL = "#62507a";

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function rand() {
  return Math.random();
}

function emptyLevels(): Record<UpgradeId, number> {
  return {
    ...oilLevels,
    giantSword: 0, gengArray: 0, swordIntent: 0,
    viperPoison: 0, spiritPattern: 0, myriadPoison: 0,
    corpseRefining: 0, soulFire: 0, ghostBanner: 0, soulCapture: 0,
    dayan: 0, windRiding: 0, elephantArmor: 0, spiritSense: 0,
  };
}

/** 炼气 13 层 → 筑基/结丹/元婴各初中后（每 5 级一小境）→ 化神 10 层 */
export function getRealm(level: number): RealmInfo {
  const l = Math.max(1, Math.floor(level));
  const cn13 = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二", "十三"];
  if (l <= 13) {
    return {
      major: "炼气期", stage: `${cn13[l - 1]}层`, full: `炼气期·${cn13[l - 1]}层`,
      breakthrough: l === 14, majorName: "炼气期",
    };
  }
  const stages = ["初期", "中期", "后期"];
  const majors = [
    { name: "筑基期", start: 14, breakthrough: l === 14 },
    { name: "结丹期", start: 29, breakthrough: l === 29 },
    { name: "元婴期", start: 44, breakthrough: l === 44 },
  ];
  for (const m of majors) {
    if (l >= m.start && l < m.start + 15) {
      const idx = Math.min(2, Math.floor((l - m.start) / 5));
      return {
        major: m.name, stage: stages[idx], full: `${m.name}·${stages[idx]}`,
        breakthrough: m.breakthrough, majorName: m.name,
      };
    }
  }
  const hs = Math.min(10, l - 58);
  const cn = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"][hs - 1];
  return {
    major: "化神期", stage: `${cn}层`, full: `化神期·${cn}层`,
    breakthrough: l === 59, majorName: "化神期",
  };
}

export function createGameState(): GameState {
  const initialState: GameState = {
    landscape: landscape(),
    oil: null,
    wild: createWildState(),
    eliteWave: -1,
    status: "menu",
    time: 0,
    path: "sword",
    level: 1,
    xp: 0,
    xpNeed: 6,
    kills: 0,
    spiritStones: 0,
    hp: 100,
    maxHp: 100,
    player: {
      x: GAME_W / 2, y: GAME_H / 2, dirX: 0, dirY: 0, facing: 1, heading: 2,
      moved: false, invuln: 0, walking: false, walkPhase: 0,
      castLeft: 0, nextGesture: 0, fallLeft: 0, hurtLeft: 0, airTime: 0, motion: still(2),
    },
    stick: { active: false, touchId: null, originX: 0, originY: 0, curX: 0, curY: 0, scaleY: 1 },
    enemies: [],
    deaths: [],
    orbs: [],
    drops: [],
    swords: [{ angle: 0, hitTimes: {} }],
    souls: [],
    minions: [],
    banners: [],
    particles: [],
    floats: [],
    spawnTimer: 0.4,
    dropTimer: 5,
    bossTimer: 42,
    poisonTimer: 0,
    soulTimer: 0.4,
    minionTimer: 5,
    bannerTimer: 10,
    swordSpin: 0,
    levels: emptyLevels(),
    buffs: { shield: 0, haste: 0, swordBurst: 0, poisonBurst: 0, soulBurst: 0 },
    upgrades: [],
    bannerFlash: "",
    bannerFlashLife: 0,
    flash: 0,
    nextId: 1,
    lastDrop: "",
  };
  return initialState;
}

export function startGame(state: GameState, path: PathId = state.path) {
  const fresh = createGameState();
  Object.assign(state, fresh);
  state.path = path;
  state.status = "playing";
  // 落在开局吸附范围外，向下飞行即可拾取。
  state.drops.push({ id: state.nextId++, kind: "windCharm", x: state.player.x + 28, y: state.player.y + 91, life: 20 });
}

const oilOps: OilOps = {
  create: makeEnemy, hurt: damagePlayer, release: setStickEnd, label: addFloat, collect: applyDrop,
  hit: (s, e, amount, color, fixed) => damageEnemy(s, e, amount, color, true, undefined, undefined, fixed),
};

export function startOil(state: GameState, path: PathId) {
  startGame(state, path);
  state.oil = makeOil();
  state.landscape = landscape(true);
  hint(state, "两篓已过秤。收好井底的灯芯。");
}

export function chooseOil(state: GameState, choice: "save" | "pass") {
  takeChoice(state, choice, oilOps);
}

export function retryOil(state: GameState) {
  if (!state.oil || state.status !== "gameover") return;
  if (state.oil.snapshot) restorePoint(state);
  else {
    const setting = state.oil.hitStop;
    startOil(state, state.path);
    state.oil.hitStop = setting;
  }
}

function makeEnemy(state: GameState, kind: Enemy["kind"], x: number, y: number,
  rank: Rank = kind === "demon" ? "boss" : "common"): Enemy {
  const t = state.time;
  const scale = 1 + Math.min(0.9, t / 150);
  const base: Record<Enemy["kind"], { hp: number; speed: number; damage: number; xp: number; radius: number; scale: number }> = {
    wolf: { hp: 20, speed: 42, damage: 7, xp: 2, radius: 12, scale: 2.4 },
    spider: { hp: 16, speed: 54, damage: 5, xp: 2, radius: 10, scale: 2.2 },
    corpse: { hp: 34, speed: 28, damage: 10, xp: 3, radius: 13, scale: 2.5 },
    wraith: { hp: 24, speed: 48, damage: 8, xp: 3, radius: 11, scale: 2.4 },
    demon: { hp: 170, speed: 27, damage: 17, xp: 14, radius: 22, scale: 3.8 },
  };
  const b = base[kind];
  const elite = rank === "elite";
  const radius = elite ? Math.max(16, b.radius + 5) : b.radius;
  const hp = Math.round(b.hp * scale * (elite ? 2.6 : 1));
  return {
    id: state.nextId++, kind, rank,
    x, y,
    hp, maxHp: hp,
    speed: b.speed * (1 + Math.min(0.35, t / 300)),
    damage: Math.round(b.damage * (1 + Math.min(0.7, t / 180)) * (elite ? 1.4 : 1)),
    xp: b.xp + (elite ? 4 : 0), radius, scale: b.scale * (radius / b.radius),
    heading: octant(state.player.x - x, state.player.y - y),
    stride: 0, attack: 0, hitX: 0, hitY: 0,
    hitFlash: 0, poisonTime: 0, poisonTick: 0, poisonDps: 0,
    phase: rand() * Math.PI * 2,
  };
}

export function getHudSnapshot(state: GameState): HudSnapshot {
  const l = state.levels;
  const learned: HudSnapshot["learned"] = [];
  for (const opt of state.oil ? oilLearned(state) : UPGRADE_POOL) {
    if (l[opt.id] > 0) learned.push({ option: opt, level: l[opt.id] });
  }
  return {
    oil: state.oil ? oilHud(state, state.oil) : null,
    status: state.status,
    hasMoved: state.player.moved,
    path: state.path,
    hp: Math.round(state.hp),
    maxHp: Math.round(state.maxHp),
    level: state.level,
    xp: state.xp,
    xpNeed: state.xpNeed,
    kills: state.kills,
    spiritStones: state.spiritStones,
    seconds: Math.floor(state.time),
    wave: 1 + Math.floor(state.time / 25),
    realm: getRealm(state.level),
    upgrades: state.upgrades,
    shieldLeft: Math.ceil(state.buffs.shield),
    hasteLeft: Math.max(0, Math.ceil(state.buffs.haste - 1e-6)),
    bannerActive: insideBanner(state),
    armor: l.elephantArmor,
    learned,
    lastDrop: state.lastDrop,
  };
}

const STICK_DEAD_ZONE = 5;
const STICK_TRAVEL = 36;

export function setStickStart(state: GameState, x: number, y: number, touchId: number | null = null, scaleY = 1) {
  const s = state.stick;
  if (state.status !== "playing" || s.active || !Number.isFinite(x) || !Number.isFinite(y)) return;
  s.active = true;
  s.touchId = touchId;
  s.originX = s.curX = x;
  s.originY = s.curY = y;
  s.scaleY = Number.isFinite(scaleY) && scaleY > 0 ? scaleY : 1;
}

export function setStickMove(state: GameState, x: number, y: number) {
  const s = state.stick;
  if (!s.active || state.status !== "playing" || !Number.isFinite(x) || !Number.isFinite(y)) return;
  s.curX = x;
  s.curY = y;
}

export function setStickEnd(state: GameState) {
  const { stick: s, player: p } = state;
  s.active = false;
  s.touchId = null;
  s.curX = s.originX;
  s.curY = s.originY;
  p.dirX = p.dirY = 0;
  p.walking = false;
}

function sampleStick(state: GameState, dt: number) {
  const { stick: s, player: p } = state;
  if (!s.active) return 0;
  const dx = s.curX - s.originX;
  const dy = (s.curY - s.originY) * s.scaleY;
  const distance = Math.hypot(dx, dy);
  if (distance <= STICK_DEAD_ZONE) {
    p.dirX = p.dirY = 0;
    return 0;
  }
  p.heading = octant(dx, dy, p.walking ? p.heading : undefined);
  [p.dirX, p.dirY] = DIRECTIONS[p.heading];
  // 每帧根据固定圆心与当前触点计算推量。保持推杆时无需新的触摸事件。
  const tilt = Math.min(1, (distance - STICK_DEAD_ZONE) / (STICK_TRAVEL - STICK_DEAD_ZONE));
  const speed = 108 * (1 + state.levels.windRiding * 0.12) * (state.buffs.haste > 0 ? 1.45 : 1);
  return dt * speed * tilt * (state.oil ? oilSpeed(state, p.dirX, p.dirY) : 1);
}

function pickUpgrades(state: GameState): UpgradeOption[] {
  const pathOpts = UPGRADE_POOL.filter(
    (o) => o.path === state.path && state.levels[o.id] < (MAX_UPGRADE_LEVEL[o.id] ?? 6),
  );
  const commonOpts = UPGRADE_POOL.filter(
    (o) => o.path === "common" && state.levels[o.id] < (MAX_UPGRADE_LEVEL[o.id] ?? 6),
  );
  const shuffle = <T,>(arr: T[]) => arr.slice().sort(() => rand() - 0.5);
  const chosen: UpgradeOption[] = [];
  const p = shuffle(pathOpts);
  const c = shuffle(commonOpts);
  if (p.length) chosen.push(p[0]);
  if (c.length) chosen.push(c[0]);
  for (const opt of shuffle([...p.slice(1), ...c.slice(1), ...p, ...c])) {
    if (chosen.length >= 3) break;
    if (!chosen.some((x) => x.id === opt.id)) chosen.push(opt);
  }
  if (chosen.length < 3) {
    for (const opt of UPGRADE_POOL) {
      if (chosen.length >= 3) break;
      if (!chosen.some((x) => x.id === opt.id)) chosen.push(opt);
    }
  }
  return chosen;
}

export function applyUpgrade(state: GameState, id: UpgradeId) {
  const chosen = state.upgrades.find(o => o.id === id);
  if (state.oil && (state.status !== "levelup" || !chosen || state.levels[id])) return;
  if (!state.oil && id in oilLevels) return;
  state.levels[id] += 1;
  if (state.oil) {
    if (id === "ghostBanner") state.bannerTimer = 0;
    breathe(state);
  }
  if (id === "corpseRefining" && state.levels.corpseRefining === 1) {
    // 领悟后第一帧凝魂，后续仍按原技能间隔召唤。
    state.minionTimer = 0;
  }
  if (id === "gengArray") {
    state.swords.push({ angle: Math.PI * state.swords.length, hitTimes: {} });
  }
  if (id === "elephantArmor") {
    state.maxHp += 10;
    state.hp += 10;
  }
  state.status = "playing";
  state.upgrades = [];
  const name = chosen?.title ?? UPGRADE_POOL.find((o) => o.id === id)?.title ?? "功法";
  addFloat(state, state.player.x, state.player.y - 34, `${name}有成`, CINNABAR, 1.5);
  spawnInkParticles(state, state.player.x, state.player.y, CINNABAR, 18);
  state.flash = 0.35;
}

function addFloat(state: GameState, x: number, y: number, text: string, color: string, life = 1.2) {
  state.floats.push({ x, y, text, color, life });
  if (state.floats.length > 26) state.floats.shift();
}

function spawnInkParticles(state: GameState, x: number, y: number, color: string, count: number) {
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const sp = 24 + rand() * 70;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 12,
      color, life: 0.4 + rand() * 0.5, size: 2 + rand() * 3,
    });
  }
  if (state.particles.length > 140) state.particles.splice(0, state.particles.length - 140);
}

function insideBanner(state: GameState) {
  return state.banners.some((b) => Math.hypot(state.player.x - b.x, state.player.y - b.y) < b.radius);
}

function damageEnemy(state: GameState, e: Enemy, raw: number, color: string, showText = true,
  dx = e.x - state.player.x, dy = e.y - state.player.y, fixed = false) {
  if (e.hp <= 0) return;
  const o = state.oil, boss = o?.elite === e.id ? o.boss : null;
  if (boss?.phase === "intro") return;
  let factor = boss ? oilBossMultiplier(boss) : 1;
  const mob = o?.mobs[e.id];
  if (mob?.move === "hammer" && dx * Math.cos(mob.angle) + dy * Math.sin(mob.angle) < 0) factor = .6;
  const bannerMul = insideBanner(state) ? 1.35 + state.levels.ghostBanner * 0.15 : 1;
  let dmg = fixed ? raw : Math.max(1, Math.round(raw * bannerMul * factor));
  if (boss?.demo && boss.round <= 1 && boss.phase !== "broken") dmg = Math.min(dmg, e.hp - 1);
  if (dmg <= 0) return;
  if (o && state.path === "corpse" && !fixed && (!o.lamp || state.time >= o.lamp.lockedUntil)) setLamp(state, e, state.time + 6);
  e.hp -= dmg;
  e.hitFlash = 0.16;
  const d = Math.hypot(dx, dy);
  e.hitX = d > 0 ? dx / d : -DIRECTIONS[e.heading][0];
  e.hitY = d > 0 ? dy / d : -DIRECTIONS[e.heading][1];
  // 一次后坐中可多次受伤。保留每次判定和火花，不反复重置身体位置。
  if (!e.recoil || e.recoil.left <= 0) {
    e.recoil = { x: e.hitX, y: e.hitY, left: .16 };
  }
  if (showText) {
    const close = Math.abs(e.x - state.player.x) < 44 && Math.abs(e.y - state.player.y) < 55;
    const tx = close ? state.player.x - 37 : e.x;
    let ty = e.y - (e.rank === "boss" ? 86 : e.rank === "elite" ? 69 : e.radius * 1.7 + 7);
    for (let i = state.floats.length - 1; i >= 0; i--) {
      const f = state.floats[i];
      if (f.impact && f.life > 0.25 && Math.abs(f.x - tx) < 26 && Math.abs(f.y - ty) < 20) ty = f.y - 21;
    }
    const maxRise = e.rank === "boss" || e.rank === "elite" ? 95 : 69;
    addFloat(state, tx, Math.max(ty, e.y - e.radius - maxRise), `${dmg}`, color, 0.9);
    state.floats[state.floats.length - 1].impact = { x: e.x, y: e.y, angle: Math.atan2(e.hitY, e.hitX), radius: e.radius };
  }
  if (e.hp <= 0) killEnemy(state, e);
}

function placeOrb(orbs: Orb[], orb: Orb) {
  if (orbs.length < MAX_ORBS) {
    orbs.push(orb);
    return;
  }
  // 原地久战时将新增修为并入最近的灵石，限制场内数量。
  let nearest = orbs[0], best = Infinity;
  for (const other of orbs) {
    const dist = (orb.x - other.x) ** 2 + (orb.y - other.y) ** 2;
    if (dist < best) { nearest = other; best = dist; }
  }
  nearest.value += orb.value;
}

function killEnemy(state: GameState, e: Enemy) {
  state.kills += 1;
  if (state.oil) {
    const o = state.oil;
    giveWick(state);
    spreadMist(state, e);
    delete o.mobs[e.id]; delete o.marks[e.id];
    if (e.id === o.elite) {
      o.elite = 0; o.boss = null; o.reward = false; o.ward = 0;
      if (e.kind === "demon") o.defeated = state.time;
    }
  }
  // 只保留死亡瞬间的画面数据。追击、寻敌、碰撞都不读这组残影。
  if (state.deaths.length >= MAX_DEATHS) state.deaths.shift();
  state.deaths.push({
    kind: e.kind, rank: e.rank, x: e.x, y: e.y, radius: e.radius, scale: e.scale,
    heading: e.heading, hitX: e.hitX, hitY: e.hitY, progress: 0, motion: e.motion,
  });
  spawnInkParticles(state, e.x, e.y, INK, 8);
  if (e.kind === "demon") {
    spawnInkParticles(state, e.x, e.y, CINNABAR, 20);
    addFloat(state, e.x, e.y - 26, state.oil ? "夔影散去" : "流波夔伏诛", CINNABAR, 1.6);
  }
  const orbCount = e.kind === "demon" ? 6 : 1 + (rand() < 0.25 ? 1 : 0);
  for (let i = 0; i < orbCount; i++) {
    placeOrb(state.orbs, {
      id: state.nextId++,
      x: e.x + (rand() - 0.5) * 20,
      y: e.y + (rand() - 0.5) * 20,
      value: e.kind === "demon" ? 5 : e.xp,
      tier: e.kind === "demon" ? "gold" : e.kind === "corpse" || e.kind === "wraith" ? "azure" : "jade",
    });
  }
  const chance = e.kind === "demon" ? 1 : 0.15;
  if (rand() < chance) {
    const pool = state.oil ? COMMON_DROPS.filter(k => k !== "foundationPill" && k !== "corePill") as DropKind[] : COMMON_DROPS.slice();
    if (state.path === "sword") pool.push("swordStone", "swordStone");
    if (state.path === "poison") pool.push("poisonSac", "poisonSac");
    if (state.path === "corpse") pool.push("soulCrystal", "soulCrystal");
    state.drops.push({
      id: state.nextId++,
      kind: pool[Math.floor(rand() * pool.length)],
      x: e.x, y: e.y, life: 16,
    });
  }
}

function damagePlayer(state: GameState, raw: number, cause = "你醒在矿棚里，掌心还攥着半截灯芯。") {
  const p = state.player;
  if (p.invuln > 0 || state.buffs.shield > 0) return;
  if (state.oil?.ward) {
    const absorbed = Math.min(raw, state.oil.ward);
    state.oil.ward -= absorbed;
    raw -= absorbed;
    addFloat(state, p.x, p.y - 44, "鸣金 · 抵 " + absorbed, GOLD);
    if (raw <= 0) return;
  }
  const armor = state.levels.elephantArmor * 7;
  const dmg = Math.max(1, Math.round(raw * (60 / (60 + armor))));
  state.hp -= dmg;
  if (state.oil) breathe(state);
  p.invuln = 0.55;
  p.hurtLeft = 0.16;
  p.castLeft = 0;
  state.flash = Math.max(state.flash, 0.42);
  addFloat(state, p.x + 31, p.y - 24, `-${dmg}`, CINNABAR, 1.0);
  if (state.hp <= 0) {
    state.hp = 0;
    if (state.oil) state.oil.death = state.oil.stage === "guard" ? "绞盘咬住一齿，没再往下滑。笼里的人还在等。" : cause;
    state.status = "gameover";
    p.fallLeft = 0.5;
    setStickEnd(state);
  }
}

function gainXp(state: GameState, amount: number) {
  if (state.oil) return oilXp(state, amount);
  state.xp += amount;
  if (state.xp >= state.xpNeed) {
    state.xp -= state.xpNeed;
    state.level += 1;
    state.xpNeed = Math.round(6 + state.level * 2.5 + Math.pow(state.level, 1.25) * 0.5);
    const realm = getRealm(state.level);
    state.upgrades = pickUpgrades(state);
    state.status = "levelup";
    setStickEnd(state);
    if (realm.breakthrough) {
      state.bannerFlash = `${realm.majorName}有成`;
      state.bannerFlashLife = 2.4;
      state.flash = 0.8;
      state.hp = Math.min(state.maxHp, state.hp + 40);
      spawnInkParticles(state, state.player.x, state.player.y, CINNABAR, 24);
      addFloat(state, state.player.x, state.player.y - 44, `突破 · ${realm.majorName}`, CINNABAR, 1.8);
    } else {
      state.bannerFlash = `${realm.full} · 功法领悟`;
      state.bannerFlashLife = 1.6;
    }
  }
}

function nearestEnemy(state: GameState, x: number, y: number, maxDist = 9999): Enemy | null {
  let best: Enemy | null = null;
  let bd = maxDist;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function updateSword(state: GameState, dt: number) {
  const l = state.levels;
  const speed = 2.6 * (1 + l.dayan * 0.15) * (state.buffs.swordBurst > 0 ? 1.6 : 1);
  state.swordSpin += dt * speed;
  const half = getSwordLength(state) / 2;
  const damage = (11 + l.swordIntent * 5) * (1 + l.giantSword * 0.15);
  const orbitR = getSwordRadius(state);
  const hitInterval = 0.42 / (1 + l.dayan * 0.08);
  for (let i = 0; i < state.swords.length; i++) {
    const s = state.swords[i];
    s.angle = state.swordSpin + (i * Math.PI * 2) / state.swords.length;
    const ux = Math.cos(s.angle), uy = Math.sin(s.angle);
    const prevX = Math.cos(s.angle - speed * dt), prevY = Math.sin(s.angle - speed * dt);
    for (let j = 0; j < state.enemies.length; j++) {
      const e = state.enemies[j];
      if (e.hp <= 0) continue;
      const last = s.hitTimes[e.id] ?? -10;
      // 贴着首领转身时，同一把剑在一次掠过中只计一次命中。
      const contactInterval = state.oil && e.kind === "demon" ? 1.22 : hitInterval;
      if (state.time - last < contactInterval) continue;
      const dx = e.x - state.player.x, dy = e.y - state.player.y;
      const d2 = dx * dx + dy * dy;
      const width = e.radius + 2.5;
      if (d2 > (orbitR + half + width) ** 2) continue;
      // 急转时补上两帧间扫过的扇区，避免高速剑尖跳过妖兽。
      let ax = ux, ay = uy;
      const along = dx * ux + dy * uy;
      if (along > 0 && prevX * dy >= prevY * dx && ux * dy <= uy * dx) {
        const d = Math.sqrt(d2);
        ax = dx / d;
        ay = dy / d;
      } else if (dx * prevX + dy * prevY > along) {
        ax = prevX;
        ay = prevY;
      }
      // 向剑身线段投影，剑柄和剑尖均以实际长度为界。
      const projection = clamp(dx * ax + dy * ay, orbitR - half, orbitR + half);
      const sx = state.player.x + ax * projection;
      const sy = state.player.y + ay * projection;
      if ((e.x - sx) ** 2 + (e.y - sy) ** 2 > width ** 2) continue;
      s.hitTimes[e.id] = state.time;
      beginCast(state);
      damageEnemy(state, e, damage, JADE, true, -ay, ax);
      spawnInkParticles(state, sx, sy, JADE, 3);
    }
    // 贴身剑气扫击：防止妖兽贴住修士后飞剑环无法触及
    const bodyR = 30 + l.giantSword * 4;
    const bodyLast = s.hitTimes[-1] ?? -10;
    if (state.time - bodyLast >= hitInterval) {
      let swept = false;
      for (let j = 0; j < state.enemies.length; j++) {
        const e = state.enemies[j];
        if (e.hp <= 0 || state.time - (s.hitTimes[e.id] ?? -10) < hitInterval) continue;
        if (Math.hypot(e.x - state.player.x, e.y - state.player.y) > bodyR + e.radius) continue;
        const oil = state.oil;
        if (oil && e.id === oil.elite && e.kind === "demon") {
          // 铜甲未破时限制贴身补扫。撞柱后切回短间隔，避免整段破甲无法出手。
          const broken = oil.boss?.phase === "broken";
          if (state.time - oil.lastSweep < (broken ? 0.42 : 3.6) || (broken && oil.sweepUsed)) continue;
          oil.lastSweep = state.time;
          if (broken) oil.sweepUsed = true;
        }
        swept = true;
        s.hitTimes[e.id] = state.time;
        damageEnemy(state, e, damage * 0.75, JADE);
      }
      if (swept) {
        beginCast(state);
        s.hitTimes[-1] = state.time;
      }
    }
  }
}

function updatePoison(state: GameState, dt: number) {
  const l = state.levels;
  const radius = getPoisonRadius(state);
  const interval = 0.95 / (1 + l.dayan * 0.16);
  if (state.oil) {
    for (const enemy of state.enemies) if (enemy.hp > 0) poisonEntry(state, enemy, oilOps);
  }
  const pulseDamage = ((state.oil ? 4 : 2.2) + l.myriadPoison * 1.6) * (state.buffs.poisonBurst > 0 ? 1.8 : 1);
  state.poisonTimer -= dt;
  if (state.poisonTimer <= 0) {
    state.poisonTimer = interval;
    beginCast(state);
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (Math.hypot(e.x - state.player.x, e.y - state.player.y) > radius + e.radius) continue;
      damageEnemy(state, e, pulseDamage, JADE);
      if (l.viperPoison > 0 && e.hp > 0) {
        e.poisonTime = 4.0;
        e.poisonDps = 2.6 + l.viperPoison * 2.1 + l.myriadPoison * 1.3;
      }
    }
  }
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.poisonTime <= 0 || e.hp <= 0) continue;
    e.poisonTime -= dt;
    e.poisonTick -= dt;
    if (e.poisonTick <= 0) {
      e.poisonTick = 0.8;
      damageEnemy(state, e, e.poisonDps * 0.8, JADE, false);
      addFloat(state, e.x, e.y - e.radius - 15, "毒", "#3b7a55", 0.7);
    }
  }
}

function updateCorpse(state: GameState, dt: number) {
  const l = state.levels;
  const soulInterval = Math.max(0.32, (1.55 - l.soulCapture * 0.14) / (1 + l.dayan * 0.14));
  const soulDamage = 8 + l.soulFire * 5 + (state.buffs.soulBurst > 0 ? 8 : 0);
  state.soulTimer -= dt;
  if (state.soulTimer <= 0) {
    state.soulTimer = soulInterval;
    const target = nearestEnemy(state, state.player.x, state.player.y, 260);
    if (target) {
      beginCast(state);
      const dx = target.x - state.player.x;
      const dy = target.y - state.player.y;
      const d = Math.hypot(dx, dy) || 1;
      state.souls.push({
        id: state.nextId++, x: state.player.x, y: state.player.y - 10,
        vx: (dx / d) * 165, vy: (dy / d) * 165,
        damage: soulDamage, life: 3.5, targetId: target.id,
      });
    }
  }
  for (let i = state.souls.length - 1; i >= 0; i--) {
    const s = state.souls[i];
    s.life -= dt;
    const target = state.enemies.find((e) => e.id === s.targetId && e.hp > 0)
      ?? nearestEnemy(state, s.x, s.y, 180);
    if (target) {
      const dx = target.x - s.x;
      const dy = target.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      s.vx += ((dx / d) * 185 - s.vx) * Math.min(1, dt * 6);
      s.vy += ((dy / d) * 185 - s.vy) * Math.min(1, dt * 6);
      if (d < target.radius + 8) {
        const power = state.oil && target.kind === "demon" ? s.damage + 3 : s.damage;
        damageEnemy(state, target, power, SOUL, true, s.vx, s.vy);
        spawnInkParticles(state, s.x, s.y, SOUL, 4);
        state.souls.splice(i, 1);
        continue;
      }
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0) state.souls.splice(i, 1);
  }

  if (l.corpseRefining > 0) {
    state.minionTimer -= dt;
    if (state.minionTimer <= 0) {
      state.minionTimer = Math.max(3.2, 7.5 - l.corpseRefining * 0.9);
      const maxLife = 8 + l.corpseRefining * 1.5;
      const side = rand() < 0.5 ? -1 : 1;
      state.minions.push({
        id: state.nextId++,
        x: state.player.x + side * 32,
        y: state.player.y + (rand() - 0.5) * 30,
        damage: 6 + l.corpseRefining * 3,
        life: maxLife, maxLife, facing: side, strike: 0, attackCd: 0.35,
        phase: rand() * 6,
      });
      if (!state.floats.some((f) => f.text === "炼尸之法有成")) {
        addFloat(state, state.player.x, state.player.y - 30, "炼尸", SOUL, 0.9);
      }
    }
  }
  for (let i = state.minions.length - 1; i >= 0; i--) {
    const m = state.minions[i];
    m.life -= dt;
    if (m.life <= 0) {
      state.minions.splice(i, 1);
      continue;
    }
    m.attackCd -= dt;
    m.strike = Math.max(0, m.strike - dt);
    const lamp = state.oil?.lamp;
    const target = lamp ? nearestEnemy(state, lamp.x, lamp.y, 96) : nearestEnemy(state, m.x, m.y, 320);
    const dx = (target ?? lamp ?? state.player).x - m.x;
    const dy = (target ?? lamp ?? state.player).y - m.y;
    const d = Math.hypot(dx, dy);
    const reach = target ? target.radius + 10 : 40;
    if (m.strike <= 0 && Math.abs(dx) > 2) m.facing = Math.sign(dx);
    if (d > reach + 1e-5) {
      // 留出挥刀间距。失去目标时跟回修士身边。
      const step = Math.min(d - reach, (target ? 88 : 172) * dt);
      m.x += (dx / d) * step;
      m.y += (dy / d) * step;
    } else if (target && m.attackCd <= 0 && m.life > 0.62) {
      // 流波夔的重甲让常驻刀鬼必须先收刀，守灯的两记短斩仍按原节奏。
      m.attackCd = state.oil && target.kind === "demon" && m.remaining === undefined ? 1.55 : 0.65;
      m.strike = 0.24;
      damageEnemy(state, target, m.damage, SOUL, true, dx, dy);
      if (m.remaining !== undefined && --m.remaining === 0) m.life = .35;
    }
  }

  if (l.ghostBanner > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) {
      state.bannerTimer = Math.max(8, 14 - l.ghostBanner * 1.2);
      state.banners.push({
        id: state.nextId++,
        x: state.player.x, y: state.player.y,
        life: 10 + l.ghostBanner * 2,
        radius: 90 + l.ghostBanner * 10,
        bonus: 0.35 + l.ghostBanner * 0.15,
      });
      addFloat(state, state.player.x, state.player.y - 36, "立鬼罗幡", CINNABAR, 1.3);
      spawnInkParticles(state, state.player.x, state.player.y, CINNABAR, 12);
    }
  }
  for (let i = state.banners.length - 1; i >= 0; i--) {
    state.banners[i].life -= dt;
    if (state.banners[i].life <= 0) state.banners.splice(i, 1);
  }
}

function applyDrop(state: GameState, d: Drop) {
  state.lastDrop = `${DROP_INFO[d.kind].name}·${DROP_INFO[d.kind].desc}`;
  switch (d.kind) {
    case "elixir": {
      const heal = 30;
      state.hp = Math.min(state.maxHp, state.hp + heal);
      addFloat(state, d.x, d.y - 10, `丹药 +${heal}`, CINNABAR, 1.2);
      break;
    }
    case "spiritStone":
      addFloat(state, d.x, d.y - 10, "灵石 +修为", JADE, 1.0);
      gainXp(state, 8);
      break;
    case "foundationPill":
      state.hp = Math.min(state.maxHp, state.hp + 12);
      addFloat(state, d.x, d.y - 10, "筑基丹 +修为", GOLD, 1.4);
      gainXp(state, 18);
      break;
    case "corePill":
      addFloat(state, d.x, d.y - 10, "结丹丹 +大修为", CINNABAR, 1.5);
      gainXp(state, 28);
      break;
    case "talisman":
      state.buffs.shield = 7;
      addFloat(state, d.x, d.y - 10, "护身符箓", GOLD, 1.2);
      break;
    case "windCharm":
      state.buffs.haste = HASTE_TIME;
      addFloat(state, d.x, d.y - 28, "轻身符 · 加速45%", "#126865", 1.2);
      break;
    case "swordStone":
      state.buffs.swordBurst = 6;
      addFloat(state, d.x, d.y - 10, "剑意迸发", JADE, 1.2);
      break;
    case "poisonSac":
      state.buffs.poisonBurst = 7;
      addFloat(state, d.x, d.y - 10, "毒雾扩散", "#3b7a55", 1.2);
      break;
    case "soulCrystal":
      state.buffs.soulBurst = 7;
      addFloat(state, d.x, d.y - 10, "魂晶增幅", SOUL, 1.2);
      break;
  }
  spawnInkParticles(state, d.x, d.y, GOLD, 6);
}

function removeEnemy(state: GameState, index: number) {
  const id = state.enemies[index].id;
  clearWild(state, id);
  for (const sword of state.swords) delete sword.hitTimes[id];
  state.enemies.splice(index, 1);
}

function pruneEnemies(state: GameState, cameraX: number, cameraY: number) {
  const { player, enemies } = state;
  const limit = (GAME_H * 1.5) ** 2;
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.hp <= 0) {
      removeEnemy(state, i);
    } else if ((e.x - player.x) ** 2 + (e.y - player.y) ** 2 > limit) {
      if (e.kind === "demon") {
        // 妖王绕回屏幕侧边，保留血量、索敌 ID 和身上的状态。
        clearWild(state, e.id);
        e.attack = 0;
        e.x = cameraX + (e.x < player.x ? -32 : GAME_W + 32);
        e.y = cameraY + HUD_BOTTOM + 60;
      } else {
        removeEnemy(state, i);
      }
    }
  }
  while (enemies.length > MAX_ENEMIES) {
    let index = 0, farthest = -1;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.kind === "demon") continue;
      const d = (e.x - player.x) ** 2 + (e.y - player.y) ** 2;
      if (d > farthest) { index = i; farthest = d; }
    }
    removeEnemy(state, index);
  }
}

// 每类妖兽一个完整步态周期经过的逻辑距离，不改变速度或碰撞判定。
const STRIDE_LENGTH = { wolf: 22, spider: 16, corpse: 19, wraith: 36, demon: 32 };

function updateFoe(state: GameState, e: Enemy, dt: number) {
  if (e.hp <= 0) return;
  if (e.hitFlash > 0) {
    // 受击停顿只冻结这只妖兽，妖王更快恢复。剩余帧时间继续推进原动作。
    const hold = e.kind === "demon" ? 0.022 : 0.072;
    const blocked = Math.max(0, e.hitFlash - (0.16 - hold));
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    dt -= blocked;
    if (dt <= 0) return;
  }
  if (wildBusy(state, e)) return;
  const dx = state.player.x - e.x;
  const dy = state.player.y - e.y;
  const d = Math.hypot(dx, dy);
  if (e.attack > 0 || d <= e.radius + 16) {
    // 起手锁定八向之一，过半时仅判定一次，玩家可后撤或横移躲过。
    const prev = e.attack;
    if (prev === 0 && d > 0) e.heading = octant(dx, dy);
    e.attack += dt / ATTACK_DURATION[e.kind];
    if (prev < 0.5 && e.attack >= 0.5) {
      const [ux, uy] = DIRECTIONS[e.heading];
      const reach = e.radius + (e.kind === "demon" ? 24 : 19);
      if (d <= reach && (d < e.radius || dx * ux + dy * uy >= d * 0.45)) {
        damagePlayer(state, e.damage);
      }
    }
    if (e.attack >= 1) e.attack = 0;
    return;
  }
  // 追击保留转向余量，起手则按目标实际方向锁定。
  const drift = Math.sin(state.time * 2 + e.phase) * Math.min(e.speed * 0.24, 8);
  const vx = dx * e.speed - dy * drift;
  const vy = dy * e.speed + dx * drift;
  e.heading = octant(vx, vy, e.heading);
  const [ux, uy] = DIRECTIONS[e.heading];
  const step = e.speed * dt;
  e.x += ux * step;
  e.y += uy * step;
  e.stride = (e.stride + step / STRIDE_LENGTH[e.kind]) % 1;
}

export function updateGame(state: GameState, dtMs: number) {
  let dt = Math.min(dtMs, 50) / 1000;
  if (state.status !== "playing" || !(dt > 0)) return;
  if (state.oil?.freeze) {
    const stop = Math.min(dt, state.oil.freeze);
    state.oil.freeze -= stop;
    dt -= stop;
    if (dt <= 0) return;
  }
  state.time += dt;
  const p = state.player;
  const step = sampleStick(state, dt);
  p.walking = step > 0;
  p.airTime = p.walking ? p.airTime + dt : 0;
  if (step > 0) {
    p.moved = true;
    if (p.dirX) p.facing = Math.sign(p.dirX);
    p.x += p.dirX * step;
    p.y += p.dirY * step;
    if (state.oil) confine(state);
    p.walkPhase = (p.walkPhase + (dt * .52 + step / 170) * 2 * Math.PI) % (2 * Math.PI);
  }
  const cameraX = p.x - GAME_W / 2;
  const cameraY = p.y - GAME_H / 2;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.hurtLeft > 0) p.hurtLeft = Math.max(0, p.hurtLeft - dt);
  for (const e of state.enemies) {
    if (e.recoil && e.recoil.left > 0) e.recoil.left = Math.max(0, e.recoil.left - dt);
  }
  if (p.castLeft > 0) p.castLeft = Math.max(0, p.castLeft - dt);
  if (state.buffs.shield > 0) state.buffs.shield -= dt;
  if (state.buffs.haste > 0) {
    state.buffs.haste -= dt;
    if (state.buffs.haste < 1e-6) state.buffs.haste = 0;
  }
  if (state.buffs.swordBurst > 0) state.buffs.swordBurst -= dt;
  if (state.buffs.poisonBurst > 0) state.buffs.poisonBurst -= dt;
  if (state.buffs.soulBurst > 0) state.buffs.soulBurst -= dt;
  if (state.bannerFlashLife > 0) state.bannerFlashLife -= dt;

  if (state.oil) {
    oilTurn(state, dt, oilOps);
  } else updateEndlessSpawns(state, dt, cameraX, cameraY);
  if (state.hp > 0) updateCombat(state, dt, cameraX, cameraY);
  updateLandscape(state);
  updateMotion(state, dt);
}

function updateEndlessSpawns(state: GameState, dt: number, cameraX: number, cameraY: number) {
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    state.spawnTimer = Math.max(0.42, 1.35 - state.time / 190);
    const side = Math.floor(rand() * 4);
    let x = 0, y = 0;
    if (side === 0 || side === 2) {
      x = cameraX + rand() * GAME_W;
      y = cameraY + (side === 0 ? HUD_BOTTOM - 20 : GAME_H + 20);
    } else {
      x = cameraX + (side === 1 ? GAME_W + 20 : -20);
      y = cameraY + HUD_BOTTOM + rand() * (GAME_H - HUD_BOTTOM);
    }
    const r = rand();
    // 12 秒起每隔 16 秒把下一只普通怪替换成精英，不额外增加刷怪密度。
    const wave = Math.floor((state.time - 12) / 16);
    if (wave > state.eliteWave) {
      state.eliteWave = wave;
      const kind = ELITE_CYCLE[wave % ELITE_CYCLE.length];
      state.enemies.push(makeEnemy(state, kind, x, y, "elite"));
      state.bannerFlash = "精英 · " + BEASTS[beastIndex(kind, "elite")].name;
      state.bannerFlashLife = 1.55;
    } else {
      const kind = r < 0.34 ? "wolf" : r < 0.62 ? "spider" : r < 0.82 ? "corpse" : "wraith";
      state.enemies.push(makeEnemy(state, kind, x, y));
    }
    if (state.time > 35 && rand() < 0.22) {
      state.enemies.push(makeEnemy(state, "wolf", x + (rand() - 0.5) * 30, y + (rand() - 0.5) * 30));
    }
  }
  state.bossTimer -= dt;
  if (state.bossTimer <= 0) {
    state.bossTimer = 48;
    state.enemies.push(makeEnemy(state, "demon", cameraX + (rand() < 0.5 ? -32 : GAME_W + 32), cameraY + HUD_BOTTOM + 60));
    state.bannerFlash = "首领 · 流波夔";
    state.bannerFlashLife = 1.8;
  }
  state.dropTimer -= dt;
  if (state.dropTimer <= 0) {
    state.dropTimer = 7 + rand() * 4;
    state.drops.push({
      id: state.nextId++,
      kind: COMMON_DROPS[Math.floor(rand() * COMMON_DROPS.length)],
      x: cameraX + 32 + rand() * (GAME_W - 64),
      y: cameraY + HUD_BOTTOM + 30 + rand() * (GAME_H - HUD_BOTTOM - 90),
      life: 18,
    });
  }

}

function updateCombat(state: GameState, dt: number, cameraX: number, cameraY: number) {
  const p = state.player, l = state.levels;
  for (let i = state.deaths.length - 1; i >= 0; i--) {
    const death = state.deaths[i];
    death.progress += dt / (death.kind === "demon" ? 0.68 : 0.46);
    if (death.progress >= 1) state.deaths.splice(i, 1);
  }
  if (!state.oil) {
    updateWild(state, dt, damagePlayer);
    if (state.hp <= 0) return;
    for (let i = 0; i < state.enemies.length; i++) {
      updateFoe(state, state.enemies[i], dt);
      if (state.hp <= 0) return;
    }
  }

  if (state.oil && !state.oil.defeated) updateOilSkill(state, oilOps);
  if (state.path === "sword") updateSword(state, dt);
  else if (state.path === "poison") updatePoison(state, dt);
  else updateCorpse(state, dt);
  pruneEnemies(state, cameraX, cameraY);

  // 灵石与掉落吸附
  const magnet = 58 + l.spiritSense * 24;
  for (let i = state.orbs.length - 1; i >= 0; i--) {
    const o = state.orbs[i];
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > GAME_H * 2) {
      state.orbs.splice(i, 1);
      continue;
    }
    if (d < magnet) {
      const pull = 165 + (magnet - d) * 2;
      o.x += (dx / d) * pull * dt;
      o.y += (dy / d) * pull * dt;
    }
    if (d < 14) {
      state.spiritStones += o.value;
      gainXp(state, o.value);
      state.orbs.splice(i, 1);
      if (state.status !== "playing") return;
    }
  }
  for (let i = state.drops.length - 1; i >= 0; i--) {
    const d = state.drops[i];
    d.life -= dt;
    const dx = p.x - d.x;
    const dy = p.y - d.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < magnet * 0.8 && d.life < 999) {
      d.x += (dx / dist) * 110 * dt;
      d.y += (dy / dist) * 110 * dt;
    }
    if (dist < 16) {
      applyDrop(state, d);
      state.drops.splice(i, 1);
      if (state.status !== "playing") return;
    } else if (d.life <= 0) {
      state.drops.splice(i, 1);
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const q = state.particles[i];
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vy += 30 * dt;
    q.life -= dt;
    if (q.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floats.length - 1; i >= 0; i--) {
    const f = state.floats[i];
    f.y -= 24 * dt;
    f.life -= dt;
    if (f.life <= 0) state.floats.splice(i, 1);
  }
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.8);
  if (state.oil) finishOilFrame(state, dt, oilOps);
}

// ============================== 水墨绘制 ==============================

function inView(player: GameState["player"], x: number, y: number, margin: number) {
  return Math.abs(x - player.x) <= GAME_W / 2 + margin && Math.abs(y - player.y) <= GAME_H / 2 + margin;
}

function drawJoystick(ctx: CanvasRenderingContext2D, state: GameState) {
  const s = state.stick;
  if (!s.active || state.status !== "playing") return;
  // 摇杆属于屏幕层，圆心不受镜头或手指越界影响。
  ctx.save();
  ctx.translate(s.originX, s.originY);
  ctx.scale(1, 1 / s.scaleY);
  const dx = s.curX - s.originX;
  const dy = (s.curY - s.originY) * s.scaleY;
  const distance = Math.hypot(dx, dy);
  const pushed = distance > STICK_DEAD_ZONE;
  const k = pushed ? Math.min(1, STICK_TRAVEL / distance) : 0;
  const x = dx * k, y = dy * k;
  const tau = Math.PI * 2;
  // 圆心靠近角色时压低底盘浓度，保留视线。
  const nearHero = Math.hypot(s.originX - GAME_W / 2, (s.originY - GAME_H / 2) * s.scaleY) < 76;
  ctx.globalAlpha = nearHero ? 0.52 : 0.9;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = "rgba(9,47,48,0.32)";
  ctx.strokeStyle = "rgba(255,237,184,0.92)";
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, tau);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const [ux, uy] = DIRECTIONS[i];
    ctx.moveTo(ux * 35, uy * 35);
    ctx.lineTo(ux * 39, uy * 39);
  }
  ctx.stroke();
  if (pushed) {
    ctx.strokeStyle = "rgba(216,255,237,0.75)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.save();
    ctx.rotate(state.player.heading * Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(56, 0);
    ctx.lineTo(43, -6);
    ctx.lineTo(46, 0);
    ctx.lineTo(43, 6);
    ctx.closePath();
    ctx.fillStyle = "#ffe393";
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = "#245b55";
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = "rgba(13,76,73,0.86)";
  ctx.strokeStyle = "#ffe6a6";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, tau);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#e4ffed";
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, tau);
  ctx.fill();
  ctx.restore();
}

export function drawGame(ctx: CanvasRenderingContext2D, state: GameState, art?: PaintSet) {
  ctx.clearRect(0, 0, GAME_W, GAME_H);
  if (state.status === "menu") return;
  const p = state.player;
  const cameraX = p.x - GAME_W / 2;
  const cameraY = p.y - GAME_H / 2;
  ctx.save();
  drawTerrain(ctx, cameraX, cameraY, state, art);

  // 只对世界层应用镜头变换。输入、横幅和受击闪光始终在屏幕空间。
  ctx.save();
  ctx.translate(-cameraX, -cameraY);
  if (state.oil) drawMine(ctx, state, false);
  if (state.path === "poison") drawPoisonAura(ctx, state, art);
  for (const b of state.banners) {
    if (inView(p, b.x, b.y, b.radius + 8)) drawBanner(ctx, b, state.time);
  }
  if (!state.oil) drawWild(ctx, state);
  if (state.path === "sword") drawSwordOrbit(ctx, state, art?.blade);
  drawDeaths(ctx, state, art);
  drawLoot(ctx, state, GAME_W / 2, GAME_H / 2, art?.treasure);

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (inView(p, e.x, e.y, e.radius * 2 + 18)) drawFoe(ctx, state, e, art);
  }
  if (!state.oil) drawThunderRim(ctx, state);

  for (let i = 0; i < state.souls.length; i++) {
    const soul = state.souls[i];
    if (inView(p, soul.x, soul.y, 48)) drawSoulFlight(ctx, soul, state.time, art);
  }
  for (let i = 0; i < state.minions.length; i++) {
    const m = state.minions[i];
    if (inView(p, m.x, m.y, 36)) drawMinion(ctx, state, m, art);
  }

  drawCultivator(ctx, state, PATH_INFO[state.path].color, art);
  if (state.oil) drawMine(ctx, state, true);

  for (let i = 0; i < state.particles.length; i++) {
    const q = state.particles[i];
    if (!inView(p, q.x, q.y, q.size)) continue;
    ctx.globalAlpha = clamp(q.life * 1.5, 0, 1);
    ctx.fillStyle = q.color;
    const size = q.size * Math.min(1, q.life * 3);
    ctx.beginPath();
    if (q.color === INK || q.color === CINNABAR) {
      const tx = q.vx * 0.085, ty = q.vy * 0.085;
      const sx = size * 0.62, sy = size * 0.39;
      ctx.moveTo(q.x - tx, q.y - ty);
      ctx.quadraticCurveTo(q.x - sx, q.y - size, q.x + sx, q.y - sy);
      ctx.lineTo(q.x + size, q.y + sy);
      ctx.lineTo(q.x + sx * 0.4, q.y + sy);
      ctx.quadraticCurveTo(q.x - size, q.y + sx, q.x - tx, q.y - ty);
    } else ctx.arc(q.x, q.y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < state.floats.length; i++) {
    const f = state.floats[i];
    if (!inView(p, f.x, f.y, 80)) continue;
    ctx.save();
    if (f.impact && f.life > 0.58) {
      drawImpact(ctx, state.path, f.impact.x, f.impact.y, f.impact.radius, f.impact.angle, (0.9 - f.life) / 0.32);
    }
    const hit = !!f.impact || f.text === "毒" || f.text.startsWith("-");
    ctx.globalAlpha = clamp(f.life / (hit ? 0.34 : 0.7), 0, 1);
    ctx.font = hit
      ? f.life > 0.75 ? "bold 18px serif" : "bold 15px serif"
      : "bold 13px 'KaiTi','STKaiti',serif";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = hit ? 3.5 : 3;
    ctx.strokeStyle = hit ? state.path === "poison" && !f.text.startsWith("-") ? "#10251e" : "#382117"
      : "rgba(242,233,213,0.9)";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = hit ? f.text.startsWith("-") ? "#ff8f78"
      : state.path === "poison" ? "#e2ff86" : state.path === "corpse" ? "#f2ceff" : "#fff3ad" : f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  ctx.restore();
  drawJoystick(ctx, state);

  const warning = state.oil ? "" : wildHint(state);
  const banner = warning || (state.bannerFlashLife > 0 ? state.bannerFlash : "");
  if (banner && state.status === "playing") {
    ctx.save();
    ctx.globalAlpha = warning ? .96 : clamp(state.bannerFlashLife * 1.6, 0, 0.96);
    const width = 57 + banner.length * 15;
    const x = (GAME_W - width) / 2, right = x + width;
    // 攻击提示随起手方向上下避让。收锋处只用短线，避免挡住下方的怪物。
    const top = warning && state.wild.cast && state.wild.cast.angle > 0 ? GAME_H - 202 : HUD_BOTTOM + 10;
    ctx.fillStyle = warning ? "#fff0d8" : "#fff7e9";
    ctx.beginPath();
    ctx.moveTo(x, top + 4);
    ctx.quadraticCurveTo(x + width * .42, top, right - 12, top + 3);
    ctx.lineTo(right, top + 1);
    ctx.lineTo(right - 8, top + 11);
    ctx.lineTo(right - 3, top + 10);
    ctx.lineTo(right - 9, top + 26);
    ctx.quadraticCurveTo(right - width * .4, top + 30, x + 2, top + 28);
    ctx.lineTo(x + 9, top + 19);
    ctx.lineTo(x, top + 20);
    ctx.lineTo(x + 6, top + 10);
    ctx.fill();
    ctx.strokeStyle = warning ? "#ad5338" : "#947248";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = warning ? "#a22f1c" : "#916938";
    ctx.fillRect(x + 15, top + 14, 3, 3);
    ctx.fillRect(right - 18, top + 14, 3, 3);
    ctx.fillStyle = warning ? "#81281d" : "#213d36";
    ctx.font = "bold 14px 'MojuanScript','KaiTi','STKaiti',serif";
    ctx.textAlign = "center";
    ctx.fillText(banner, GAME_W / 2, top + 20);
    ctx.restore();
  }
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(178,58,43,${state.flash * 0.22})`;
    ctx.fillRect(0, 0, GAME_W, GAME_H);
  }
  ctx.restore();
}
