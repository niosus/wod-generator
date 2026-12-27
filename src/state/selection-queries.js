import { ProgressionEngine } from '../data/progressions.js';
import { MOVEMENT_IDS } from '../data/movement-ids.js';
import { gearOf } from '../data/equipment.js';

/**
 * Read-only queries over workout settings: which movements are usable, how to
 * substitute missing gear, and what was rolled recently.
 *
 * Mixed into AppState (live settings) and into the plain settings view the
 * pure generator core builds, so both share one implementation. Every method
 * reads only `this`:
 *   equipmentStates, excludedMovements (Set), includeHardMovements,
 *   recentWorkoutSignatures (oldest first), movementsDb (the movement list)
 * and none of them writes to it.
 */
export const SelectionQueries = {
  isRecentWorkout(sig, windowSize = 5) {
    if (!sig) return false;
    const recent = this.recentWorkoutSignatures.slice(-windowSize);
    return recent.includes(sig);
  },

  getRecentIndex(sig) {
    if (!sig) return -1;
    return this.recentWorkoutSignatures.lastIndexOf(sig);
  },

  isEquipmentUsable(eqId) {
    const st = this.equipmentStates[eqId];
    return st === 'available' || st === 'optional';
  },

  isEquipmentOptional(eqId) {
    return this.equipmentStates[eqId] === 'optional';
  },

  /** 'available' when all of a move's gear is, 'off' when any is off, else 'optional'. */
  getMovementGearState(mov) {
    const states = gearOf(mov).map((id) => this.equipmentStates[id]);
    if (states.every((st) => st === 'available')) return 'available';
    return states.every((st) => st === 'available' || st === 'optional') ? 'optional' : 'off';
  },

  isMovementGearUsable(mov) {
    return this.getMovementGearState(mov) !== 'off';
  },

  /** The gear of a move that the user doesn't surely have: what its swaps replace. */
  getUncertainGear(mov) {
    return gearOf(mov).filter((id) => this.equipmentStates[id] !== 'available');
  },

  /**
   * Checks if a movement (such as Doorway Towel Rows) should be suppressed
   * because the athlete already has a dedicated Pull-Up Bar or Rings/Dip Bars
   * set to 'available' (HAVE).
   */
  isMovementSuppressedByBetterGear(mov) {
    if (!Array.isArray(mov.suppressedWhenAnyAvailable)) return false;
    return mov.suppressedWhenAnyAvailable.some(
      (betterEqId) => this.equipmentStates[betterEqId] === 'available'
    );
  },

  getAvailableMovementsByEquipment() {
    return this.movementsDb.filter(
      (m) => this.isMovementGearUsable(m) && !this.isMovementSuppressedByBetterGear(m)
    );
  },

  getActiveMovementPool() {
    return this.movementsDb.filter(
      (m) =>
        this.isMovementGearUsable(m) &&
        !this.isMovementSuppressedByBetterGear(m) &&
        !this.excludedMovements.has(m.id) &&
        (this.includeHardMovements || m.difficulty !== 'hard')
    );
  },

  /**
   * Returns the active pool with regression-only ladder steps suppressed whenever
   * higher-level movements on the same ladder are available and allowed.
   * Standalone movements (e.g. push-ups, air squats, sit-ups, single-unders) stay eligible.
   */
  getHardestAllowedMovementPool() {
    const pool = this.getActiveMovementPool();
    if (
      ProgressionEngine &&
      typeof ProgressionEngine.filterPoolToHardestLadderMovements === 'function'
    ) {
      return ProgressionEngine.filterPoolToHardestLadderMovements(pool);
    }
    return pool;
  },

  /**
   * Returns all usable alternative options when a movement's gear is 'optional' or 'off':
   * 1) All usable options without the uncertain gear from its Lateral Peer Group ('available' before 'optional')
   * 2) Usable non-bodyweight fallbacks when no peer group options exist
   * 3) A matching No-Gear (bodyweight) alternative
   */
  resolveAlternativeOptions(mov, forbiddenMovementIds = new Set()) {
    if (!mov) return [];
    const forbidden = new Set(forbiddenMovementIds);
    forbidden.add(mov.id);

    const findById = (id) => this.movementsDb.find((m) => m.id === id);
    const uncertain = this.getUncertainGear(mov);
    const avoided = new Set(uncertain.length > 0 ? uncertain : [mov.equipment]);
    const isAllowedDiffGear = (c) =>
      c &&
      !gearOf(c).some((id) => avoided.has(id)) &&
      this.isMovementGearUsable(c) &&
      (this.includeHardMovements || c.difficulty !== 'hard') &&
      !forbidden.has(c.id);

    const options = [];
    const seen = new Set([mov.id]);
    const addOption = (c) => {
      if (!c || seen.has(c.id) || forbidden.has(c.id)) return false;
      seen.add(c.id);
      options.push(c);
      return true;
    };

    const peerIds =
      ProgressionEngine && typeof ProgressionEngine.getLateralPeers === 'function'
        ? ProgressionEngine.getLateralPeers(mov.id)
        : [];
    const usablePeers = peerIds.map(findById).filter(isAllowedDiffGear);

    usablePeers
      .filter((c) => this.getMovementGearState(c) === 'available' && c.equipment !== 'bodyweight')
      .forEach(addOption);
    usablePeers
      .filter((c) => this.getMovementGearState(c) === 'optional' && c.equipment !== 'bodyweight')
      .forEach(addOption);
    usablePeers.filter((c) => c.equipment === 'bodyweight').forEach(addOption);

    const candidates = (mov.fallbackCandidates || []).map(findById).filter(Boolean);
    if (options.length === 0) {
      candidates
        .filter((c) => c.equipment !== 'bodyweight' && isAllowedDiffGear(c))
        .slice(0, 2)
        .forEach(addOption);
    }

    if (mov.equipment !== 'bodyweight' && !options.some((o) => o.equipment === 'bodyweight')) {
      const isValidNoGear = (c, allowRegressions = true) =>
        c &&
        c.equipment === 'bodyweight' &&
        (this.includeHardMovements || c.difficulty !== 'hard') &&
        (allowRegressions ||
          !(
            ProgressionEngine &&
            typeof ProgressionEngine.isRegressionMovement === 'function' &&
            ProgressionEngine.isRegressionMovement(c.id)
          )) &&
        !forbidden.has(c.id);

      let noGear =
        candidates.find((c) => isValidNoGear(c, false)) ||
        candidates.find((c) => isValidNoGear(c, true));

      if (
        !noGear &&
        ProgressionEngine &&
        typeof ProgressionEngine.getScaleDownChain === 'function'
      ) {
        const chainMovs = ProgressionEngine.getScaleDownChain(mov.id).map(findById).filter(Boolean);
        noGear =
          chainMovs.find((c) => isValidNoGear(c, false)) ||
          chainMovs.find((c) => isValidNoGear(c, true));
      }

      if (!noGear) {
        noGear =
          this.movementsDb.find(
            (m) => m.pattern === mov.pattern && m.difficulty === 'normal' && isValidNoGear(m, false)
          ) || this.movementsDb.find((m) => m.pattern === mov.pattern && isValidNoGear(m, true));
      }

      if (noGear) addOption(noGear);
    }

    return options;
  },

  /**
   * Collision-Free Alternative Resolver (2-Axis Graph):
   * Selects the primary alternative movement when prescribed equipment is 'optional' or 'off'.
   */
  resolveUniqueAlternative(mov, forbiddenMovementIds = new Set()) {
    const forbidden = new Set(forbiddenMovementIds);
    forbidden.add(mov.id);
    const options = this.resolveAlternativeOptions(mov, forbidden);
    if (options.length > 0) return options[0];

    const findById = (id) => this.movementsDb.find((m) => m.id === id);
    const candidates = (mov.fallbackCandidates || []).map(findById).filter(Boolean);
    const samePatternAny = this.movementsDb.find(
      (m) =>
        m.pattern === mov.pattern &&
        this.getMovementGearState(m) === 'available' &&
        m.difficulty === 'normal' &&
        !forbidden.has(m.id)
    );
    return samePatternAny || candidates[0] || null;
  },

  /**
   * Collision-Free Scale-Down Resolver (Vertical Chain + Lateral Peers):
   * Walks `scaleDownId` downward, checking lateral peers at each tier when
   * the primary step's equipment is unavailable or already used in the WOD.
   */
  resolveScaleDown(mov, forbiddenMovementIds = new Set()) {
    if (!mov || mov.id === MOVEMENT_IDS.RUN) return null;

    const freeWeightEquip = new Set(['kettlebell', 'dumbbell', 'barbell', 'wall_ball']);
    const isScaleEquipmentAllowed = (candidate) => {
      if (!candidate) return false;
      if (freeWeightEquip.has(mov.equipment)) {
        return candidate.equipment === mov.equipment || candidate.equipment === 'bodyweight';
      }
      return !freeWeightEquip.has(candidate.equipment);
    };
    const isCandidateValid = (candidate) =>
      candidate &&
      isScaleEquipmentAllowed(candidate) &&
      this.isMovementGearUsable(candidate) &&
      !forbiddenMovementIds.has(candidate.id);

    const visited = new Set([mov.id]);
    let cursor = mov;
    for (let hop = 0; hop < 6 && cursor && cursor.scaleDownId; hop++) {
      if (visited.has(cursor.scaleDownId)) break;
      visited.add(cursor.scaleDownId);
      const candidate = this.movementsDb.find((m) => m.id === cursor.scaleDownId);
      if (!candidate) break;

      const peerIds =
        ProgressionEngine && typeof ProgressionEngine.getLateralPeers === 'function'
          ? ProgressionEngine.getLateralPeers(candidate.id)
          : [];
      // Peers are about as hard as the easier move, so one can still be harder than `mov`.
      const isEasier = (p) =>
        (p.unit || 'reps') !== (mov.unit || 'reps') || p.intensity < mov.intensity;
      const peers = peerIds
        .map((pid) => this.movementsDb.find((m) => m.id === pid))
        .filter((p) => p && isEasier(p));

      // Prefer matching equipment peer when primary target requires different gear
      const sameGearPeer =
        candidate.equipment !== mov.equipment
          ? peers.find((p) => p.equipment === mov.equipment && isCandidateValid(p))
          : null;
      if (sameGearPeer) {
        return {
          movement: sameGearPeer,
          note: sameGearPeer.name
        };
      }

      if (isCandidateValid(candidate)) {
        return {
          movement: candidate,
          note: hop === 0 ? mov.scaleNote || candidate.name : candidate.name
        };
      }

      // Check remaining lateral peers at the same vertical tier (e.g. bar_inverted_rows <-> ring_rows)
      for (const peer of peers) {
        if (isCandidateValid(peer)) {
          return {
            movement: peer,
            note: peer.name
          };
        }
      }

      cursor = candidate;
    }

    return null;
  },

  isBenchmarkEligible(benchmark) {
    const activeIds = new Set(this.getActiveMovementPool().map((m) => m.id));
    return benchmark.items.every((item) => activeIds.has(item.movementId));
  }
};
