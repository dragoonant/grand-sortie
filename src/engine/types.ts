// The engine contract. Frozen once tests exist: change it only with the spec (docs/spec/10-rules.md).
// Everything here is plain JSON: no classes, Maps, Sets, functions or undefined in state.
// No DOM, PixiJS or React may be imported anywhere under src/engine/.

export type Id = string;
export type Side = 'player' | 'enemy';
export interface Pos { x: number; y: number }

// ---------- static content (src/data) ----------

export type TerrainId = 'plain' | 'road' | 'forest' | 'city' | 'ruin' | 'mountain' | 'water' | 'base' | 'wall' | 'space' | 'debris';
export interface TerrainDef {
  id: TerrainId;
  name: string;
  /** Movement points a ground unit pays to enter. 99 = impassable to ground units. Flyers always pay 1. */
  moveCost: number;
  /** Percent of damage removed for a unit standing here (ground units on earth, every unit in space). */
  guard: number;
  /** Percent subtracted from the hit chance of attacks against a unit standing here. */
  cover: number;
  /** Percent of max HP and max EN restored at the start of the occupant's own phase. */
  regen: number;
  /** Blocks flyers too (walls, map edge structures). */
  blocksAir: boolean;
}

/** S best, D worst. Multipliers live in tuning.adapt. */
export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';
export type Env = 'air' | 'ground' | 'water' | 'space';
export type Adapt = Record<Env, Rank>;
export type SizeClass = 'S' | 'M' | 'L' | 'XL';

export interface AreaDef {
  /** line: a strip from the firing unit in one of four directions. burst: a diamond around a tile within range. */
  shape: 'line' | 'burst';
  /** line: length in tiles. burst: radius in tiles (0 = one tile). */
  size: number;
  /** line only: total width in tiles (1 or 3). */
  width: number;
  /** If true, allies in the area are hit as well. */
  friendlyFire: boolean;
}

export interface WeaponDef {
  id: Id;
  name: string;
  kind: 'melee' | 'ranged';
  power: number;
  /** Inclusive Manhattan distance band. */
  range: [number, number];
  /** Usable after moving in the same turn. */
  postMove: boolean;
  hit: number;
  crit: number;
  /** EN paid per use. */
  en: number;
  /** Shots per stage, or null for unlimited. */
  ammo: number | null;
  /** Minimum Fervor to use. */
  fervor: number;
  /** How well the weapon works against a target in each environment. */
  adapt: Adapt;
  /** Free-form tags read by rules and by the battle scene: 'beam', 'solid', 'missile', 'blade', 'fist', 'pierce' ... */
  tags: string[];
  /** Area weapons hit everything in the area, cannot be countered and cannot be supported. */
  area?: AreaDef;
  /** Combination attack: every listed machine must be adjacent to the user, alive, undocked, and meet the same Fervor. */
  combo?: { partners: Id[] };
  /** Power added per weapon upgrade level. */
  upgradeStep: number;
  /** Battle scene sequence id (src/scene/sequences). */
  seq: string;
  tier: 'standard' | 'heavy' | 'signature' | 'combination';
}

export type AbilityDef =
  | { kind: 'barrier'; name: string; /** Damage at or below this is negated. */ threshold: number; /** EN paid each time it triggers. */ en: number }
  | { kind: 'regenHp'; pct: number }
  | { kind: 'regenEn'; pct: number }
  | { kind: 'repair'; pct: number }
  | { kind: 'resupply' }
  | { kind: 'hangar'; capacity: number };

export interface MachineDef {
  id: Id;
  name: string;
  /** Source series: A military, B hero, C mystic, D outsiders, X other. */
  series: 'A' | 'B' | 'C' | 'D' | 'X';
  size: SizeClass;
  /** For display and for the battle scene's scale. */
  heightM: number;
  hp: number;
  en: number;
  armor: number;
  mobility: number;
  targeting: number;
  move: number;
  flying: boolean;
  adapt: Adapt;
  weapons: WeaponDef[];
  abilities: AbilityDef[];
  partSlots: number;
  /** Art set key under public/assets/units/. */
  art: string;
  blurb: string;
}

export type StatKey = 'melee' | 'ranged' | 'defense' | 'skill' | 'evade' | 'hit';
export type PilotStats = Record<StatKey, number>;

export type CommandId = 'lock' | 'slip' | 'brace' | 'surge' | 'secondWind' | 'hustle' | 'rally' | 'mend' | 'read' | 'windfall' | 'tempo';
export interface CommandDef {
  id: CommandId;
  name: string;
  cost: number;
  target: 'self' | 'ally' | 'enemy';
  text: string;
}

export type SkillId = 'supportAttack' | 'supportDefend' | 'infight' | 'gunfight' | 'prevail' | 'counter' | 'limitBreak' | 'resolveSaver';
export interface SkillDef { id: SkillId; name: string; text: string; /** Training-point price in the intermission, or null if it cannot be bought. */ price: number | null }

export interface PilotDef {
  id: Id;
  name: string;
  callsign: string;
  series: 'A' | 'B' | 'C' | 'D' | 'X';
  /** Stats at level 1. */
  base: PilotStats;
  /** Added per level gained. */
  growth: PilotStats;
  resolveBase: number;
  resolveGrowth: number;
  /** Commands and the level each is learned at. */
  commands: { id: CommandId; level: number }[];
  /** Skills known from the start, with a rank where the skill has one (supportAttack 1 = one support per phase). */
  skills: { id: SkillId; rank: number }[];
  /** Fervor gained on each event; see FRV rules. */
  temper: { hit: number; miss: number; damaged: number; evade: number; allyDown: number; kill: number };
  startFervor: number;
  /** Ace bonus, granted at tuning.aceKills kills. */
  ace: { text: string; effect: AceEffect };
  portrait: string;
  theme: string;
  voice: string;
  blurb: string;
}
export type AceEffect =
  | { kind: 'damage'; pct: number }
  | { kind: 'fervorStart'; add: number }
  | { kind: 'resolveCost'; pct: number }
  | { kind: 'credits'; pct: number }
  | { kind: 'crit'; add: number };

export interface PartDef {
  id: Id;
  name: string;
  text: string;
  mods: Partial<{ hp: number; en: number; armor: number; mobility: number; targeting: number; move: number; range: number }>;
}

/** A unit placed by a stage: at start or by an event. */
export interface Placement {
  /** Unique unit id within the stage. For player units from the roster this is the roster slot's unit id. */
  unit: Id;
  side: Side;
  machine: Id;
  pilot: Id;
  subPilots?: Id[];
  pos: Pos;
  /** Enemy only: pilot level and upgrade levels applied across the board. */
  level?: number;
  upgrades?: number;
  /** Enemy AI stance. */
  ai?: 'advance' | 'hold' | 'guardian' | 'target-carrier';
  boss?: boolean;
  /** Leaves the map (not destroyed) when HP falls to this percent or lower. */
  retreatAtPct?: number;
  /** Starts inside the carrier's hangar; launched by the player. */
  docked?: boolean;
}

export type Cond =
  | { kind: 'allEnemiesDown' }
  | { kind: 'unitDown'; unit: Id }
  | { kind: 'unitGone'; unit: Id } // destroyed or retreated
  | { kind: 'anyPlayerDown'; units: Id[] }
  | { kind: 'turnReached'; turn: number } // true at the start of player phase of this turn
  | { kind: 'unitAt'; unit: Id | 'anyPlayer'; x: number; y: number; r: number }
  | { kind: 'hpBelowPct'; unit: Id; pct: number }
  | { kind: 'flag'; flag: string }
  | { kind: 'not'; cond: Cond }
  | { kind: 'all'; conds: Cond[] }
  | { kind: 'any'; conds: Cond[] };

export type StageEffect =
  | { kind: 'story'; scene: Id }
  | { kind: 'spawn'; units: Placement[] }
  | { kind: 'setFlag'; flag: string }
  | { kind: 'objective'; win?: Cond; lose?: Cond; text?: string }
  | { kind: 'fervor'; side: Side; add: number }
  | { kind: 'grantPart'; part: Id }
  | { kind: 'grantCredits'; credits: number }
  | { kind: 'removeUnit'; unit: Id }
  | { kind: 'joinRoster'; unit: Id }; // an allied reinforcement becomes a permanent roster member

export interface StageEvent {
  id: Id;
  /** Checked after every accepted action and at each phase start; fires once. */
  when: Cond;
  /** Only checked at the start of this side's phase when set. */
  atPhaseStart?: Side;
  effects: StageEffect[];
}

export interface StageDef {
  id: Id;
  episode: number;
  title: string;
  env: 'earth' | 'space';
  /** Backdrop set for battle scenes, by terrain where it differs. */
  backdrop: string;
  width: number;
  height: number;
  /** Row-major terrain grid, height rows of width entries. */
  terrain: TerrainId[][];
  /** Row-major visual elevation in steps (0..3). No rule reads it. */
  elevation: number[][];
  /** Units present at the start. Player entries with docked:true wait in the carrier. */
  placements: Placement[];
  /** Roster unit ids the player must deploy; the rest are chosen up to maxDeploy. */
  deploy: { required: Id[]; max: number; tiles: Pos[] };
  win: Cond;
  lose: Cond;
  objectiveText: string;
  loseText: string;
  ace: { text: string; cond: Cond };
  events: StageEvent[];
  /** Story scene ids played by the client before deployment and after victory. */
  intro: Id;
  outro: Id;
  music: { player: string; enemy: string };
  rewards: { credits: number; parts: Id[] };
}

export interface Tuning {
  adapt: Record<Rank, number>;
  /** Hit modifier by (attacker size index - target size index), index -3..3 stored as offset +3. */
  sizeHit: number[];
  /** Damage multiplier taken, by target size S, M, L, XL. */
  sizeDamage: Record<SizeClass, number>;
  baseHit: number;
  critMult: number;
  guardMult: number;
  evadeHitMult: number;
  supportAttackMult: number;
  supportDefendMult: number;
  counterAfterGuard: boolean;
  fervorMin: number;
  fervorMax: number;
  fervorMaxLimitBreak: number;
  aceKills: number;
  minDamage: number;
  xpPerLevel: number;
  upgradeCosts: number[]; // cost of going from level i to i+1, per stat
  upgradeSteps: { hp: number; en: number; armor: number; mobility: number; targeting: number };
  weaponUpgradeCosts: number[];
  maxUpgrade: number;
  killCredits: Record<SizeClass, number>;
  dockRegenPct: number;
}

export interface GameData {
  terrain: Record<TerrainId, TerrainDef>;
  machines: Record<Id, MachineDef>;
  pilots: Record<Id, PilotDef>;
  commands: Record<CommandId, CommandDef>;
  skills: Record<SkillId, SkillDef>;
  parts: Record<Id, PartDef>;
  stages: StageDef[];
  tuning: Tuning;
  /** The roster a new campaign starts with. */
  startRoster: { unit: Id; machine: Id; pilot: Id; subPilots?: Id[] }[];
  startCredits: number;
}

// ---------- campaign state (between stages) ----------

export type UpgradeKey = 'hp' | 'en' | 'armor' | 'mobility' | 'targeting' | 'weapons';
export interface RosterUnit {
  unit: Id;
  machine: Id;
  pilot: Id;
  subPilots: Id[];
  upgrades: Record<UpgradeKey, number>;
  parts: Id[];
}
export interface PilotRecord {
  level: number;
  xp: number;
  kills: number;
  /** Training points. */
  tp: number;
  /** Skills bought in the intermission, on top of the pilot's own. */
  bought: { id: SkillId; rank: number }[];
  /** Stat points bought with training points. */
  bonus: PilotStats;
}
export interface CampaignState {
  version: 1;
  seed: number;
  /** Index into GameData.stages of the next stage to play. */
  stageIndex: number;
  credits: number;
  roster: RosterUnit[];
  pilots: Record<Id, PilotRecord>;
  /** Unequipped parts. */
  inventory: Id[];
  flags: Record<string, number>;
  aceObjectives: number;
  cleared: Id[];
}

// ---------- stage state ----------

export type EffectKind = 'lock' | 'slip' | 'brace' | 'surge' | 'hustle' | 'read' | 'windfall' | 'tempo';
export interface Effect {
  kind: EffectKind;
  /** phaseEnd: cleared at the end of the owner's next own phase end. nextAttack: consumed by the unit's next attack beat.
   *  nextIncoming: consumed by the next attack beat against the unit. */
  until: 'phaseEnd' | 'nextAttack' | 'nextIncoming';
  /** For 'read': the side that applied it. */
  by: Side;
}

export interface Unit {
  id: Id;
  side: Side;
  machine: Id;
  pilot: Id;
  subPilots: Id[];
  pos: Pos;
  hp: number;
  en: number;
  /** Remaining ammo per weapon id (only weapons with ammo). */
  ammo: Record<Id, number>;
  fervor: number;
  /** Resolve points per pilot id aboard (main pilot and sub-pilots). */
  resolve: Record<Id, number>;
  /** Pilot level for enemies; player levels come from the campaign record. */
  level: number;
  upgrades: Record<UpgradeKey, number>;
  parts: Id[];
  moved: boolean;
  /** Finished for this phase. */
  done: boolean;
  /** Where the unit stood before its move this turn, for undo; null once it has acted or not moved. */
  movedFrom: Pos | null;
  supportAttacksLeft: number;
  supportDefendsLeft: number;
  effects: Effect[];
  /** Inside a carrier's hangar: off the map, cannot be targeted. */
  dockedIn: Id | null;
  ai: 'advance' | 'hold' | 'guardian' | 'target-carrier';
  boss: boolean;
  retreatAtPct: number;
  /** Destroyed or retreated; kept in the list so ids stay stable. */
  gone: 'no' | 'destroyed' | 'retreated';
  killsThisStage: number;
  xpThisStage: number;
}

export type ResponseKind = 'counter' | 'guard' | 'evade';

export interface PendingExchange {
  attacker: Id;
  weapon: Id;
  /** Original target. */
  target: Id;
  support: Id | null;
}

export interface GameState {
  version: 1;
  stage: Id;
  /** The campaign as it was when the stage started; pilot levels, upgrades and flags are read from here. */
  campaign: CampaignState;
  /** sfc32 state. */
  rng: [number, number, number, number];
  turn: number;
  phase: Side;
  /** The side that must supply the next action: the phase side, or the defender while an exchange is pending. */
  toAct: Side;
  units: Unit[];
  pending: PendingExchange | null;
  win: Cond;
  lose: Cond;
  objectiveText: string;
  loseText: string;
  aceFailed: boolean;
  /** Ids of stage events already fired. */
  fired: Id[];
  flags: Record<string, number>;
  creditsEarned: number;
  partsEarned: Id[];
  /** Roster additions earned this stage (applied by finishStage). */
  joined: Id[];
  over: null | 'win' | 'lose';
  /** Count of accepted actions, for save and replay checks. */
  actionCount: number;
}

// ---------- actions ----------

export type Action =
  | { t: 'move'; unit: Id; to: Pos }
  | { t: 'undoMove'; unit: Id }
  | { t: 'attack'; unit: Id; weapon: Id; target: Id; support: Id | null }
  | { t: 'areaAttack'; unit: Id; weapon: Id; /** line: 0 north, 1 east, 2 south, 3 west. */ dir?: 0 | 1 | 2 | 3; /** burst: centre tile. */ at?: Pos }
  | { t: 'respond'; kind: ResponseKind; /** counter only. */ weapon?: Id; /** An ally of the target who takes the hit instead (support defend). */ cover?: Id | null }
  | { t: 'command'; unit: Id; pilot: Id; command: CommandId; target?: Id }
  | { t: 'repair'; unit: Id; target: Id }
  | { t: 'resupply'; unit: Id; target: Id }
  | { t: 'dock'; unit: Id; carrier: Id }
  | { t: 'launch'; carrier: Id; unit: Id; to: Pos }
  | { t: 'wait'; unit: Id }
  | { t: 'endPhase' };

// ---------- events (what the presenter and the battle scene read) ----------

export type BeatKind = 'attack' | 'support' | 'counter';
export interface Beat {
  kind: BeatKind;
  actor: Id;
  /** Combination partners taking part in this beat. */
  partners: Id[];
  weapon: Id;
  /** The unit actually struck (the covering unit when someone covers). */
  target: Id;
  /** Set when target is covering for this unit. */
  coverFor: Id | null;
  response: 'none' | ResponseKind;
  outcome: 'hit' | 'miss' | 'guarded' | 'barrier';
  crit: boolean;
  /** Chance shown in the forecast, for the log. */
  hitChance: number;
  damage: number;
  hpBefore: number;
  hpAfter: number;
  maxHp: number;
  destroyed: boolean;
  retreated: boolean;
  fervor: { unit: Id; before: number; after: number }[];
  xp: number;
  credits: number;
}

export interface ExchangeResult {
  attacker: Id;
  defender: Id;
  /** In order: attack, optional support, optional counter. Area attacks emit one exchange with one beat per unit hit. */
  beats: Beat[];
  area: boolean;
}

export type GameEvent =
  | { t: 'moved'; unit: Id; path: Pos[] }
  | { t: 'moveUndone'; unit: Id; to: Pos }
  | { t: 'exchange'; result: ExchangeResult }
  | { t: 'command'; unit: Id; pilot: Id; command: CommandId; target: Id | null; amount: number }
  | { t: 'healed'; unit: Id; by: Id; hp: number; en: number; cause: 'repair' | 'resupply' | 'terrain' | 'dock' | 'regen' | 'command' }
  | { t: 'docked'; unit: Id; carrier: Id }
  | { t: 'launched'; unit: Id; carrier: Id; to: Pos }
  | { t: 'waited'; unit: Id }
  | { t: 'phase'; side: Side; turn: number }
  | { t: 'story'; scene: Id }
  | { t: 'spawned'; units: Id[] }
  | { t: 'removed'; unit: Id }
  | { t: 'objective'; text: string }
  | { t: 'levelUp'; pilot: Id; level: number; learned: CommandId[] }
  | { t: 'ace'; pilot: Id }
  | { t: 'granted'; credits: number; part: Id | null }
  | { t: 'joined'; unit: Id }
  | { t: 'over'; result: 'win' | 'lose' };

export type StepResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; state: GameState; reason: string };

// ---------- queries (the only source of numbers the interface may show) ----------

export interface Breakdown { label: string; value: string }
export interface BeatForecast {
  weapon: Id;
  hit: number;
  /** Damage if it lands, without a critical. */
  damage: number;
  crit: number;
  /** True when damage would reduce the target to 0. */
  lethal: boolean;
  barrier: boolean;
  breakdown: Breakdown[];
}
export interface Forecast {
  attack: BeatForecast;
  support: (BeatForecast & { by: Id }) | null;
  /** The counter the defender would make with its best weapon, or null if it cannot. */
  counter: BeatForecast | null;
  /** The assumed response used for the attack numbers. */
  response: 'none' | ResponseKind;
}
export interface WeaponStatus { weapon: Id; usable: boolean; reason: string; targets: Id[]; power: number; ammoLeft: number | null }
export interface DerivedStats {
  maxHp: number; maxEn: number; armor: number; mobility: number; targeting: number; move: number;
  pilot: PilotStats; level: number; maxResolve: number; env: Env; fervorMax: number;
}

export interface EngineApi {
  newCampaign(data: GameData, seed: number): CampaignState;
  startStage(data: GameData, campaign: CampaignState, stageId: Id, deployed: Id[]): { state: GameState; events: GameEvent[] };
  legalActions(data: GameData, state: GameState): Action[];
  step(data: GameData, state: GameState, action: Action): StepResult;
  /** Folds a won stage back into the campaign: xp, levels, kills, credits, parts, roster joins, ace count, stage index. */
  finishStage(data: GameData, state: GameState): CampaignState;
  view(state: GameState, side: Side): GameState;
  query: {
    stats(data: GameData, state: GameState, unit: Id): DerivedStats;
    moveRange(data: GameData, state: GameState, unit: Id): { pos: Pos; cost: number }[];
    path(data: GameData, state: GameState, unit: Id, to: Pos): Pos[];
    weapons(data: GameData, state: GameState, unit: Id, from?: Pos): WeaponStatus[];
    forecast(data: GameData, state: GameState, attacker: Id, weapon: Id, target: Id, opts?: { support?: Id | null; response?: ResponseKind; cover?: Id | null }): Forecast;
    areaTiles(data: GameData, state: GameState, unit: Id, weapon: Id, dir?: 0 | 1 | 2 | 3, at?: Pos): Pos[];
    supporters(data: GameData, state: GameState, attacker: Id, weapon: Id, target: Id): Id[];
    coverers(data: GameData, state: GameState, target: Id): Id[];
    commands(data: GameData, state: GameState, unit: Id): { pilot: Id; command: CommandId; cost: number; usable: boolean; reason: string; targets: Id[] }[];
    threat(data: GameData, state: GameState, side: Side): Pos[];
  };
  intermission: {
    upgradeCost(data: GameData, campaign: CampaignState, unit: Id, key: UpgradeKey): number | null;
    upgrade(data: GameData, campaign: CampaignState, unit: Id, key: UpgradeKey): { ok: boolean; campaign: CampaignState; reason: string };
    equip(data: GameData, campaign: CampaignState, unit: Id, part: Id): { ok: boolean; campaign: CampaignState; reason: string };
    unequip(data: GameData, campaign: CampaignState, unit: Id, part: Id): { ok: boolean; campaign: CampaignState; reason: string };
    buySkill(data: GameData, campaign: CampaignState, pilot: Id, skill: SkillId): { ok: boolean; campaign: CampaignState; reason: string };
    trainStat(data: GameData, campaign: CampaignState, pilot: Id, stat: StatKey): { ok: boolean; campaign: CampaignState; reason: string };
    sheet(data: GameData, campaign: CampaignState, unit: Id): DerivedStats;
  };
}
