import {
  MOVEMENTS_DB,
  BiomechanicalStickAnimator,
  AppState,
  WorkoutGenerator,
  WorkoutSharing,
  WorkoutTimer
} from '../core/index.js';
import { lucide } from './lucide-icons.js';
import {
  animateTextUpdate,
  applyLadderMovementToWod,
  applyWodIntensity,
  bindWorkoutCard,
  renderWodIntensityControl,
  renderWorkoutCard,
  toggleWodAltBar,
  toggleWodOptions,
  toggleWodScaleBar,
  updateWodRow
} from './workout-card.js';
import * as modalBase from './modals/modal-base.js';
import * as advancedModal from './modals/advanced-modal.js';
import * as benchmarksModal from './modals/benchmarks-modal.js';
import * as demoModal from './modals/movement-demo-modal.js';
import * as scaleModal from './modals/scale-modal.js';
import * as shareModal from './modals/share-modal.js';
import * as timerFocusModal from './modals/timer-focus-modal.js';
import { bindSegmentedDrag } from './segmented.js';
import { bindEquipmentGrid, renderEquipmentGrid } from './settings/equipment-grid.js';
import * as movementMatrix from './settings/movement-matrix.js';
import { bindParameterControls, renderParameterControls } from './settings/parameter-controls.js';
import { renderSelectionPoolSummary } from './settings/pool-summary.js';
import * as quickBar from './settings/quick-bar.js';
import * as workoutActions from './actions/workout-actions.js';
import { bindCanvasHoverDelegation } from './canvas-hover.js';
import * as extensions from './extensions.js';
import * as timerDock from './timer/timer-dock.js';
import * as timerRestore from './timer/timer-restore.js';
import { bindFooterAbout } from './shell/footer-about.js';
import * as header from './shell/header.js';
import * as loadingPlaceholder from './shell/loading-placeholder.js';
import * as timerGuard from './shell/timer-reset-guard.js';
import { showToast } from './shell/toast.js';
import * as urlNotices from './shell/url-notices.js';

const UI = {
  get isOutdated() {
    return quickBar.isWodOutdated();
  },
  set isOutdated(value) {
    quickBar.setWodOutdated(value);
  },
  get _matrixShowAllEquipment() {
    return movementMatrix.isShowingAllEquipment();
  },
  set _matrixShowAllEquipment(value) {
    movementMatrix.setShowAllEquipment(value);
  },
  get _movementGridDirty() {
    return movementMatrix.isMovementGridDirty();
  },
  _isTimerOpen: false,
  _lastTimerActiveRow: null,
  _lastFocusKey: null,
  get _initialPlaceholderState() {
    return loadingPlaceholder.getPlaceholderState();
  },
  get _initialRevealTimer() {
    return loadingPlaceholder.getRevealTimer();
  },
  get _acceptedSettings() {
    return timerGuard.getAcceptedSettings();
  },
  set _acceptedSettings(settings) {
    timerGuard.setAcceptedSettings(settings);
  },
  get _timerResetAllowed() {
    return timerGuard.isTimerResetAllowed();
  },
  get _timerResetPrompt() {
    return timerGuard.getPendingPrompt();
  },
  _lastTimeCapKey: null,
  _lastTimerHighlightKey: null,

  async init() {
    AppState.loadFromStorage();

    WorkoutTimer.init({
      onTick: (snap) => {
        this.renderTimerSnapshot(snap);
        timerRestore.onTimerTick(snap);
      },
      onCue: (cue, snap) => this.handleTimerCue(cue, snap)
    });
    this.syncHeaderHeightVar();

    const sharedCfg = WorkoutSharing.loadConfigFromUrl();
    if (sharedCfg) {
      AppState.applyConfig(sharedCfg);
      AppState.saveToStorage();
    }

    this.initTheme();
    this.renderAppVersion();
    this.renderEquipmentGrid();
    this.renderMovementMatrix();
    this.renderParameterControls();
    this.bindEvents();

    try {
      // A timer saved before a reload or the app being killed (timer/timer-restore.js).
      const storedTimer = timerRestore.takeStoredTimer();
      let timerToRestore = null;
      const rawWodPayload = WorkoutSharing.getPayloadFromUrl();
      const sharedWod = await WorkoutSharing.loadWodFromUrl();
      if (sharedWod) {
        this.displayWod(sharedWod, { animate: false, playPreview: false });
        this.showSharedNotice(sharedWod);
        if (timerRestore.matchesWorkout(storedTimer, sharedWod)) timerToRestore = storedTimer;
        if (
          rawWodPayload &&
          WorkoutSharing.isLegacyWodPayload(rawWodPayload) &&
          window.history &&
          window.history.replaceState
        ) {
          try {
            const shortUrl = await WorkoutSharing.createShareUrl(sharedWod);
            window.history.replaceState(null, '', shortUrl);
          } catch {}
        }
      } else {
        this.clearSharedUrl();
        const storedWod = await timerRestore.decodeStoredWorkout(storedTimer);
        if (storedWod) timerToRestore = storedTimer;
        const initialWod = storedWod || WorkoutGenerator.generate();
        this.displayWod(initialWod, { animate: false, playPreview: false });
      }

      await this.waitForInitialPlaceholder();
      this.hideLoadingPlaceholder();
      this._restoreStoredTimer(timerToRestore);
      timerRestore.enableTimerPersistence();
      await this._notifyExtensions('onInit', this._getExtensionContext());
      if (AppState.currentWod) {
        await this._notifyExtensions('onWodDisplayed', AppState.currentWod);
      }

      if (!sharedWod && sharedCfg) {
        this.showToast('Custom setup loaded from link.');
      }
    } catch (err) {
      this.hideLoadingPlaceholder({ immediate: true });
      throw err;
    }
  },

  // Reopen the dock on a timer saved before a reload, paused. Not restoring
  // leaves the timer idle; enableTimerPersistence() then drops the snapshot.
  _restoreStoredTimer(stored) {
    if (!stored || !timerRestore.applyStoredTimer(stored)) return;
    this.openWorkoutTimer();
    if (!this._isTimerOpen) {
      WorkoutTimer.reset();
      return;
    }
    const snap = WorkoutTimer.getSnapshot();
    const at = snap ? WorkoutTimer.formatClock(snap.elapsedSec) : '';
    this.showToast(at ? `Timer restored, paused at ${at}.` : 'Timer restored, paused.');
  },

  waitForInitialPlaceholder(minVisibleMs = 550) {
    return loadingPlaceholder.waitForInitialPlaceholder(minVisibleMs);
  },

  hideLoadingPlaceholder({ immediate = false } = {}) {
    loadingPlaceholder.hideLoadingPlaceholder({ immediate });
  },

  renderAppVersion() {
    header.renderAppVersion();
  },

  // ===========================================================================
  // THEME MANAGEMENT (System default + User override)
  // ===========================================================================
  initTheme() {
    header.watchSystemTheme(() => {
      if (AppState.theme === 'system') {
        this.applyTheme();
      }
    });
    this.applyTheme();
  },

  applyTheme() {
    const isDark = header.renderTheme(AppState.theme);
    this.syncNativeStatusBar(isDark);
    BiomechanicalStickAnimator.notifyStateChange({ redraw: true });
  },

  // The iOS app's status bar; see shell/header.js for the native contract.
  syncNativeStatusBar(isDark) {
    header.syncNativeStatusBar(isDark);
  },

  cycleTheme() {
    AppState.theme = header.nextTheme(AppState.theme);
    AppState.saveToStorage();
    this.clearConfigUrl();
    this.applyTheme();
  },

  resetThemeToAuto() {
    AppState.theme = 'system';
    AppState.saveToStorage();
    this.clearConfigUrl();
    this.applyTheme();
  },

  clearConfigUrl() {
    urlNotices.clearConfigUrl();
  },

  // ===========================================================================
  // SHARING & TOAST FEEDBACK
  // ===========================================================================
  showSharedNotice(wod) {
    urlNotices.showSharedNotice(wod);
  },

  clearSharedUrl() {
    urlNotices.clearSharedUrl();
  },

  showToast(message, type = 'success') {
    showToast(message, type);
  },

  async shareConfig() {
    return workoutActions.shareConfig(this);
  },

  openShareModal() {
    shareModal.openShareModal(AppState.currentWod);
  },

  closeShareModal() {
    shareModal.closeShareModal();
  },

  // ===========================================================================
  // RUNNING-TIMER GUARD (shell/timer-reset-guard.js)
  // ===========================================================================
  _hasTimerInProgress() {
    return timerGuard.hasTimerInProgress(this._isTimerOpen, WorkoutTimer);
  },

  _captureGeneratorSettings() {
    return timerGuard.captureGeneratorSettings(AppState);
  },

  _restoreGeneratorSettings(settings) {
    timerGuard.restoreGeneratorSettings(AppState, settings);
    this.renderEquipmentGrid();
    this.renderMovementMatrix();
    this.renderParameterControls();
  },

  _runWithTimerResetAllowed(fn) {
    timerGuard.runWithTimerResetAllowed(fn);
  },

  // Called by markWodOutdated(true) after a setting has already changed.
  // Returns true when the change is held while the user decides.
  _guardTimerFromSettingsChange() {
    return timerGuard.guardSettingsChange({
      timerInProgress: () => this._hasTimerInProgress(),
      onReset: () => this.markWodOutdated(true),
      onKeep: (accepted) => this._restoreGeneratorSettings(accepted)
    });
  },

  // For actions that replace the workout on purpose. Returns true when the
  // action must stop; "Reset timer" re-runs it with the guard lifted.
  _guardTimerFromWorkoutReplace(
    rerun,
    message = 'Rolling a new workout will reset your running timer.'
  ) {
    return timerGuard.guardWorkoutReplace({
      timerInProgress: () => this._hasTimerInProgress(),
      rerun,
      message
    });
  },

  _confirmTimerReset(message) {
    return timerGuard.confirmTimerReset(message);
  },

  // ===========================================================================
  // OUTDATED STATE & QUICK BAR SYNC
  // ===========================================================================
  markWodOutdated(isOutdated = true) {
    if (isOutdated && this._guardTimerFromSettingsChange()) return;
    // The settings this workout (and any timer on it) now reflect; "Keep
    // timer" in the reset prompt restores them.
    this._acceptedSettings = this._captureGeneratorSettings();
    quickBar.markWodOutdated(isOutdated, {
      onOutdated: () => {
        this.closeWorkoutTimer();
        this.clearConfigUrl();
      }
    });
  },

  updateFloatingRerollVisibility() {
    quickBar.updateFloatingRerollVisibility(this._activeModalCount);
  },

  syncQuickBar() {
    quickBar.syncQuickBar(AppState);
    this.renderSelectionPoolSummary();
  },

  renderSelectionPoolSummary() {
    renderSelectionPoolSummary(WorkoutGenerator.getSelectionWorkoutStats());
  },

  // ===========================================================================
  // EQUIPMENT, MOVEMENT POOL & PARAMETER RENDERERS (Advanced Mode)
  // ===========================================================================
  renderEquipmentGrid() {
    renderEquipmentGrid(AppState.equipmentStates);
    this.syncQuickBar();
    lucide.createIcons();
  },

  getMatrixSourceMovements() {
    return movementMatrix.getMatrixSourceMovements(AppState);
  },

  renderMovementMatrix() {
    movementMatrix.renderMovementMatrix(AppState, {
      gridVisible: this._isAdvancedModalOpen && this._activeAdvTab === 'movements'
    });
    this.syncQuickBar();
    lucide.createIcons();
  },

  renderParameterControls() {
    renderParameterControls(AppState);
    this.syncQuickBar();
  },

  // ===========================================================================
  // WORKOUT DISPLAY & INLINE INTENSITY / ROW UPDATES
  // ===========================================================================
  animateTextUpdate(el, nextText) {
    animateTextUpdate(el, nextText);
  },

  renderWodIntensityControl(wod) {
    renderWodIntensityControl(wod);
  },

  applyWodIntensity(tier) {
    const wod = AppState.currentWod;
    if (!applyWodIntensity(wod, tier)) return;
    WorkoutTimer.setWorkout(wod, { preserveIfSame: true });
    if (this._isTimerOpen) {
      this.animateTimerRefresh();
    }
  },

  generateAndDisplayWod() {
    if (this._guardTimerFromWorkoutReplace(() => this.generateAndDisplayWod())) return;
    this.clearSharedUrl();
    const wod = WorkoutGenerator.generate();
    this.displayWod(wod);
  },

  displayWod(wod, { animate = true, playPreview = true } = {}) {
    AppState.currentWod = wod;
    const sig = wod ? WorkoutGenerator.getWodSignature(wod) : null;
    // 'AMRAP:' is the empty "no movements enabled" placeholder, never recorded.
    if (sig && sig !== 'AMRAP:') AppState.addRecentWorkout(sig, wod.nameId);
    this.markWodOutdated(false);

    renderWorkoutCard(wod, { animate, playPreview });
    // Static icons outside the card's lit-rendered parts; lit templates use icon().
    lucide.createIcons();

    this._lastTimerActiveRow = null;
    this._lastFocusKey = null;
    this._lastTimeCapKey = null;
    this._lastTimerHighlightKey = null;
    WorkoutTimer.setWorkout(wod);
    if (!wod.items || wod.items.length === 0) {
      this.closeWorkoutTimer();
    } else if (this._isTimerOpen) {
      this.animateTimerRefresh();
    }

    if (this._extensionsInitialized) {
      this._notifyExtensions('onWodDisplayed', wod);
    }
  },

  toggleWodAltBar(idx, dismissed) {
    toggleWodAltBar(AppState.currentWod, idx, dismissed);
  },

  toggleWodScaleBar(idx, dismissed) {
    toggleWodScaleBar(AppState.currentWod, idx, dismissed);
  },

  toggleWodOptions(hidden) {
    toggleWodOptions(AppState.currentWod, hidden);
  },

  updateWodRow(idx) {
    const wod = AppState.currentWod;
    if (!wod || !wod.items || !wod.items[idx]) return;

    const sig = WorkoutGenerator.getWodSignature(wod);
    if (sig) AppState.addRecentWorkout(sig, wod.nameId);
    // A swap can rename the workout.
    for (const id of ['wodTitle', 'timerFocusWodTitle', 'sharedWodTitleNotice']) {
      const titleEl = document.getElementById(id);
      if (titleEl && titleEl.textContent !== wod.title) titleEl.textContent = wod.title;
    }

    updateWodRow(wod, idx, {
      onUpdated: () => {
        this._lastFocusKey = null;
        this._lastTimeCapKey = null;
        this._lastTimerHighlightKey = null;
        WorkoutTimer.setWorkout(wod, { preserveIfSame: true });
        if (this._isTimerOpen) {
          this.animateTimerRefresh();
        }
      }
    });
  },

  applyLadderMovementToWod(targetMovId) {
    const idx = this._demoContext?.wodRowIndex;
    if (!applyLadderMovementToWod(AppState.currentWod, idx, targetMovId)) return;
    this.closeMovementDemoModal();
    this.updateWodRow(idx);
  },

  // ===========================================================================
  // MODALS (src/ui/modals/*): the facade keeps every method's name and signature.
  // ===========================================================================
  lockBodyScroll() {
    modalBase.lockBodyScroll();
  },

  unlockBodyScroll() {
    modalBase.unlockBodyScroll();
  },

  // Used by the iOS wrapper (WodrollExtensions) for its own modals.
  _openModalEl(modal, card) {
    modalBase.openModalEl(modal, card);
  },

  _closeModalEl(modal, card, onAfterClose = null) {
    modalBase.closeModalEl(modal, card, onAfterClose);
  },

  // The advanced modal's movements tab, drawn by settings/movement-matrix.js.
  _advancedModalContent() {
    return {
      renderMovementMatrix: () => this.renderMovementMatrix(),
      clearMovementGrid: () => this._clearMovementGrid()
    };
  },

  _clearMovementGrid() {
    movementMatrix.clearMovementGrid();
  },

  openAdvancedModal(initialTab = 'equipment') {
    if (advancedModal.openAdvancedModal(initialTab, this._advancedModalContent())) {
      lucide.createIcons();
    }
  },

  closeAdvancedModal() {
    advancedModal.closeAdvancedModal(this._advancedModalContent());
  },

  switchAdvancedTab(tabId) {
    advancedModal.switchAdvancedTab(tabId, this._advancedModalContent());
  },

  _demoData() {
    return {
      currentWod: AppState.currentWod,
      equipmentStates: AppState.equipmentStates
    };
  },

  openMovementDemoModal(movementId, options = {}) {
    if (demoModal.openMovementDemoModal(movementId, options, this._demoData())) {
      lucide.createIcons();
    }
  },

  renderMovementProgressionInDemo(mov, wodRowIndex) {
    demoModal.renderMovementProgressionInDemo(mov, wodRowIndex, this._demoData());
  },

  closeMovementDemoModal() {
    demoModal.closeMovementDemoModal();
  },

  openBenchmarksModal(filter = 'all') {
    benchmarksModal.openBenchmarksModal(filter, () => this.renderBenchmarksModal(filter));
  },

  updateBenchmarkFilterButtons(activeFilter) {
    benchmarksModal.updateBenchmarkFilterButtons(activeFilter);
  },

  closeBenchmarksModal() {
    benchmarksModal.closeBenchmarksModal();
  },

  renderBenchmarksModal(filter = 'all', searchQuery = '') {
    benchmarksModal.renderBenchmarksModal(filter, searchQuery, (bm) =>
      AppState.isBenchmarkEligible(bm)
    );
    lucide.createIcons();
  },

  openScaleModal(pattern = 'ALL', options = {}) {
    // The graph is lazy-loaded; this runs at once when it is already in.
    scaleModal.whenGraphViewReady(() => {
      const opened = scaleModal.openScaleModal(options, () =>
        this.renderScaleModal(
          pattern || 'ALL',
          scaleModal.getLibrarySearchQuery(),
          options.selectedMovementId || null
        )
      );
      if (opened) lucide.createIcons();
    });
  },

  closeScaleModal(preserveReturnState = false) {
    scaleModal.closeScaleModal(preserveReturnState);
  },

  renderScaleModal(patternFilter = 'ALL', searchQuery = '', selectedMovementId = null) {
    scaleModal.renderScaleModal(
      patternFilter,
      searchQuery,
      selectedMovementId,
      (movId) => {
        this.openMovementDemoModal(movId);
      },
      () => AppState.equipmentStates
    );
  },

  // Open-modal state lives in the modal modules; these keep the old names working.
  get _activeModalCount() {
    return modalBase.getActiveModalCount();
  },
  get _isAdvancedModalOpen() {
    return advancedModal.isAdvancedModalOpen();
  },
  get _activeAdvTab() {
    return advancedModal.getActiveAdvTab();
  },
  get _demoContext() {
    return demoModal.getDemoContext();
  },
  get _returnToDemoState() {
    return scaleModal.getReturnToDemo();
  },
  set _returnToDemoState(state) {
    scaleModal.setReturnToDemo(state);
  },
  get _librarySearchQuery() {
    return scaleModal.getLibrarySearchQuery();
  },
  set _librarySearchQuery(query) {
    scaleModal.setLibrarySearchQuery(query);
  },
  get _activeBFilter() {
    return benchmarksModal.getBenchmarkFilter();
  },
  set _activeBFilter(filter) {
    benchmarksModal.setBenchmarkFilter(filter);
  },
  get _isTimerFocusOpen() {
    return timerFocusModal.isTimerFocusOpen();
  },

  // ===========================================================================
  // EVENT BINDINGS
  // ===========================================================================
  _bindCanvasHoverDelegation() {
    bindCanvasHoverDelegation();
  },

  bindEvents() {
    this._bindCanvasHoverDelegation();
    header.bindHeader({ ui: this });
    bindFooterAbout();

    // Settings panel: quick bar, equipment grid, movement matrix, parameters
    const getState = () => AppState;
    quickBar.bindQuickBar({ ui: this, getState });
    advancedModal.bindAdvancedModal({ ui: this });

    bindEquipmentGrid({ ui: this, getState });
    movementMatrix.bindMovementMatrix({ ui: this, getState });
    bindParameterControls({ ui: this, getState });
    bindSegmentedDrag(document.body);

    // Floating Re-Roll Button (visible when top #rerollWodBtn scrolls off screen)
    quickBar.bindFloatingReroll({ ui: this });

    // Workout card: intensity switch, swaps, alternatives, movement demo
    bindWorkoutCard({ getWod: () => AppState.currentWod, ui: this });

    workoutActions.bindWorkoutActions({ ui: this });
    urlNotices.bindSharedNotice();

    demoModal.bindMovementDemoModal({ ui: this });
    shareModal.bindShareModal({ ui: this });
    benchmarksModal.bindBenchmarksModal({
      ui: this,
      loadBenchmark: (bm, card) => {
        if (
          this._guardTimerFromWorkoutReplace(
            () => card.click(),
            'Loading this workout will reset your running timer.'
          )
        )
          return;
        this.clearSharedUrl();
        this.displayWod(WorkoutGenerator.formatBenchmarkWod(bm));
        this.closeBenchmarksModal();
      }
    });
    timerDock.bindTimerDock({ ui: this });
    scaleModal.bindScaleModal({
      ui: this,
      findMovement: (id) => MOVEMENTS_DB.find((m) => m.id === id)
    });
    scaleModal.prefetchGraphView();
  },

  // ===========================================================================
  // WORKOUT TIMER DOCK & VISUAL/AUDIO CUES
  // ===========================================================================
  toggleWorkoutTimer() {
    return timerDock.toggleWorkoutTimer(this);
  },

  _animateWorkspaceFlip(applyLayoutFn) {
    return timerDock.animateWorkspaceFlip(applyLayoutFn);
  },

  _clearTimerExitStyles(timerSection) {
    return timerDock.clearTimerExitStyles(timerSection);
  },

  openWorkoutTimer() {
    return timerDock.openWorkoutTimer(this);
  },

  closeWorkoutTimer() {
    return timerDock.closeWorkoutTimer(this);
  },

  openTimerFocusModal() {
    return timerDock.openTimerFocusModal(this);
  },

  closeTimerFocusModal() {
    return timerDock.closeTimerFocusModal(this);
  },

  handleTimerAction(action) {
    return timerDock.handleTimerAction(this, action);
  },

  syncHeaderHeightVar() {
    header.syncHeaderHeightVar();
  },

  _setText(el, val) {
    return timerDock.setText(el, val);
  },

  _setClass(el, cls) {
    return timerDock.setClass(el, cls);
  },

  _setIconState(root, selector, activeKey) {
    return timerDock.setIconState(root, selector, activeKey);
  },

  _updateTimeCapBadgeState(isOpen, status, liveClockText = null) {
    return timerDock.updateTimeCapBadgeState(this, isOpen, status, liveClockText);
  },

  renderTimerSnapshot(snap) {
    return timerDock.renderTimerSnapshot(this, snap);
  },

  syncTimerRowHighlights(snap) {
    return timerDock.syncTimerRowHighlights(this, snap);
  },

  renderTimerFocusMovements(snap) {
    return timerDock.renderTimerFocusMovements(this, snap);
  },

  _pulseOnce(el, animClass) {
    return timerDock.pulseOnce(el, animClass);
  },

  animateTimerRefresh() {
    return timerDock.animateTimerRefresh(this);
  },

  _extensionsInitialized: false,

  _getExtensionContext() {
    return extensions.getExtensionContext(this);
  },

  async _notifyExtensions(hookName, payload) {
    return extensions.notifyExtensions(this, hookName, payload);
  },

  handleTimerCue(cue, snap) {
    return timerDock.handleTimerCue(this, cue, snap);
  }
};

// Re-check the floating re-roll button whenever a modal opens or closes.
modalBase.onActiveModalCountChange(() => UI.updateFloatingRerollVisibility());

extensions.installExtensionRegistry(UI);

export { UI };
