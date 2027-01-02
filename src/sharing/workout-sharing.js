import { CLASSICAL_BENCHMARKS, EQUIPMENT_CATALOG, MOVEMENTS_DB } from '../data/index.js';
import { BiomechanicalStickAnimator, renderFrame } from '../animator/index.js';
import { AppState } from '../state/app-state.js';
import { WorkoutGenerator } from '../generator/workout-generator.js';
import { REP_RULES } from '../generator/rep-rules.js';
import { nameText } from '../generator/workout-names.js';
import {
  benchmarkCategoryLabel,
  minuteLabel,
  plainPrescription,
  rowReps,
  unnamedGear,
  withoutInterval
} from '../ui/labels.js';

const WOD_SHARE_FORMATS = ['AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS'];
const WOD_SHARE_INTENSITIES = ['moderate', 'standard', 'high'];
const WOD_SHARE_DURATIONS = ['short', 'medium', 'long'];

// Bits of the override byte in a binary ?wod= link. Builds that don't know a bit
// ignore it, so whatever a new bit adds goes after everything already there.
const OVERRIDE_SCHEMES = 1; // a rep count or scheme per row
const OVERRIDE_TITLE = 2; // a title of its own
const OVERRIDE_RULES_2 = 4; // made with rep rules 2 (src/generator/rep-rules.js); adds no bytes
const OVERRIDE_NAME = 8; // the number of its name (wod.nameId), two bytes at the very end

// Limits for free-text fields read from legacy (u./z.) share links.
const SHARE_TEXT_MAX = 200;
const SHARE_PROSE_MAX = 1000;
const SHARE_MAX_ITEMS = 40;

/** A string capped at `max` chars; anything that is not a string becomes undefined. */
function shareText(value, max = SHARE_TEXT_MAX) {
  if (typeof value !== 'string') return undefined;
  return value.length > max ? value.slice(0, max) : value;
}

/** A finite number, or undefined. */
function shareNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** A rep scheme / rep value: short string or finite number, else undefined. */
function shareScheme(value) {
  return shareNumber(value) ?? shareText(value);
}

function findShareMovement(id) {
  if (typeof id !== 'string' && typeof id !== 'number') return null;
  return MOVEMENTS_DB.find((m) => m.id === id) || null;
}

/**
 * Validate the parsed JSON of a legacy share link. Returns a cleaned copy with
 * only known fields of the expected types, or null if the link is unusable
 * (unknown format, no items, or any main movement ID that is not in the DB).
 */
function sanitizeLegacyShareData(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.it)) return null;
  if (!WOD_SHARE_FORMATS.includes(data.f)) return null;
  if (data.it.length === 0 || data.it.length > SHARE_MAX_ITEMS) return null;

  const items = [];
  for (const ci of data.it) {
    if (!ci || typeof ci !== 'object') return null;
    const mov = findShareMovement(ci.id);
    if (!mov) return null;
    const altMov = ci.alt && typeof ci.alt === 'object' ? findShareMovement(ci.alt.id) : null;
    const scMov = ci.sc && typeof ci.sc === 'object' ? findShareMovement(ci.sc.id) : null;
    items.push({
      mov,
      fk: WOD_SHARE_FORMATS.includes(ci.fk) ? ci.fk : undefined,
      si: Number.isInteger(ci.si) && ci.si >= 0 ? ci.si : undefined,
      cs: shareScheme(ci.cs),
      emb: shareText(ci.emb),
      rd: shareText(ci.rd),
      lb: ci.lb === null ? null : shareText(ci.lb),
      pt: shareText(ci.pt),
      ct: shareText(ci.ct),
      og: ci.og ? 1 : 0,
      bcl: shareText(ci.bcl),
      alt: altMov ? { mov: altMov, txt: shareText(ci.alt.txt), rv: shareScheme(ci.alt.rv) } : null,
      sc: scMov
        ? {
            mov: scMov,
            nt: shareText(ci.sc.nt),
            txt: shareText(ci.sc.txt),
            rv: shareScheme(ci.sc.rv)
          }
        : null
    });
  }

  return {
    t: shareText(data.t),
    bt: shareText(data.bt),
    f: data.f,
    m: shareNumber(data.m),
    bf: shareText(data.bf),
    dl: shareText(data.dl),
    ph: shareText(data.ph, SHARE_PROSE_MAX),
    st: shareText(data.st, SHARE_PROSE_MAX),
    lg: shareText(data.lg, SHARE_PROSE_MAX),
    ib: data.ib ? 1 : 0,
    in: WOD_SHARE_INTENSITIES.includes(data.in) ? data.in : undefined,
    dc: WOD_SHARE_DURATIONS.includes(data.dc) ? data.dc : undefined,
    rn: shareNumber(data.rn),
    ic: data.ic ? 1 : 0,
    rr: data.rr === REP_RULES ? REP_RULES : undefined,
    nn: !data.ib && nameText(data.nn) !== null ? data.nn : undefined,
    it: items
  };
}

// v2 canonical ID registries. APPEND-ONLY: never reorder, rename or remove an
// entry. Existing v2 links map byte codes to these string IDs by index,
// regardless of MOVEMENTS_DB / CLASSICAL_BENCHMARKS order.
// Every movement and benchmark ID must be listed here; add new IDs at the END
// (and to test/fixtures/share-registry.json). test/share-registry.test.js
// enforces both rules.
// Indices 0..124 encode as one byte; 125..380 as two bytes (see V2_EXTENDED_CODE).
// Entries 85+ (movements) and 46+ (benchmarks) were appended in v4.0.9, sorted
// alphabetically; links from before that name them by hash or literal ID, which
// readCatalogRef still accepts.
const V2_CANONICAL_MOVEMENT_IDS = Object.freeze([
  'pushups',
  'knee_pushups',
  'pike_pushups',
  'hspu',
  'ring_dips',
  'parallel_bar_dips',
  'kb_strict_press',
  'db_strict_press',
  'bb_strict_press',
  'kb_push_press',
  'db_push_press',
  'bb_push_press',
  'kb_push_jerk',
  'db_push_jerk',
  'bb_push_jerk',
  'pullups',
  'chin_ups',
  'bar_hang',
  'bar_muscle_up',
  'ring_muscle_up',
  'ring_rows',
  'bar_inverted_rows',
  'table_rows',
  'doorway_towel_rows',
  'superman_pulls',
  'kb_bent_row',
  'db_renegade_row',
  'bb_bent_row',
  'kb_hang_power_clean',
  'db_hang_power_clean',
  'bb_hang_power_clean',
  'air_squats',
  'step_back_lunges',
  'walking_lunges',
  'bulgarian_split_squats',
  'kb_bulgarian_split_squats',
  'db_bulgarian_split_squats',
  'bb_bulgarian_split_squats',
  'jumping_lunges',
  'pistol_squats',
  'goblet_squats',
  'db_front_squats',
  'bb_front_squats',
  'kb_deadlifts',
  'db_deadlifts',
  'bb_deadlifts',
  'kb_rdl',
  'db_rdl',
  'bb_rdl',
  'rfe_rdl',
  'kb_rfe_rdl',
  'db_rfe_rdl',
  'bb_rfe_rdl',
  'kb_swings',
  'situps',
  'v_ups',
  'tuck_ups',
  'knee_plank',
  'plank',
  'straight_arm_plank',
  'side_plank',
  'l_sit',
  'hanging_knee_raises',
  'toes_to_bar',
  'bike_erg_cal',
  'row_erg_cal',
  'ski_erg_cal',
  'double_unders',
  'single_unders',
  'jumping_jacks',
  'run',
  'mountain_climbers',
  'burpees',
  'athletic_up_downs',
  'box_jumps',
  'box_step_ups',
  'wall_balls',
  'man_makers',
  'devil_press',
  'kb_thrusters',
  'db_thrusters',
  'bb_thrusters',
  'bb_squat_snatch',
  'db_snatch',
  'kb_snatch',
  'active_bar_hang',
  'back_extensions',
  'bar_facing_burpees',
  'bb_back_squat',
  'bb_clean_and_jerk',
  'bb_front_rack_lunges',
  'bb_good_morning',
  'bb_hip_thrust',
  'bb_overhead_squat',
  'bb_power_clean',
  'bb_power_snatch',
  'bb_sdhp',
  'bb_squat_clean',
  'bear_crawls',
  'bike_erg_meters',
  'box_decline_pushups',
  'box_dips',
  'box_jump_overs',
  'box_pike_pushups',
  'broad_jumps',
  'chest_to_bar',
  'cossack_squats',
  'couch_dips',
  'couch_pike_pushups',
  'db_clean_and_jerk',
  'db_farmers_carry',
  'db_overhead_carry',
  'db_overhead_squat',
  'db_plank_renegade_row',
  'db_power_clean',
  'db_suitcase_carry',
  'db_turkish_getup',
  'db_twists',
  'db_walking_lunges',
  'diamond_pushups',
  'glute_bridges',
  'hand_release_pushups',
  'hanging_leg_raises',
  'high_knees',
  'hollow_hold',
  'hollow_rocks',
  'jump_squats',
  'kb_clean',
  'kb_clean_and_jerk',
  'kb_farmers_carry',
  'kb_overhead_carry',
  'kb_overhead_squat',
  'kb_rack_lunges',
  'kb_sdhp',
  'kb_suitcase_carry',
  'kb_turkish_getup',
  'kb_twists',
  'knees_to_elbows',
  'med_ball_cleans',
  'med_ball_situps',
  'med_ball_slams',
  'med_ball_twists',
  'pbar_knee_raises',
  'pbar_l_sit',
  'pbar_leg_raises',
  'pbar_pushups',
  'pbar_support_hold',
  'plank_shoulder_taps',
  'plank_up_downs',
  'ring_fallouts',
  'ring_knee_raises',
  'ring_leg_raises',
  'ring_pullups',
  'ring_pushups',
  'ring_support_hold',
  'row_erg_meters',
  'ski_erg_meters',
  'twists',
  'wall_sit',
  'wall_walks',
  'db_floor_press',
  'bb_floor_press',
  'kb_floor_press',
  'lateral_lunges',
  'skater_hops',
  'shuttle_runs',
  'handstand_hold',
  'db_step_ups',
  'burpee_box_jump_overs',
  'dead_bugs',
  'single_leg_bridges',
  'bb_bench_press',
  'db_bench_press',
  'db_bench_row',
  'incline_pushups',
  'bench_decline_pushups',
  'bench_dips',
  'bench_hip_thrusts'
]);
const V2_MOVEMENT_ID_TO_CODE = new Map(V2_CANONICAL_MOVEMENT_IDS.map((id, i) => [id, i]));

const V2_CANONICAL_BENCHMARK_IDS = Object.freeze([
  'cindy',
  'chelsea',
  'fran',
  'annie',
  'helen',
  'mary',
  'angie',
  'barbara',
  'diane',
  'elizabeth',
  'grace',
  'isabel',
  'jackie',
  'karen',
  'kelly',
  'eva',
  'nancy',
  'amanda',
  'nicole',
  'grettel',
  'ingrid',
  'murph',
  'nate',
  'dt',
  'jt',
  'michael',
  'badger',
  'danny',
  'hansen',
  'loredo',
  'rene',
  'the_seven',
  'glen',
  'chad',
  'severin',
  'josh',
  'holleyman',
  'jason',
  'hyrox_erg_sim',
  'erg_bw_crusher',
  'iron_bell_engine',
  'death_by_burpees',
  'death_by_pullups',
  'death_by_thrusters',
  'death_by_calories',
  'death_by_kb_swings',
  'fight_gone_bad',
  'randy',
  'tabata_gauntlet',
  'tabata_something_else',
  'tabata_sprint'
]);
const V2_BENCHMARK_ID_TO_CODE = new Map(V2_CANONICAL_BENCHMARK_IDS.map((id, i) => [id, i]));

// Catalog reference byte (low 7 bits; the high bit is a per-ref flag):
//   0..124  registry index
//   125     extended registry index: the next byte b means index 125 + b
//   126     16-bit FNV hash of the ID follows (legacy, kept for unknown IDs)
//   127     length-prefixed literal ID follows (legacy, kept for unknown IDs)
const V2_EXTENDED_CODE = 125;
const V2_MAX_REGISTRY_SIZE = V2_EXTENDED_CODE + 256;

// Binary ?wod= payloads carry a format version in the low 3 bits of byte 0.
// Version 3 is version 2 plus extended refs (code 125). The encoder writes 3
// only when a payload contains an extended ref, so builds before v4.0.9 (which
// accept only 2) refuse those links instead of misreading code 125, and every
// other link stays byte-identical to what those builds produce.
const WOD_BINARY_VERSION = 2;
const WOD_BINARY_VERSION_EXTENDED = 3;
const isBinaryWodVersion = (byte0) =>
  (byte0 & 0b111) === WOD_BINARY_VERSION || (byte0 & 0b111) === WOD_BINARY_VERSION_EXTENDED;

// Setup (?cfg=) links: version 3 is version 2 with the movement-exclusion
// bitmask indexed by V2_CANONICAL_MOVEMENT_IDS and sized to fit, instead of
// by MOVEMENTS_DB position and capped at 96. Written only when an excluded
// movement sits at MOVEMENTS_DB index 96 or later.
const CFG_V2_MOV_MAX = 96;
const CFG_V3_MASK_MAX_BYTES = Math.ceil(V2_MAX_REGISTRY_SIZE / 8);

// Brand band of the shared image. The bolt is the one in public/favicon.svg (24 by 24).
const BRAND_BLUE = '#38bdf8';
const BRAND_INK = '#09090b';
/** Every weight of Inter on the shared image. */
const CARD_FONT_WEIGHTS = [400, 600, 700, 900];
const BRAND_BOLT =
  'M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z';

const WorkoutSharing = {
  PUBLIC_SHARE_BASE_URL: 'https://wodroll.app/',

  resolveShareBaseUrl(baseHref = null) {
    if (baseHref) return new URL(baseHref);
    const url = new URL(window.location.href);
    const isNativeCapacitor =
      typeof window !== 'undefined' &&
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform();
    if (
      isNativeCapacitor ||
      url.protocol === 'capacitor:' ||
      url.protocol === 'ionic:' ||
      url.protocol === 'tauri:'
    ) {
      return new URL(this.PUBLIC_SHARE_BASE_URL);
    }
    return url;
  },

  toBase64Url(uint8) {
    let binary = '';
    for (let i = 0; i < uint8.length; i++) {
      binary += String.fromCharCode(uint8[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },

  fromBase64Url(str) {
    let base = str.replace(/-/g, '+').replace(/_/g, '/');
    while (base.length % 4) base += '=';
    const binary = atob(base);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  },

  async compress(jsonStr) {
    if (typeof CompressionStream !== 'undefined') {
      try {
        const stream = new Blob([jsonStr])
          .stream()
          .pipeThrough(new CompressionStream('deflate-raw'));
        const buf = await new Response(stream).arrayBuffer();
        return 'z.' + this.toBase64Url(new Uint8Array(buf));
      } catch (e) {
        console.warn('CompressionStream fallback:', e);
      }
    }
    return 'u.' + this.toBase64Url(new TextEncoder().encode(jsonStr));
  },

  async decompress(str) {
    if (str.startsWith('z.')) {
      const bytes = this.fromBase64Url(str.slice(2));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(stream).text();
    }
    if (str.startsWith('u.')) {
      const bytes = this.fromBase64Url(str.slice(2));
      return new TextDecoder().decode(bytes);
    }
    try {
      const bytes = this.fromBase64Url(str);
      return new TextDecoder().decode(bytes);
    } catch {
      return str;
    }
  },

  writeCompactScheme(out, scheme) {
    if (scheme === null || scheme === undefined) {
      out.push(0);
      return true;
    }
    if (typeof scheme === 'number' && Number.isInteger(scheme) && scheme >= 1 && scheme <= 250) {
      out.push(scheme);
      return true;
    }
    const bytes = new TextEncoder().encode(String(scheme));
    if (bytes.length > 255) return false;
    out.push(255, bytes.length);
    for (let i = 0; i < bytes.length; i++) out.push(bytes[i]);
    return true;
  },

  readCompactScheme(bytes, offsetObj) {
    if (offsetObj.pos >= bytes.length) return null;
    const tag = bytes[offsetObj.pos++];
    if (tag === 0) return null;
    if (tag <= 250) return tag;
    if (tag === 255 && offsetObj.pos < bytes.length) {
      const len = bytes[offsetObj.pos++];
      const str = new TextDecoder().decode(bytes.slice(offsetObj.pos, offsetObj.pos + len));
      offsetObj.pos += len;
      if (/^\d+(\.\d+)?$/.test(str)) return Number(str);
      return str;
    }
    return null;
  },

  hashId16(id) {
    let h = 2166136261;
    const str = String(id || '');
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h ^ (h >>> 16)) >>> 0) & 0xffff;
  },

  writeCatalogRef(out, id, flagBit, canonicalMap, catalog) {
    if (!id) return false;
    const flagMask = flagBit ? 0x80 : 0;
    const code = canonicalMap.get(id);
    if (code !== undefined && code < V2_EXTENDED_CODE) {
      out.push(code | flagMask);
      return true;
    }
    if (code !== undefined && code < V2_MAX_REGISTRY_SIZE) {
      out.push(V2_EXTENDED_CODE | flagMask, code - V2_EXTENDED_CODE);
      out.usesExtendedRef = true; // read by finishWodBinary
      return true;
    }
    const h16 = this.hashId16(id);
    let matches = 0;
    for (let i = 0; i < catalog.length; i++) {
      if (catalog[i]?.id && this.hashId16(catalog[i].id) === h16) {
        matches++;
        if (matches > 1) break;
      }
    }
    if (matches === 1) {
      out.push(126 | flagMask, (h16 >> 8) & 0xff, h16 & 0xff);
      return true;
    }
    const idBytes = new TextEncoder().encode(id);
    if (idBytes.length > 255) return false;
    out.push(127 | flagMask, idBytes.length);
    for (let i = 0; i < idBytes.length; i++) out.push(idBytes[i]);
    return true;
  },

  finishWodBinary(out) {
    const bytes = new Uint8Array(out);
    if (out.usesExtendedRef) bytes[0] = (bytes[0] & ~0b111) | WOD_BINARY_VERSION_EXTENDED;
    return bytes;
  },

  readCatalogRef(bytes, offsetObj, canonicalList, catalog) {
    if (offsetObj.pos >= bytes.length) return null;
    const raw = bytes[offsetObj.pos++];
    const flag = Boolean(raw & 0x80);
    const code = raw & 0x7f;
    let item = null;
    if (code < V2_EXTENDED_CODE) {
      const targetId = canonicalList[code];
      if (targetId) item = catalog.find((entry) => entry.id === targetId) || null;
    } else if (code === V2_EXTENDED_CODE) {
      if (offsetObj.pos >= bytes.length) return null;
      const targetId = canonicalList[V2_EXTENDED_CODE + bytes[offsetObj.pos++]];
      if (targetId) item = catalog.find((entry) => entry.id === targetId) || null;
    } else if (code === 126) {
      if (offsetObj.pos + 2 > bytes.length) return null;
      const h16 = (bytes[offsetObj.pos] << 8) | bytes[offsetObj.pos + 1];
      offsetObj.pos += 2;
      item = catalog.find((entry) => entry.id && this.hashId16(entry.id) === h16) || null;
    } else if (code === 127) {
      if (offsetObj.pos >= bytes.length) return null;
      const len = bytes[offsetObj.pos++];
      if (offsetObj.pos + len > bytes.length) return null;
      const targetId = new TextDecoder().decode(bytes.slice(offsetObj.pos, offsetObj.pos + len));
      offsetObj.pos += len;
      item = catalog.find((entry) => entry.id === targetId) || null;
    }
    return { item, flag };
  },

  encodeWodBinary(wod) {
    if (!wod || !Array.isArray(wod.items)) return null;
    const wg = WorkoutGenerator;
    const db = MOVEMENTS_DB;
    const bms = CLASSICAL_BENCHMARKS;
    if (!wg || db.length === 0) return null;

    const format = wod.format || 'AMRAP';
    const formatIdx = WOD_SHARE_FORMATS.indexOf(format);
    if (formatIdx < 0) return null;
    const intensity = wod.intensity || 'standard';
    const intensityIdx = Math.max(0, WOD_SHARE_INTENSITIES.indexOf(intensity));
    const isBenchmark = Boolean(wod.isBenchmark);

    const byte0 =
      (2 & 0b111) |
      ((isBenchmark ? 1 : 0) << 3) |
      ((formatIdx & 0b11) << 4) |
      ((intensityIdx & 0b11) << 6);

    if (isBenchmark) {
      const bm = bms.find((b) => b.id === wod.benchmarkId || b.title === wod.title);
      if (!bm || wod.title !== bm.title || wod.format !== bm.format) return null;

      const items = wod.items;
      if (items.length > 255) return null;
      const isModified =
        items.length !== bm.items.length ||
        items.some(
          (it, i) =>
            !it.movement || it.movement.id !== bm.items[i].movementId || !it.benchmarkCustomLabel
        );

      if (!isModified) {
        const out = [byte0];
        if (!this.writeCatalogRef(out, bm.id, false, V2_BENCHMARK_ID_TO_CODE, bms)) return null;
        return this.finishWodBinary(out);
      }

      const out = [byte0];
      if (!this.writeCatalogRef(out, bm.id, true, V2_BENCHMARK_ID_TO_CODE, bms)) return null;
      out.push(items.length);
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const movId = it.movement?.id;
        if (!movId || !db.some((m) => m.id === movId)) return null;
        const stationModified =
          i >= bm.items.length || movId !== bm.items[i].movementId || !it.benchmarkCustomLabel;
        if (!this.writeCatalogRef(out, movId, stationModified, V2_MOVEMENT_ID_TO_CODE, db))
          return null;
        if (stationModified) {
          if (!this.writeCompactScheme(out, it.customScheme)) return null;
        }
      }
      return this.finishWodBinary(out);
    }

    const items = wod.items;
    if (items.length === 0 || items.length > 7 || wod.badgeType === 'CHECK FILTERS') return null;

    const minutes = Math.round(Number(wod.minutes) || 15);
    const rounds = Math.round(Number(wod.rounds) || 0);
    if (minutes < 1 || minutes > 255 || rounds < 0 || rounds > 255) return null;

    const durationCategory = wod.durationCategory || 'medium';
    const durationIdx = Math.max(0, WOD_SHARE_DURATIONS.indexOf(durationCategory));
    const isDescendingCouplet = Boolean(wod.isDescendingCouplet);

    if (items.some((it) => !it.movement?.id || !db.some((m) => m.id === it.movement.id)))
      return null;

    const movements = items.map((it) => it.movement);
    const hasVeryHighSkill =
      isDescendingCouplet && movements.some((m) => (m.intensity || 1.8) >= 5.0);
    const context = {
      durationCategory,
      intensity,
      totalMinutes: minutes,
      capMinutes: minutes,
      numStations: movements.length,
      roundMovements: movements,
      rounds: rounds || undefined
    };
    const usesRules2 = wod.repRules === REP_RULES;

    // A row's reps are written when they differ from what a build that only
    // knows rules 1 would work out, so older versions show the right count too.
    const schemes = items.map((it) => {
      const actual = it.customScheme ?? null;
      if (isDescendingCouplet) {
        const expected = wg.getDescendingCoupletScheme(
          it.movement,
          intensity,
          hasVeryHighSkill,
          wod.repRules
        );
        return actual === expected ? null : actual;
      }
      const shown =
        actual === null && usesRules2
          ? wg.calculateDynamicReps(it.movement, format, { ...context, repRules: REP_RULES })
          : actual;
      return shown === wg.calculateDynamicReps(it.movement, format, context) ? null : shown;
    });

    const hasCustomSchemes = schemes.some((scheme) => scheme !== null);
    const hasOptionalMask = items.some((it) => Boolean(it.isOptionalGear));
    const expectedTitle = wg.generateName({
      format,
      isDescendingCouplet,
      movements,
      durationCategory,
      totalMinutes: minutes,
      rounds: rounds || undefined
    });
    const hasNameId = nameText(wod.nameId) !== null && wod.title === nameText(wod.nameId);
    const hasCustomTitle = Boolean(!hasNameId && wod.title && wod.title !== expectedTitle);
    const hasOverrides = hasCustomSchemes || hasCustomTitle || usesRules2 || hasNameId;

    const byte1 =
      (durationIdx & 0b11) |
      ((isDescendingCouplet ? 1 : 0) << 2) |
      ((items.length & 0b111) << 3) |
      ((hasOptionalMask ? 1 : 0) << 6) |
      ((hasOverrides ? 1 : 0) << 7);

    const out = [byte0, byte1, minutes, rounds];
    for (let i = 0; i < items.length; i++) {
      if (!this.writeCatalogRef(out, items[i].movement.id, false, V2_MOVEMENT_ID_TO_CODE, db))
        return null;
    }

    if (hasOptionalMask) {
      let mask = 0;
      items.forEach((it, idx) => {
        if (it.isOptionalGear) mask |= 1 << idx;
      });
      out.push(mask);
    }

    if (hasOverrides) {
      out.push(
        (hasCustomSchemes ? OVERRIDE_SCHEMES : 0) |
          (hasCustomTitle ? OVERRIDE_TITLE : 0) |
          (usesRules2 ? OVERRIDE_RULES_2 : 0) |
          (hasNameId ? OVERRIDE_NAME : 0)
      );
      if (hasCustomSchemes) {
        for (const scheme of schemes) {
          if (!this.writeCompactScheme(out, scheme)) return null;
        }
      }
      if (hasCustomTitle) {
        const titleBytes = new TextEncoder().encode(wod.title);
        if (titleBytes.length > 255) return null;
        out.push(titleBytes.length);
        for (let i = 0; i < titleBytes.length; i++) out.push(titleBytes[i]);
      }
      if (hasNameId) out.push(wod.nameId >> 8, wod.nameId & 0xff);
    }

    return this.finishWodBinary(out);
  },

  decodeWodBinary(bytes) {
    if (!bytes || bytes.length < 2 || !isBinaryWodVersion(bytes[0])) return null;
    const wg = WorkoutGenerator;
    const db = MOVEMENTS_DB;
    const bms = CLASSICAL_BENCHMARKS;
    if (!wg || db.length === 0) return null;

    const isBenchmark = Boolean((bytes[0] >> 3) & 1);
    const format = WOD_SHARE_FORMATS[(bytes[0] >> 4) & 0b11] || 'AMRAP';
    const intensity = WOD_SHARE_INTENSITIES[(bytes[0] >> 6) & 0b11] || 'standard';

    if (isBenchmark) {
      const offset = { pos: 1 };
      const bmRef = this.readCatalogRef(bytes, offset, V2_CANONICAL_BENCHMARK_IDS, bms);
      if (!bmRef || !bmRef.item) return null;
      const bm = bmRef.item;
      const isModified = bmRef.flag;

      const restoredWod = wg.formatBenchmarkWod(bm);
      if (!isModified) {
        return restoredWod;
      }

      if (offset.pos >= bytes.length) return null;
      const numItems = bytes[offset.pos++];
      const newItems = [];
      let hasUnknownMovements = false;
      for (let i = 0; i < numItems; i++) {
        const movRef = this.readCatalogRef(bytes, offset, V2_CANONICAL_MOVEMENT_IDS, db);
        if (!movRef) return null;
        const stationModified = movRef.flag;
        if (!movRef.item) hasUnknownMovements = true;
        const mov = movRef.item || db[0];
        const stationIndex = bm.format === 'EMOM' || bm.format === 'INTERVALS' ? i : null;
        if (stationModified) {
          const customScheme = this.readCompactScheme(bytes, offset);
          newItems.push({
            movement: mov,
            formatKey: bm.format,
            stationIndex,
            customScheme
          });
        } else if (restoredWod.items[i]) {
          newItems.push(restoredWod.items[i]);
        } else {
          newItems.push({
            movement: mov,
            formatKey: bm.format,
            stationIndex,
            customScheme: null
          });
        }
      }
      restoredWod.items = newItems;
      if (hasUnknownMovements) restoredWod.hasUnknownMovements = true;
      wg.refreshWodCollisionFreeMetadata(restoredWod);
      return restoredWod;
    }

    if (bytes.length < 4) return null;
    const byte1 = bytes[1];
    const durationCategory = WOD_SHARE_DURATIONS[byte1 & 0b11] || 'medium';
    const isDescendingCouplet = Boolean((byte1 >> 2) & 1);
    const numItems = (byte1 >> 3) & 0b111;
    const hasOptionalMask = Boolean((byte1 >> 6) & 1);
    const hasOverrides = Boolean((byte1 >> 7) & 1);
    const minutes = bytes[2];
    const rounds = bytes[3];

    const offset = { pos: 4 };
    const movements = [];
    let hasUnknownMovements = false;
    for (let i = 0; i < numItems; i++) {
      const movRef = this.readCatalogRef(bytes, offset, V2_CANONICAL_MOVEMENT_IDS, db);
      if (!movRef) return null;
      if (!movRef.item) hasUnknownMovements = true;
      movements.push(movRef.item || db[0]);
    }

    const optionalMask = hasOptionalMask && offset.pos < bytes.length ? bytes[offset.pos++] : 0;
    const customSchemes = new Array(numItems).fill(null);
    let customTitle = null;
    let repRules;
    let nameId = null;

    if (hasOverrides && offset.pos < bytes.length) {
      const overrideFlags = bytes[offset.pos++];
      if (overrideFlags & OVERRIDE_RULES_2) repRules = REP_RULES;
      if (overrideFlags & OVERRIDE_SCHEMES) {
        for (let i = 0; i < numItems; i++) {
          customSchemes[i] = this.readCompactScheme(bytes, offset);
        }
      }
      if (overrideFlags & OVERRIDE_TITLE && offset.pos < bytes.length) {
        const titleLen = bytes[offset.pos++];
        customTitle = new TextDecoder().decode(bytes.slice(offset.pos, offset.pos + titleLen));
        offset.pos += titleLen;
      }
      if (overrideFlags & OVERRIDE_NAME && offset.pos + 1 < bytes.length) {
        nameId = (bytes[offset.pos] << 8) | bytes[offset.pos + 1];
        offset.pos += 2;
      }
    }

    const usedIds = new Set(movements.map((m) => m.id));
    const context = {
      durationCategory,
      intensity,
      totalMinutes: minutes,
      capMinutes: minutes,
      numStations: movements.length,
      roundMovements: movements,
      rounds: rounds || undefined,
      repRules
    };
    const hasVeryHighSkill =
      isDescendingCouplet && movements.some((m) => (m.intensity || 1.8) >= 5.0);

    if (repRules && !isDescendingCouplet) {
      // A row without a written count has the rules 1 count. One that matches
      // rules 2 is automatic again, so it follows later edits like the sender's.
      movements.forEach((mov, i) => {
        const shown =
          customSchemes[i] ??
          wg.calculateDynamicReps(mov, format, { ...context, repRules: undefined });
        customSchemes[i] = shown === wg.calculateDynamicReps(mov, format, context) ? null : shown;
      });
    }

    const items = movements.map((mov, idx) => {
      const stationIndex = format === 'EMOM' || format === 'INTERVALS' ? idx : null;
      let scheme = customSchemes[idx];
      if ((scheme === null || scheme === undefined) && isDescendingCouplet) {
        scheme = wg.getDescendingCoupletScheme(mov, intensity, hasVeryHighSkill, repRules);
      }
      const built = wg.buildItemPrescription(mov, format, stationIndex, scheme, usedIds, context);
      if (hasOptionalMask && (optionalMask >> idx) & 1) {
        built.isOptionalGear = true;
        if (!built.alternative && AppState) {
          const alt = AppState.resolveUniqueAlternative(mov, usedIds);
          if (alt) {
            const repVal = wg.convertCustomScheme(mov, alt, format, scheme, context);
            const unit =
              alt.unit === 'cal' ? 'Cal' : alt.unit === 'm' ? 'm' : alt.unit === 'sec' ? 's' : '';
            const unitSep = alt.unit === 'm' || alt.unit === 'sec' ? '' : ' ';
            built.alternative = {
              movement: alt,
              repVal,
              text: `${repVal}${unit ? unitSep + unit : ''} ${alt.name}`.replace(/\s+/g, ' ').trim()
            };
            usedIds.add(alt.id);
          }
        }
      }
      return built;
    });

    const coupletSchemeOverride = isDescendingCouplet
      ? customSchemes.find((s) => typeof s === 'string' && /^\d+(\s*-\s*\d+)+$/.test(s)) || null
      : format === 'EMOM' &&
          movements.length === 1 &&
          !rounds &&
          typeof customSchemes[0] === 'string'
        ? customSchemes[0]
        : null;

    const meta = wg.buildAlgorithmicWodMetadata({
      format,
      isDescendingCouplet,
      minutes,
      rounds,
      intensity,
      movements,
      schemeOverride: coupletSchemeOverride,
      repRules
    });

    const name = nameText(nameId);
    const title =
      name ||
      customTitle ||
      wg.generateName({
        format,
        isDescendingCouplet,
        movements,
        durationCategory,
        totalMinutes: minutes,
        rounds: rounds || undefined
      });

    return {
      isBenchmark: false,
      title,
      badgeType: 'ALGORITHMIC',
      format,
      minutes,
      durationCategory,
      intensity,
      rounds: rounds || undefined,
      ...(repRules ? { repRules } : {}),
      ...(name ? { nameId } : {}),
      ...(isDescendingCouplet ? { isDescendingCouplet: true } : {}),
      badgeFormat: meta.badgeFormat,
      difficultyLabel: meta.difficultyLabel,
      prescriptionHeader: meta.prescriptionHeader,
      items,
      ...(hasUnknownMovements ? { hasUnknownMovements } : {}),
      stimulus: meta.stimulus,
      logic: meta.logic
    };
  },

  isLegacyWodPayload(payload) {
    if (!payload || typeof payload !== 'string') return false;
    const trimmed = payload.trim();
    if (trimmed.startsWith('z.') || trimmed.startsWith('u.')) return true;
    const raw = trimmed.startsWith('w.') ? trimmed.slice(2) : trimmed;
    try {
      const bytes = this.fromBase64Url(raw);
      return bytes.length < 2 || !isBinaryWodVersion(bytes[0]);
    } catch {
      return true;
    }
  },

  async encodeWod(wod) {
    if (!wod) return '';
    const binary = this.encodeWodBinary(wod);
    if (binary) {
      return this.toBase64Url(binary);
    }
    const compact = {
      v: 1,
      t: wod.title,
      bt: wod.badgeType,
      f: wod.format,
      m: wod.minutes,
      bf: wod.badgeFormat,
      dl: wod.difficultyLabel,
      ph: wod.prescriptionHeader,
      st: wod.stimulus,
      lg: wod.logic,
      ib: wod.isBenchmark ? 1 : 0,
      in: wod.intensity || 'standard',
      dc: wod.durationCategory || undefined,
      rn: wod.rounds || undefined,
      ic: wod.isDescendingCouplet ? 1 : 0,
      rr: wod.isBenchmark ? undefined : wod.repRules,
      nn: wod.isBenchmark ? undefined : wod.nameId,
      it: (wod.items || []).map((i) => ({
        id: i.movement.id,
        fk: i.formatKey,
        si: i.stationIndex,
        cs: i.customScheme,
        emb: i.emomMinuteBadge || undefined,
        rd: i.repsDisplay,
        lb: i.loadBadge || undefined,
        pt: i.prescriptionText,
        ct: i.copyText || undefined,
        og: i.isOptionalGear ? 1 : 0,
        bcl: i.benchmarkCustomLabel || undefined,
        alt: i.alternative
          ? { id: i.alternative.movement.id, txt: i.alternative.text, rv: i.alternative.repVal }
          : null,
        sc: i.scaleDown
          ? {
              id: i.scaleDown.movement.id,
              nt: i.scaleDown.note,
              txt: i.scaleDown.text,
              rv: i.scaleDown.repVal
            }
          : null
      }))
    };
    return await this.compress(JSON.stringify(compact));
  },

  async decodeWod(encodedStr) {
    if (!encodedStr || typeof encodedStr !== 'string') return null;
    const trimmed = encodedStr.trim();
    if (!trimmed.startsWith('z.') && !trimmed.startsWith('u.')) {
      const raw = trimmed.startsWith('w.') ? trimmed.slice(2) : trimmed;
      try {
        const bytes = this.fromBase64Url(raw);
        if (bytes.length >= 2 && isBinaryWodVersion(bytes[0])) {
          const binaryDecoded = this.decodeWodBinary(bytes);
          if (binaryDecoded) return binaryDecoded;
        }
      } catch {}
    }

    const jsonStr = await this.decompress(trimmed);
    const data = sanitizeLegacyShareData(JSON.parse(jsonStr));
    if (!data) return null;

    const items = data.it.map((ci, idx) => {
      const mov = ci.mov;
      const fk = ci.fk || data.f;
      const si = ci.si !== undefined ? ci.si : null;
      let repsDisplay = ci.rd || '';
      let emomMinuteBadge = ci.emb || null;
      if (!emomMinuteBadge && fk === 'EMOM') {
        const legacyMin = repsDisplay.match(/^MIN\s+(\d+|N)\s*:\s*(.*)$/i);
        if (legacyMin) {
          emomMinuteBadge = `MIN ${legacyMin[1].toUpperCase()}`;
          repsDisplay = legacyMin[2].trim();
        } else if (typeof repsDisplay === 'string' && repsDisplay.includes('...')) {
          emomMinuteBadge = 'MIN N';
        } else if (si !== null) {
          emomMinuteBadge = `MIN ${si + 1}`;
        } else {
          emomMinuteBadge = `MIN ${idx + 1}`;
        }
      }
      if (mov.unit === 'm' && /^\d+$/.test(String(repsDisplay).trim())) {
        repsDisplay = `${String(repsDisplay).trim()}m`;
      } else if (
        (!mov.unit || mov.unit === 'reps') &&
        fk !== 'INTERVALS' &&
        repsDisplay &&
        !/\breps?\b/i.test(repsDisplay) &&
        !/\bCal\b/i.test(repsDisplay)
      ) {
        const parenIdx = repsDisplay.indexOf('(');
        if (parenIdx > 0) {
          repsDisplay = `${repsDisplay.slice(0, parenIdx).trim()} reps ${repsDisplay.slice(parenIdx).trim()}`;
        } else {
          repsDisplay = `${repsDisplay.trim()} reps`;
        }
      }
      return {
        movement: mov,
        formatKey: fk,
        stationIndex: si,
        customScheme: ci.cs || null,
        emomMinuteBadge,
        repsDisplay,
        loadBadge: ci.lb !== undefined ? ci.lb || null : mov.load || null,
        prescriptionText: ci.pt || '',
        copyText: ci.ct || ci.pt || '',
        isOptionalGear: Boolean(ci.og),
        benchmarkCustomLabel: ci.bcl,
        alternative: ci.alt
          ? {
              movement: ci.alt.mov,
              text: ci.alt.txt,
              repVal: ci.alt.rv
            }
          : null,
        scaleDown: ci.sc
          ? {
              movement: ci.sc.mov,
              note: ci.sc.nt,
              text: ci.sc.txt,
              repVal: ci.sc.rv
            }
          : null
      };
    });

    const isBenchmark = Boolean(data.ib);
    // These links don't say that a benchmark rests between its rounds.
    const roundRestMinutes =
      isBenchmark &&
      CLASSICAL_BENCHMARKS.find((bm) => bm.title === data.t && bm.format === data.f)
        ?.roundRestMinutes;
    const restoredWod = {
      title:
        nameText(data.nn) ||
        data.t ||
        (WorkoutGenerator
          ? WorkoutGenerator.generateName({
              format: data.f,
              items,
              durationCategory: data.dc,
              isDescendingCouplet: Boolean(data.ic)
            })
          : 'CUSTOM WOD'),
      badgeType: !isBenchmark && data.bt && data.bt !== 'CHECK FILTERS' ? 'ALGORITHMIC' : data.bt,
      format: data.f,
      minutes: data.m,
      ...(roundRestMinutes ? { roundRestMinutes } : {}),
      badgeFormat: data.bf,
      difficultyLabel: data.dl,
      prescriptionHeader: data.ph,
      stimulus: data.st,
      logic: data.lg,
      isBenchmark,
      intensity: data.in || 'standard',
      durationCategory: data.dc,
      rounds: data.rn,
      ...(data.rr && !isBenchmark ? { repRules: data.rr } : {}),
      ...(data.nn !== undefined ? { nameId: data.nn } : {}),
      isDescendingCouplet: Boolean(
        data.ic ||
          (!data.ib &&
            data.f === 'FOR_TIME' &&
            typeof data.bf === 'string' &&
            data.bf.includes('-'))
      ),
      items
    };

    const context = {
      durationCategory: restoredWod.durationCategory || AppState?.duration || 'medium',
      intensity: restoredWod.intensity,
      totalMinutes: restoredWod.minutes,
      capMinutes: restoredWod.minutes,
      numStations: items.length,
      roundMovements: items.map((it) => it.movement),
      rounds: restoredWod.rounds,
      repRules: restoredWod.repRules
    };

    // Attach alternatives or scale-downs if missing
    items.forEach((item) => {
      if (!item.alternative && item.isOptionalGear) {
        const alt = AppState.resolveUniqueAlternative(
          item.movement,
          new Set(items.map((it) => it.movement.id))
        );
        if (alt) {
          const repVal = WorkoutGenerator?.convertCustomScheme
            ? WorkoutGenerator.convertCustomScheme(
                item.movement,
                alt,
                item.formatKey,
                item.customScheme,
                context
              )
            : item.repsDisplay;
          const unit =
            alt.unit === 'cal' ? 'Cal' : alt.unit === 'm' ? 'm' : alt.unit === 'sec' ? 's' : '';
          item.alternative = {
            movement: alt,
            repVal,
            text: `${repVal} ${unit} ${alt.name}`.replace(/\s+/g, ' ').trim()
          };
        }
      }
      if (!item.scaleDown) {
        const sc = AppState.resolveScaleDown(
          item.movement,
          new Set(items.map((it) => it.movement.id))
        );
        if (sc) {
          const repVal = WorkoutGenerator?.convertCustomScheme
            ? WorkoutGenerator.convertCustomScheme(
                item.movement,
                sc.movement,
                item.formatKey,
                item.customScheme,
                context
              )
            : item.repsDisplay;
          const unit =
            sc.movement.unit === 'cal'
              ? 'Cal'
              : sc.movement.unit === 'm'
                ? 'm'
                : sc.movement.unit === 'sec'
                  ? 's'
                  : '';
          item.scaleDown = {
            movement: sc.movement,
            repVal,
            note: sc.note,
            text: `${repVal} ${unit} ${sc.movement.name}`.replace(/\s+/g, ' ').trim()
          };
        }
      }
    });

    return restoredWod;
  },

  encodeConfig(appState = AppState) {
    if (!appState) return '';
    const themes = ['system', 'light', 'dark'];
    const durations = ['short', 'medium', 'long'];
    const modes = ['smart', 'algorithmic', 'benchmark'];
    const formats = ['ANY', 'AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS'];
    const eqStateMap = { off: 0, optional: 1, available: 2 };

    const catalog = EQUIPMENT_CATALOG;
    const db = MOVEMENTS_DB;

    const themeIdx = Math.max(0, themes.indexOf(appState.theme || 'system'));
    const durationIdx = Math.max(0, durations.indexOf(appState.duration || 'medium'));
    const includeHard = appState.includeHardMovements ? 1 : 0;
    const modeIdx = Math.max(0, modes.indexOf(appState.mode || 'smart'));
    const formatIdx = Math.max(0, formats.indexOf(appState.format || 'ANY'));
    const hasCustomMov =
      typeof appState.hasCustomMovementExclusions === 'function'
        ? appState.hasCustomMovementExclusions()
          ? 1
          : 0
        : 0;

    // v2 format: 6-byte base (supports up to 17 equipment items) + optional 12-byte bitmask (up to 96 movements)
    // v3 format: same base + registry-indexed bitmask, only when v2 would drop an exclusion
    const excluded = hasCustomMov ? appState.excludedMovements || new Set() : new Set();
    let v3MaskBytes = 0;
    if (hasCustomMov && db.some((m, i) => i >= CFG_V2_MOV_MAX && excluded.has(m.id))) {
      const indices = db
        .filter((m) => excluded.has(m.id))
        .map((m) => V2_MOVEMENT_ID_TO_CODE.get(m.id))
        .filter((i) => i !== undefined);
      v3MaskBytes = Math.max(1, Math.ceil((Math.max(-1, ...indices) + 1) / 8));
    }
    const version = v3MaskBytes ? 3 : 2;
    const byteLen = v3MaskBytes ? 6 + v3MaskBytes : hasCustomMov ? 18 : 6;
    const bytes = new Uint8Array(byteLen);

    // Byte 0: version (0..2) | theme (3..4) | duration (5..6) | includeHard (7)
    bytes[0] =
      (version & 0b111) |
      ((themeIdx & 0b11) << 3) |
      ((durationIdx & 0b11) << 5) |
      ((includeHard & 1) << 7);

    // Byte 1: mode (0..1) | format (2..4) | hasCustomMov (5) | eq[0] (6..7)
    const eq0 = catalog[0] ? (eqStateMap[appState.equipmentStates[catalog[0].id]] ?? 0) : 2;
    bytes[1] =
      (modeIdx & 0b11) |
      ((formatIdx & 0b111) << 2) |
      ((hasCustomMov & 1) << 5) |
      ((eq0 & 0b11) << 6);

    // Bytes 2..5: eq[1..16] (4 items per byte, 2 bits each)
    for (let i = 1; i < catalog.length && i <= 16; i++) {
      const val = eqStateMap[appState.equipmentStates[catalog[i].id]] ?? 0;
      const byteIdx = 2 + Math.floor((i - 1) / 4);
      const shift = ((i - 1) % 4) * 2;
      bytes[byteIdx] |= (val & 0b11) << shift;
    }

    if (v3MaskBytes) {
      // Bytes 6..: exclusion bitmask, bit i = V2_CANONICAL_MOVEMENT_IDS[i]
      for (const m of db) {
        const i = V2_MOVEMENT_ID_TO_CODE.get(m.id);
        if (i !== undefined && excluded.has(m.id)) bytes[6 + (i >> 3)] |= 1 << (i & 7);
      }
    } else if (hasCustomMov && appState.excludedMovements) {
      // Optional Bytes 6..17: 96-bit movement exclusion bitmask, bit i = MOVEMENTS_DB[i]
      for (let i = 0; i < db.length && i < CFG_V2_MOV_MAX; i++) {
        if (appState.excludedMovements.has(db[i].id)) {
          bytes[6 + (i >> 3)] |= 1 << (i & 7);
        }
      }
    }

    return this.toBase64Url(bytes);
  },

  decodeConfig(encodedStr) {
    if (!encodedStr || typeof encodedStr !== 'string') return null;
    const bytes = this.fromBase64Url(encodedStr.trim());
    if (bytes.length < 5) return null;

    const version = bytes[0] & 0b111;
    if (version !== 1 && version !== 2 && version !== 3) return null;
    if (version === 1 && bytes.length !== 5 && bytes.length !== 13) return null;
    if (version === 2 && bytes.length !== 6 && bytes.length !== 18) return null;
    if (version === 3 && (bytes.length < 7 || bytes.length > 6 + CFG_V3_MASK_MAX_BYTES))
      return null;

    const themes = ['system', 'light', 'dark'];
    const durations = ['short', 'medium', 'long'];
    const modes = ['smart', 'algorithmic', 'benchmark'];
    const formats = ['ANY', 'AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS'];
    const eqStates = ['off', 'optional', 'available'];

    const catalog = EQUIPMENT_CATALOG;
    const db = MOVEMENTS_DB;

    const themeIdx = (bytes[0] >> 3) & 0b11;
    const durationIdx = (bytes[0] >> 5) & 0b11;
    const includeHardMovements = Boolean((bytes[0] >> 7) & 1);

    const modeIdx = bytes[1] & 0b11;
    const formatIdx = (bytes[1] >> 2) & 0b111;
    const hasCustomMov = Boolean((bytes[1] >> 5) & 1);

    const equipmentStates = {};
    if (version === 1) {
      const v1EqIds = [
        'bodyweight',
        'running_area',
        'pullup_bar',
        'rings_dips',
        'kettlebell',
        'dumbbell',
        'barbell',
        'bike_erg',
        'row_erg',
        'ski_erg',
        'jump_rope',
        'plyo_box',
        'wall_ball'
      ];
      equipmentStates[v1EqIds[0]] = eqStates[(bytes[1] >> 6) & 0b11] || 'off';
      for (let i = 1; i < v1EqIds.length; i++) {
        const byteIdx = 2 + Math.floor((i - 1) / 4);
        const shift = ((i - 1) % 4) * 2;
        const val = (bytes[byteIdx] >> shift) & 0b11;
        equipmentStates[v1EqIds[i]] = eqStates[val] || 'off';
      }
      if ('rings_dips' in equipmentStates) {
        equipmentStates.gym_rings = equipmentStates.rings_dips;
        equipmentStates.parallel_bars = equipmentStates.rings_dips;
        delete equipmentStates.rings_dips;
      }
    } else {
      if (catalog[0]) {
        equipmentStates[catalog[0].id] = eqStates[(bytes[1] >> 6) & 0b11] || 'off';
      }
      for (let i = 1; i < catalog.length && i <= 16; i++) {
        const byteIdx = 2 + Math.floor((i - 1) / 4);
        const shift = ((i - 1) % 4) * 2;
        const val = (bytes[byteIdx] >> shift) & 0b11;
        equipmentStates[catalog[i].id] = eqStates[val] || 'off';
      }
    }

    const anyUsable = Object.values(equipmentStates).some(
      (s) => s === 'available' || s === 'optional'
    );
    if (!anyUsable) {
      equipmentStates.bodyweight = 'available';
    }

    const excludedMovements = new Set();
    const movOffset = version === 1 ? 5 : 6;
    const movMax = version === 1 ? 64 : CFG_V2_MOV_MAX;
    const minLen = version === 1 ? 13 : 18;
    if (version === 3 && hasCustomMov) {
      const ids = new Set(db.map((m) => m.id));
      for (let i = 0; i < V2_CANONICAL_MOVEMENT_IDS.length && 6 + (i >> 3) < bytes.length; i++) {
        const id = V2_CANONICAL_MOVEMENT_IDS[i];
        if ((bytes[6 + (i >> 3)] >> (i & 7)) & 1 && ids.has(id)) excludedMovements.add(id);
      }
    } else if (version !== 3 && hasCustomMov && bytes.length >= minLen) {
      for (let i = 0; i < db.length && i < movMax; i++) {
        if ((bytes[movOffset + (i >> 3)] >> (i & 7)) & 1) {
          excludedMovements.add(db[i].id);
        }
      }
    } else if (!includeHardMovements) {
      db.forEach((m) => {
        if (m.difficulty === 'hard') excludedMovements.add(m.id);
      });
    }

    return {
      theme: themes[themeIdx] || 'system',
      duration: durations[durationIdx] || 'medium',
      includeHardMovements,
      mode: modes[modeIdx] || 'smart',
      format: formats[formatIdx] || 'ANY',
      equipmentStates,
      excludedMovements
    };
  },

  /** @param {{ search: string, hash: string }} location the page's, or a parsed link */
  getConfigPayloadFromUrl(location = window.location) {
    try {
      const params = new URLSearchParams(location.search);
      if (params.has('cfg')) return params.get('cfg');

      const hash = (location.hash || '').replace(/^#/, '');
      if (hash && !hash.startsWith('z.') && !hash.startsWith('u.') && !hash.startsWith('w.')) {
        const hashParams = new URLSearchParams(hash);
        if (hashParams.has('cfg')) return hashParams.get('cfg');
      }
    } catch (e) {
      console.warn('Error reading config URL params:', e);
    }
    return null;
  },

  loadConfigFromUrl() {
    const payload = this.getConfigPayloadFromUrl();
    if (!payload) return null;
    try {
      return this.decodeConfig(payload);
    } catch (err) {
      console.warn('Could not decode config from URL:', err);
      return null;
    }
  },

  createConfigShareUrl(appState = AppState) {
    const encoded = this.encodeConfig(appState);
    const url = this.resolveShareBaseUrl();
    if (url.protocol === 'file:') {
      url.search = '';
      url.hash = 'cfg=' + encoded;
    } else {
      url.searchParams.delete('wod');
      url.searchParams.delete('share');
      url.searchParams.set('cfg', encoded);
      url.hash = '';
    }
    return url.toString();
  },

  /** @param {{ search: string, hash: string }} location the page's, or a parsed link */
  getPayloadFromUrl(location = window.location) {
    try {
      const params = new URLSearchParams(location.search);
      if (params.has('wod')) return params.get('wod');
      if (params.has('share')) return params.get('share');

      const hash = (location.hash || '').replace(/^#/, '');
      if (hash.startsWith('z.') || hash.startsWith('u.') || hash.startsWith('w.')) return hash;
      if (hash) {
        const hashParams = new URLSearchParams(hash);
        if (hashParams.has('wod')) return hashParams.get('wod');
        if (hashParams.has('share')) return hashParams.get('share');
      }
    } catch (e) {
      console.warn('Error reading URL params:', e);
    }
    return null;
  },

  async loadWodFromUrl() {
    const payload = this.getPayloadFromUrl();
    if (!payload) return null;
    try {
      return await this.decodeWod(payload);
    } catch (err) {
      console.warn('Could not decode workout from URL:', err);
      return null;
    }
  },

  /**
   * Read any link to the site, not only the page's own address. A link from a newer version can
   * need a movement, benchmark or format this one lacks: that is 'unknown'. loadWodFromUrl puts
   * another movement there instead.
   * @param {string} href
   * @returns {Promise<{ kind: 'workout', wod: object } | { kind: 'setup', config: object }
   *   | { kind: 'unknown' | 'invalid' | 'none' }>}
   */
  async readSharedLink(href) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return { kind: 'none' };
    }
    const payload = this.getPayloadFromUrl(url);
    const configPayload = payload ? null : this.getConfigPayloadFromUrl(url);
    if (!payload && !configPayload) return { kind: 'none' };
    try {
      if (payload) {
        const wod = await this.decodeWod(payload);
        if (wod?.hasUnknownMovements) return { kind: 'unknown' };
        if (wod) return { kind: 'workout', wod };
      } else {
        const config = this.decodeConfig(configPayload);
        if (config) return { kind: 'setup', config };
      }
    } catch {}
    return { kind: this.isFromNewerVersion(payload, configPayload) ? 'unknown' : 'invalid' };
  },

  /** Why a payload could not be read: a newer format, or a benchmark this version lacks. */
  isFromNewerVersion(payload, configPayload) {
    try {
      const bytes = this.fromBase64Url(payload || configPayload);
      const version = bytes[0] & 0b111;
      if (version > WOD_BINARY_VERSION_EXTENDED) return true;
      if (!payload || !isBinaryWodVersion(bytes[0]) || !((bytes[0] >> 3) & 1)) return false;
      const ref = this.readCatalogRef(
        bytes,
        { pos: 1 },
        V2_CANONICAL_BENCHMARK_IDS,
        CLASSICAL_BENCHMARKS
      );
      return Boolean(ref && !ref.item);
    } catch {
      return false;
    }
  },

  async createShareUrl(wod, baseHref = null) {
    const encoded = await this.encodeWod(wod);
    const url = this.resolveShareBaseUrl(baseHref);
    if (url.protocol === 'file:') {
      url.search = '';
      url.hash = 'wod=' + encoded;
    } else {
      url.searchParams.delete('cfg');
      url.searchParams.delete('share');
      url.searchParams.set('wod', encoded);
      url.hash = '';
    }
    return url.toString();
  },

  async upgradeShareUrl(urlOrPayload) {
    if (!urlOrPayload || typeof urlOrPayload !== 'string') return null;
    const input = urlOrPayload.trim();
    if (!input) return null;

    const looksLikeUrl =
      /^[a-z][a-z0-9+.-]*:/i.test(input) || input.includes('?') || input.includes('#');
    if (!looksLikeUrl) {
      const wod = await this.decodeWod(input);
      if (!wod) return null;
      return await this.encodeWod(wod);
    }

    const url = new URL(input, 'https://wodroll.local');
    const hash = (url.hash || '').replace(/^#/, '');
    let payload = url.searchParams.get('wod') || url.searchParams.get('share');
    const usedBareHash =
      !payload && (hash.startsWith('z.') || hash.startsWith('u.') || hash.startsWith('w.'));
    if (usedBareHash) {
      payload = hash;
    } else if (!payload && hash) {
      const hashParams = new URLSearchParams(hash);
      payload = hashParams.get('wod') || hashParams.get('share');
    }
    if (!payload) return null;

    const wod = await this.decodeWod(payload);
    if (!wod) return null;
    const shortPayload = await this.encodeWod(wod);

    if (
      url.protocol === 'file:' ||
      (!url.searchParams.has('wod') && !url.searchParams.has('share') && hash)
    ) {
      url.search = '';
      url.hash = 'wod=' + shortPayload;
    } else {
      url.searchParams.delete('cfg');
      url.searchParams.delete('share');
      url.searchParams.set('wod', shortPayload);
      url.hash = '';
    }

    if (!/^[a-z][a-z0-9+.-]*:/i.test(input)) {
      return `${url.pathname}${url.search}${url.hash}`;
    }
    return url.toString();
  },

  drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  },

  truncateCanvasText(ctx, text, maxWidth) {
    if (!text) return '';
    const str = String(text);
    if (ctx.measureText(str).width <= maxWidth) return str;
    let out = str;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
      out = out.slice(0, -1);
    }
    return out.trimEnd() + '…';
  },

  wrapCanvasText(ctx, text, maxWidth, maxLines = 2) {
    if (!text) return [];
    const words = String(text).trim().split(/\s+/);
    const lines = [];
    let current = '';

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const next = current ? `${current} ${word}` : word;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        if (current) {
          lines.push(current);
          current = word;
        } else {
          lines.push(this.truncateCanvasText(ctx, word, maxWidth));
          current = '';
        }
        if (lines.length === maxLines) {
          if (current) {
            const rest = [current, ...words.slice(i + 1)].join(' ');
            lines[maxLines - 1] = this.truncateCanvasText(
              ctx,
              `${lines[maxLines - 1]} ${rest}`,
              maxWidth
            );
          } else if (i < words.length - 1) {
            lines[maxLines - 1] = this.truncateCanvasText(
              ctx,
              `${lines[maxLines - 1]} ${words.slice(i + 1).join(' ')}`,
              maxWidth
            );
          }
          return lines;
        }
      }
    }
    if (current) {
      if (lines.length >= maxLines) {
        lines[maxLines - 1] = this.truncateCanvasText(
          ctx,
          `${lines[maxLines - 1]} ${current}`,
          maxWidth
        );
      } else {
        lines.push(current);
      }
    }
    return lines.slice(0, maxLines);
  },

  /** Width of the parts of one line, as `drawTextRun` draws them. */
  textRunWidth(ctx, parts, gap = 20) {
    return parts.reduce(
      (sum, { text, font }) => {
        ctx.font = font;
        return sum + ctx.measureText(text).width;
      },
      gap * Math.max(0, parts.length - 1)
    );
  },

  /**
   * Draw parts of one line left to right, `gap` px apart. The last part that
   * fits is shortened, and the ones after it are left out.
   */
  drawTextRun(ctx, parts, x, y, maxWidth, gap = 20) {
    const right = x + maxWidth;
    for (const { text, font, fill } of parts) {
      ctx.font = font;
      ctx.fillStyle = fill;
      const shown = this.truncateCanvasText(ctx, text, right - x);
      ctx.fillText(shown, x, y);
      if (shown !== text) return;
      x += ctx.measureText(shown).width + gap;
      if (x >= right) return;
    }
  },

  /**
   * The workout as a 1080px square, laid out like the workout card (see DESIGN.md).
   * `isLight` is the theme of the image; without it, the app's.
   */
  renderWodCardCanvas(wod, shareUrl = '', isLight = renderFrame.isLightTheme()) {
    if (!wod || typeof document === 'undefined') return null;
    const SIZE = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const theme = isLight
      ? {
          isLight,
          card: '#ffffff',
          row: '#f4f4f5',
          figure: '#ffffff',
          figureRing: '#d4d4d8',
          text: '#09090b',
          accent: '#0369a1',
          secondary: '#52525b'
        }
      : {
          isLight,
          card: '#18181b',
          row: 'rgba(39, 39, 42, 0.5)',
          figure: '#09090b',
          figureRing: '#3f3f46',
          text: '#fafafa',
          accent: '#38bdf8',
          secondary: '#a1a1aa'
        };
    const font = (weight, size) =>
      `${weight} ${size}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

    const left = 64;
    const width = SIZE - left * 2;
    const right = left + width;

    ctx.fillStyle = theme.card;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    // Title, shrunk to stay on one line
    const title = String(wod.title || 'Workout');
    let titleSize = 68;
    ctx.font = font(900, titleSize);
    while (titleSize > 44 && ctx.measureText(title).width > width) {
      titleSize -= 2;
      ctx.font = font(900, titleSize);
    }
    ctx.fillStyle = theme.text;
    let y = 60;
    ctx.fillText(this.truncateCanvasText(ctx, title, width), left, y);
    y += titleSize + 12;

    const category = benchmarkCategoryLabel(wod);
    if (category) {
      ctx.font = font(400, 28);
      ctx.fillStyle = theme.secondary;
      ctx.fillText(category, left, y);
      y += 36;
    }

    // Prescription, with the clock at the end of its first line
    y += 18;
    ctx.font = font(700, 32);
    ctx.fillStyle = theme.text;
    const clock = WorkoutGenerator.getClockBadgeLabel(wod);
    const clockW = clock ? ctx.measureText(clock).width + 32 : 0;
    if (clock) {
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.accent;
      ctx.fillText(clock, right, y);
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'left';
    }
    const prescription = this.wrapCanvasText(ctx, plainPrescription(wod), width - clockW, 2);
    for (const line of prescription) {
      ctx.fillText(line, left, y);
      y += 42;
    }
    if (!prescription.length) y += 42;

    // Brand band, then the stimulus above it. The list gets the space that is left.
    const bandH = 112;
    const bandY = SIZE - bandH;
    this.drawBrandBand(ctx, { x: left, y: bandY, w: width, h: bandH }, shareUrl, font);

    ctx.fillStyle = theme.secondary;
    ctx.font = font(400, 26);
    const stimulus = this.wrapCanvasText(ctx, wod.stimulus, width, 3);
    const stimulusY = bandY - 24 - stimulus.length * 36;
    stimulus.forEach((line, i) => {
      ctx.fillText(line, left, stimulusY + i * 36);
    });

    const listY = y + 20;
    const listH = stimulusY - 28 - listY;
    const items = Array.isArray(wod.items) ? wod.items : [];
    if (items.length === 0) {
      ctx.font = font(400, 28);
      ctx.fillText('No movements are turned on.', left, listY);
      return canvas;
    }

    const gap = items.length > 5 ? 10 : 16;
    const rowH = Math.min(260, (listH - gap * (items.length - 1)) / items.length);
    items.forEach((item, i) => {
      this.drawWodCardRow(
        ctx,
        item,
        { x: left, y: listY + i * (rowH + gap), w: width, h: rowH },
        theme,
        font
      );
    });
    return canvas;
  },

  /** Full-width band with the app icon, its name and the link. `x` and `w` are the text margins. */
  drawBrandBand(ctx, { x, y, w, h }, shareUrl, font) {
    ctx.fillStyle = BRAND_BLUE;
    ctx.fillRect(0, y, x * 2 + w, h);

    const icon = 60;
    const iconY = y + (h - icon) / 2;
    this.drawRoundedRect(ctx, x, iconY, icon, icon, 15);
    ctx.fillStyle = BRAND_INK;
    ctx.fill();
    ctx.save();
    ctx.translate(x + icon * 0.22, iconY + icon * 0.22);
    ctx.scale((icon * 0.56) / 24, (icon * 0.56) / 24);
    ctx.fillStyle = BRAND_BLUE;
    ctx.strokeStyle = BRAND_BLUE;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    const bolt = new Path2D(BRAND_BOLT);
    ctx.fill(bolt);
    ctx.stroke(bolt);
    ctx.restore();

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = BRAND_INK;
    ctx.font = font(900, 38);
    const nameX = x + icon + 16;
    ctx.fillText('WODROLL', nameX, y + h / 2);
    if (shareUrl) {
      const link = String(shareUrl).replace(/^https?:\/\//i, '');
      const linkW = x + w - nameX - ctx.measureText('WODROLL').width - 28;
      let linkSize = 26;
      ctx.font = font(600, linkSize);
      while (linkSize > 16 && ctx.measureText(link).width > linkW) {
        linkSize -= 1;
        ctx.font = font(600, linkSize);
      }
      ctx.textAlign = 'right';
      ctx.fillText(this.truncateCanvasText(ctx, link, linkW), x + w, y + h / 2);
    }
    ctx.restore();
  },

  /**
   * One movement as it is selected now: figure, then reps and load, name, and gear.
   * Swaps and easier versions stay in the app; they never go on the image.
   */
  drawWodCardRow(ctx, item, { x, y, w, h }, theme, font) {
    const mov = item.movement || {};
    this.drawRoundedRect(ctx, x, y, w, h, 24);
    ctx.fillStyle = theme.row;
    ctx.fill();

    // Low rows have no third line: the gear goes behind the load, or the name.
    const threeLines = h >= 130;
    const pad = h >= 140 ? 20 : 10;
    const figure = Math.max(0, Math.min(180, h - pad * 2));
    const figureX = x + pad;
    const figureY = y + (h - figure) / 2;
    this.drawRoundedRect(ctx, figureX, figureY, figure, figure, 18);
    ctx.fillStyle = theme.figure;
    ctx.fill();
    if (mov.poseType) {
      ctx.save();
      ctx.clip();
      ctx.translate(figureX, figureY);
      ctx.scale(figure / 200, figure / 200);
      const frame = BiomechanicalStickAnimator.computePose(mov.poseType, 1200);
      BiomechanicalStickAnimator.renderFrame(ctx, frame, theme.isLight);
      ctx.restore();
    }
    this.drawRoundedRect(ctx, figureX, figureY, figure, figure, 18);
    ctx.strokeStyle = theme.figureRing;
    ctx.lineWidth = 3;
    ctx.stroke();

    const textX = figureX + figure + 24;
    const textW = x + w - 24 - textX;
    const name = withoutInterval(item.prescriptionText || mov.name);
    // How much to do is in the accent color; when to do it and the name are not.
    const amounts = [
      { text: minuteLabel(item.emomMinuteBadge), fill: theme.text },
      { text: rowReps(item.repsDisplay), fill: theme.accent },
      { text: String(item.loadBadge ?? ''), fill: theme.accent }
    ].filter((part) => part.text);
    const title = [{ text: name, fill: theme.text }];
    let mainSize = Math.min(44, Math.floor(h / (threeLines ? 4.2 : 2.8)));
    const mainLine = (parts) => parts.map((part) => ({ ...part, font: font(700, mainSize) }));
    while (
      mainSize > 28 &&
      Math.max(this.textRunWidth(ctx, mainLine(amounts)), this.textRunWidth(ctx, mainLine(title))) >
        textW
    ) {
      mainSize -= 2;
    }
    const detailSize = Math.min(28, Math.max(22, mainSize - 6));
    const details = [];
    const gear = unnamedGear(mov, name);
    if (gear) details.push({ text: gear, font: font(400, detailSize), fill: theme.secondary });
    if (mov.difficulty === 'hard') {
      details.push({ text: 'Rx+', font: font(600, detailSize), fill: theme.text });
    }

    const lines = [mainLine(amounts), mainLine(title)].filter((line) => line.length > 0);
    if (threeLines) lines.push(details);
    else lines[0].push(...details);
    const shown = lines.filter((line) => line.length > 0);
    const heights = shown.map((line) =>
      Math.round((line[0].font === font(700, mainSize) ? mainSize : detailSize) * 1.28)
    );
    let lineY = y + (h - heights.reduce((sum, lineH) => sum + lineH, 0)) / 2;
    ctx.save();
    ctx.textBaseline = 'middle';
    shown.forEach((line, i) => {
      this.drawTextRun(ctx, line, textX, lineY + heights[i] / 2, textW);
      lineY += heights[i];
    });
    ctx.restore();
  },

  /**
   * A canvas draws in a fallback font until the page has loaded the right one, and the page
   * may not use all of the weights. If one can't be loaded, the fallback has to do.
   */
  async loadCardFonts(fonts = document.fonts) {
    if (!fonts) return;
    await Promise.allSettled(CARD_FONT_WEIGHTS.map((weight) => fonts.load(`${weight} 32px Inter`)));
  },

  async renderWodCardBlob(wod, shareUrl = '', isLight = undefined) {
    await this.loadCardFonts();
    const canvas = this.renderWodCardCanvas(wod, shareUrl, isLight);
    if (!canvas || typeof canvas.toBlob !== 'function') {
      throw new Error('Canvas toBlob unavailable');
    }
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas toBlob returned null'));
      }, 'image/png');
    });
  },

  /** One-line description that goes with a shared image. */
  buildWodSummary(wod) {
    const clockLabel = WorkoutGenerator.getClockBadgeLabel(wod);
    return `${wod.title} (${wod.badgeFormat}${clockLabel ? ' • ' + clockLabel : ''}) - ${wod.prescriptionHeader}`;
  },

  /** The selected movements as plain text, without swaps. `shareUrl` is omitted when empty. */
  buildWodText(wod, shareUrl = '') {
    const clockLabel = WorkoutGenerator.getClockBadgeLabel(wod);
    // "Min N" says nothing before "3, 6, 9, ...", but explains "N Pull-Ups".
    const line = (item) =>
      (item.copyText || item.prescriptionText).replace(/^Min N: (?=\d+, )/, '');
    const parts = [
      `${wod.title} (${wod.badgeFormat}${clockLabel ? ' • ' + clockLabel : ''})`,
      WorkoutGenerator.formatBannerPrescriptionHeader(wod.prescriptionHeader, wod.format),
      ...wod.items.map((item) => `- ${line(item)}`),
      `\nStimulus: ${wod.stimulus}`
    ];
    if (shareUrl) parts.push(`\nWorkout Link: ${shareUrl}`);
    return parts.join('\n');
  },

  /**
   * Starts the clipboard write synchronously (required inside a user gesture on
   * Safari) with a PNG blob or a promise of one. Not `async` on purpose.
   */
  copyBlobToClipboard(blobOrPromise, env = globalThis) {
    const nav = env.navigator;
    if (
      typeof env.ClipboardItem !== 'function' ||
      !nav ||
      !nav.clipboard ||
      typeof nav.clipboard.write !== 'function'
    ) {
      return Promise.reject(new Error('Image clipboard unavailable'));
    }
    try {
      return Promise.resolve(
        nav.clipboard.write([new env.ClipboardItem({ 'image/png': blobOrPromise })])
      );
    } catch (err) {
      return Promise.reject(err);
    }
  },

  downloadBlob(blob, filename, env = globalThis) {
    const objectUrl = env.URL.createObjectURL(blob);
    try {
      const a = env.document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      env.document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      // Revoke later: some browsers start the download asynchronously.
      setTimeout(() => env.URL.revokeObjectURL(objectUrl), 10000);
    }
  },

  async copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch (err) {
        console.warn('navigator.clipboard.writeText failed, falling back to textarea:', err);
      }
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (!ok) throw new Error('execCommand failed');
  }
};

export {
  WorkoutSharing,
  V2_CANONICAL_MOVEMENT_IDS,
  V2_CANONICAL_BENCHMARK_IDS,
  V2_EXTENDED_CODE,
  V2_MAX_REGISTRY_SIZE
};
