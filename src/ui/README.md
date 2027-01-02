# `src/ui`: how UI features are built

`ui.js` is the `UI` facade: init, event wiring and methods that delegate to
one module per feature. Features are rendered with
[lit-html](https://lit.dev/docs/libraries/standalone-templates/) (the `lit-html`
package only, not `lit`). How things look is in [`DESIGN.md`](../../DESIGN.md).

## The rules

1. **One module per feature.** It exports `render*` functions that draw the
   feature and a `bind*` function that wires its events, plus any action the
   rest of the app calls (`openRowQuestion`, `updateWodRow`, …).
2. **State goes in explicitly.** Pass the data to render (`wod`, `item`, …) as
   arguments. A module may keep private render state (such as which row is
   animating), but it doesn't read `AppState`; `bind*` takes a getter instead.
3. **No `innerHTML` with interpolated data.** Build markup with lit's `html`
   templates and draw it with `render(template, container)`. lit escapes every
   `${…}` in text and attribute values, so you don't call `escapeHtml` there.
4. **`UI` stays the public facade.** Every `UI` method keeps its name and
   signature and delegates to the module, because the iPhone app calls them, see
   below. Wiring that needs other features (timer, modals) stays in the facade.

## What the iPhone app relies on

The iPhone app is a wrapper with its own repository (`wodroll-app`, `app-web/`). It
registers through `WodrollExtensions` (`extensions.js`), adds its buttons to this page and
opens its own screens over it. `test/ios-wrapper-contract.test.js` checks the places it needs.
Keep these:

| What                                                                                            | For                                        |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `#appHeader nav` with the parent of `#themeToggleBtn` as its child                              | Logbook goes before the light/dark button  |
| `#wodTitle`                                                                                     | The name of the workout in its questions   |
| `#shareWodBtn`, in a parent with room for one more button                                       | Log goes before it                         |
| `#wodTimerCompactCard` with its parts and buttons (`data-timer-…`)                              | Its own small timer says and does the same |
| `.timer-full-controls`                                                                          | Log goes at its end                        |
| `#wodTimerDesktopCard`                                                                          | Log goes at its end                        |
| `UI.displayWod`, `showToast`, `showSharedNotice`, `applyTheme`, `_guardTimerFromWorkoutReplace` | A workout from the logbook or a link       |
| `WorkoutSharing.readSharedLink`, `UI.closeAllModals`                                            | A link to the website opened in the app    |
| `UI._hasTimerInProgress`, `_confirmTimerReset`, `_runWithTimerResetAllowed`                     | To ask before a link resets the timer      |
| `UI.confirmTimerStop`, `confirmTimerRestart` (each says whether to go on), `closeWorkoutTimer`  | To ask about them in its own way           |
| `UI.renderEquipmentGrid`, `renderParameterControls`, `renderMovementMatrix`                     | Settings from a link                       |
| `UI._openModalEl`, `_closeModalEl` and `UI.close…Modal`                                         | Its screens, and going back                |
| The variables at the top of `css/styles.css`                                                    | Colors of its screens                      |
| The hooks `onInit`, `onWodDisplayed`, `onTimerSnapshot`, `onWorkoutFinished`                    | To start, and follow workout and timer     |
| `AppState`, `UI`, `WorkoutTimer`, `WorkoutSharing` in what `onInit` gets                        | What it reads and calls                    |

`public/.well-known/apple-app-site-association` lets links to wodroll.app open the app.
`test/app-links.test.js` checks it, and the deploy checks that it is online.

The script in the head of `index.html` sets `.native-app` on the root there, before the
first paint. `.web-only` and `.app-only` hide what the other one shows.

## Motion

`motion.js` is the one way to animate from a script. It has the curve and the durations
(`MS`), the same as in `css/tokens.css`.

- `play(el, keyframes, { ms, delay, key })` animates. With a `key`, the next animation with
  that key on the element takes over from where this one is. With reduced motion, or in a
  hidden tab, it does nothing. The promise resolves at the end in every case.
- `animateHeight(el, change)` runs a change, then moves the element from its old height to the
  new one. `flip(els, change)` slides elements from where they were.
- `pop(el)` is for an icon that has taken the place of another one.

First bring the page to its final state, then animate towards it. That way a tap in the middle
finds the finished page, and nothing depends on an animation ending. What is on its way out is
`inert`. CSS transitions use `var(--ms-…)` and `var(--ease)`, and `.press` is the answer of a
button to a finger.

## Modals

`modals/modal-base.js` owns what every modal shares:

- Opening and closing, with their motion: `openModalEl` and `closeModalEl`.
- The scroll lock, with a counter of open modals. Touch devices pin the body, but not for a
  surface, see below. With a mouse the page keeps its scroll bar and only the scrolling is
  blocked, so the layout never moves.
- Clicks on the backdrop: `bindBackdropClose`.
- One Escape listener. Each modal registers with `registerEscapeClose(id, ESCAPE_PRIORITY.x,
  close)`. Escape closes the dialog on top, or without one the shown modal with the lowest
  priority number. The timer-reset `<dialog>` catches Escape before all of them, in the
  capture phase.

To add a modal, give it a slot in `ESCAPE_PRIORITY`. `UI.closeAllModals` closes every
registered one, but not Setup beside the workout, which is part of the page.

The app modals are native `<dialog class="app-modal">`s opened with
`showModal()`, each with `aria-labelledby` on its title, `tabindex="-1"` and
`autofocus`. Opening focuses the dialog itself (not a search field), and
`close()` returns focus to the opener. The dialog fills the window and is the
dimmed backdrop; the card is its child. The Escape listener cancels the native
close request, and a `cancel` or `close` from the browser goes through the same
per-modal close.

`data-surface` says what the card is (`css/styles.css`, "Sheets and dialogs"):

| Value    | Below 1024px                    | From 1024px     |
| -------- | ------------------------------- | --------------- |
| `sheet`  | comes up out of the bottom edge | centered dialog |
| `full`   | comes up and fills the screen   | centered dialog |
| `dialog` | centered dialog                 | centered dialog |

With `data-wide="panel"` a sheet is a panel beside Setup from 1024px, see below. With
`data-wide="full"` a `full` one fills a wide screen as well: the full-screen timer.
What fills the screen has the color of the page (`--page`), because Safari's toolbar fades
into that.

Build the card from `.surface`, `.surface-handle` (grabber and header),
`.surface-title`, `.surface-close` and `.surface-body` (the part that scrolls). Set the
width of the dialog with `--dialog-width`. `bindSheetDrag` (`modals/sheet-drag.js`) lets the
header drag the card down to close it. It leaves buttons and fields alone, and does nothing
where the card is a centered dialog. With `canDrag` a part that sometimes scrolls drags only
while it does not. `bindSheetPull` lets a bar at the bottom pull a `full` one up. There a pull
can start on a button too, and then does not press it. `data-moving` is on a card while it
moves: what fills the screen has the corners of a sheet for that time.

A surface stops being modal the moment it starts to close: focus, taps and
scrolling go back to the page (or the dialog below) at once, and what is still
moving out is `inert`. It becomes a `popover` for that time, to stay in the top layer,
and `--window-top` follows the page, so it leaves from where it was seen even when the
page moves. For that time it ends where the page does (`--overhang-out`), so that the page
does not get longer. Opening it again takes over from where it is.

On a phone no surface is fixed: they are `absolute`, part of the page, at the place
where the window is (`--window-top`), and they go on `--sheet-overhang` below the
window. A `dialog` has as much padding there, so its card stays in the middle of the window. iOS Safari draws only what is part of the scrolling page under its toolbar.
Everything fixed, or in something fixed, it cuts off at the edge of the window, and
fills the rest with one color. So `lockBodyScroll` does not pin the body for a surface
either: it hides the root's overflow, puts the page back when it moves, and
`touch-action` keeps swipes on the lists. The end padding of what scrolls in a sheet is
`--sheet-end`, so that its last line can be scrolled clear of the toolbar.

Safari colors the area behind its status bar like the fixed element at that edge, but
ignores one as large as the window, such as the dialog. So there is an 8px strip,
`.page-edge`: at the top of a sheet and of a `dialog`, in the color of the
dimmed page (a tap on it counts as one on the backdrop); and at the top of the card of
`full`, in its color. There is none at the bottom: Safari would fill the area under its toolbar
with that color, over the page. The toolbar itself fades into the color of the body, so behind a
`dialog` the body has the dimmed color too (css/styles.css). Safari takes its color once, as soon as it is there. So it doesn't fade
in, and when light or dark changes it is taken out for a moment (`.recoloring`,
`shell/header.js`). It leaves as soon as the surface starts to close, while it is a
`popover`: Safari then brightens that area together with the page. The iPhone app doesn't need it.

What covers the whole page dims nothing. Its card has a shadow (`--cover-shadow`) while it moves.

### Sheets over sheets

On a phone a `sheet` opened over a `sheet` stacks on it (`modals/sheet-stack.js`); you
don't have to do anything for it. The lower one stays open and steps back: it gets
narrower, moves until 10px of it are seen above the upper one, and gets darker. If the
upper one is lower than it, it only gets darker. `full` and `dialog` cover what is below
them and leave it in place.

`arrangeSheets` runs after every opening and closing and marks who is where:
`data-stacked` on the upper dialog (10px lower, no dimming of its own, lighter colors in
the dark) and `data-back` on the lower card. How far that card has stepped back is
`--back`, from 0 to 1, and CSS does the rest with `translate`, `scale` and a layer over
the card, because a drag and the way in and out use `transform`. A drag sets `--back` by
the finger. With `data-still` the card is in its place at once, which is also so after the
window has changed. The upper sheet's `.page-edge` has the color of the lower one's, so
nothing changes behind Safari's status bar.

### The panel beside Setup

Movements and Equipment have `data-wide="panel"`: from 1024px they slide out from under
`#setupColumn`, one at a time. Equipment is only used there, and closes when the window gets
narrow. `--panel-width` sets the width. A panel is opened with `show()`, so it is not modal and not in the top layer, where it could not
lie under the sidebar. `modals/side-panel.js` makes `.page-content` and `#appHeader` inert instead,
and the page doesn't scroll. Setup stays in use, and so does Roll, which floats over the panel: what changes there is drawn in the panel
as well. The toast and a menu of Setup stay in `<body>` and are over it.

When the window crosses 1024px, `reshapeModals()` (`modals/reshape-modals.js`) turns the panel
into a sheet or back. It closes and opens it again without moving it, together with what is open over it, and keeps
the focus. A toast over the panel moves into the sheet. `shell/page-frame.js` calls it after
it has moved Setup.

### Focus given by code

Use `giveFocus(el)` (`focus.js`) for a button that gets the focus after a dialog has had it.
A plain `focus()` shows the ring there in Safari, also after a tap. `giveFocus` shows it only
when the last input came from the keyboard.

### Modals without `data-surface`

`openModalEl` still takes elements without `data-surface`: the iOS wrapper's plain
divs. They fade by CSS classes and close after the
fade. While a dialog is open, `hoistAboveModals()` moves such a div, and the
toast, into the top-most modal dialog, because the rest of the page is inert and
painted below it. They go back when that dialog closes.

A modal module keeps its own open state and exports `open*` / `close*` /
`render*` plus a `bind*({ ui, … })`. Content that belongs to another feature
(the movement matrix of Movements, the full-screen timer's clock and movements) is passed in as callbacks from the facade.

## The workout's rows

`workout-row.js` has the templates of a row, its questions, its minute, Undo and its options.
`workout-card.js` draws them, keeps which question is open and moves what changed.

`openRowQuestion(wod, idx, question)` opens "Too hard?" (`scale`) or "No gear?"
(`gear`) of one row and closes the one that was open; `null` closes it. `updateWodRow` draws
the new movement at once and only then moves it into place, so the next tap always finds the
finished row. Options that are still on their way out are `inert`.

`swap-history.js` makes both kinds of swap (an option of a row, and one picked in the
movement's details) and keeps the workout as it was before each. `workout-card.js` clears it
when a new workout is drawn. Undo, on every changed row, takes back the last swap of that row:
the workout goes back to before it, and the swaps made since are made again. The intensity
picked last stays. `updateWodRow` then draws the row.

The options lie outside `.wod-row-main`, which is a grid on a wide card. While they close they
are `position: absolute`, and a grid would put them at the top of the row.

`workout-change.js` moves from the workout before to a new one: a roll, a benchmark. The new
one is in the page first. The old rows, and a copy of the old title, lie over it as `.wod-old`
and fade out, `inert` and without their ids and `data-*`, so nothing finds them. Another roll
meanwhile takes over from what is seen.

## Shared classes and labels

`control-classes.js` has the classes of the filters. `labels.js` turns generated
workout text into display text (title case for names, reps without the interval). The
shared image in `src/sharing/` uses it too, so it must not import `core/index.js`.

`wrapping.js` says where these texts may break into lines: use `nameTemplate(text)` for the name
of a movement and `lineTemplate(line)` for the line under the title.

## Segmented controls

`segmented.js` draws one choice out of a few, with a thumb that slides and can
be dragged. Render it with the chosen `value` and handle the buttons' `click`;
`bindSegmented`, bound once on `document.body`, turns a drag and the arrow keys into clicks.
It is a radio group: Tab stops at the choice, and the arrow keys move it.
Keep the same container between renders, or the thumb jumps instead of sliding.
With long words (`data-long`) and too little room for them, as with large text on a small
phone, the options are below each other. Then they are tapped, not dragged.

## Menus

`openMenu(anchor, { label, value, options, onPick })` in `menu.js` opens a menu
that grows from its button. It sits in the button's dialog or in the page, above
the button when there is no room below, and closes on a tap elsewhere, a scroll
or a resize. That tap still does what it was meant for.

## Setup panel

`settings/setup-panel.js` draws every setting into `#setupPanel`: the first page
and, on a phone, the page with the equipment list that slides over it (`showSetupPage`). It doesn't know
where the panel is: `shell/page-frame.js` moves it. It also keeps
whether the workout on screen is out of date. Every `[data-roll-label]` then says
"Update" instead of "Roll". The rest of `settings/`:

- `equipment-grid.js`: the list with the Have / Opt / Off switches. It is one element,
  `#equipmentGrid`, which `page-frame.js` moves between Setup's page and `#equipmentModal`,
  the panel of a wide screen (`modals/equipment-panel.js`).
- `pool-summary.js`: how many workouts match, or a warning that none do. The warning is also
  on a phone at the end of the equipment list and of Movements (`[data-pool-warning]`).
- `movement-matrix.js`: the filters, movement cards and intensity chart of
  Movements (`modals/advanced-modal.js`).

`UI.openSetup(page)` and `UI.closeSetup()` go to the panel and back. A new workout
(`UI.displayWod`) closes the sheet, and Movements. On a wide screen Setup stays as it is.
Lit draws the panel again on each change, so what other code sets on it (`inert`,
`aria-expanded`, the text of `#setupPoolText` and `[data-pool-warning]`) is not bound in the template. The Movements
row has `aria-expanded` only on a wide screen, where it stays in view and also closes them.

The modules' `render*` functions take `AppState` (or the part they draw) as an
argument, and their `bind*({ ui, getState })` functions call back through the
`UI` facade. That way the timer-reset guard in `UI.markWodOutdated` still runs
on every settings change. `UI.renderEquipmentGrid`, `renderParameterControls` and
`syncQuickBar` all draw the panel.

Containers that index.html fills with placeholder markup go through
`renderOwned()` (`render-owned.js`), which clears them before lit's
first render. The movement grid is keyed on a render counter, so each render
gets fresh canvases to register with the animator. An icon whose class changes with state is wrapped in `keyed(class, …)`.
`createIcons()` swaps every `[data-lucide]` svg for a copy, so without the key
lit would update a detached node.

## App shell

The logo scrolls away with the page. Only the buttons that float stay. On a phone the
workout runs under them and under the status bar. iOS Safari blurs it there itself, but
only while nothing fixed reaches the top or bottom edge of the window, so `.page-header`
and `.bottom-bar` are no larger than their buttons. The edges would also cut off a shadow
larger than `--float-shadow`. In the iPhone app and from the home screen nobody blurs the
status bar, so `body::before` does. After a change check both edges in Safari on iOS: at
rest, scrolled and with a sheet open.

`shell/` holds the page-level pieces:

- `loading-placeholder.js`: the initial placeholder's minimum time and fade.
- `setup-sidebar.js`: opens and closes Setup beside the workout on a wide screen. That is the
  class `setup-open` on the root and `wodroll_setup_open` in local storage, which an inline
  script in index.html reads before first paint. CSS turns the class into `--setup-width`. The
  page, the bottom bar and the panel start there. On a phone the class does nothing.
- `page-frame.js`: moves the one `#setupPanel` between `#setupColumn` (the sidebar, from
  1024px) and `#setupSheet`, keeping its page, scroll position and focus. An open
  sheet closes at once when the window gets wide (`closeModalAtOnce`; the width
  is in `wide-screen.js`), and the sidebar is open in its place. When the user closes Movements, `focusMovementsRow` gives
  the focus to its row.
- `bar-heights.js`: writes the heights of the bottom bar and of the timer's bar and card to
  `--bar-height`, `--timer-bar-height` and `--timer-card-height`. `--bottom-inset` and
  `--top-inset` follow from them.
- `header.js`: the version badge, the light/dark button and `syncNativeStatusBar`.
  The button's result is saved as "follow the device" when the device shows the
  same (`nextTheme`).
  In the iOS app, `syncNativeStatusBar` calls
  `Capacitor.Plugins.SystemBars.setStyle({ style: 'DARK' | 'LIGHT' })`.
- `url-notices.js`: clearing `cfg` and shared-workout parts from the URL, and
  the shared-workout banner.
- `toast.js`: the toast, centered above `--bottom-inset`. Its message is always
  text.
- `footer-about.js`: the footer's About text. At the end of the page it goes up into view
  while it unfolds, clear of the bottom bar, unless someone scrolls meanwhile.
- `timer-reset-guard.js`: the running-timer guard and its `<dialog>`. Escape
  is caught first, in the capture phase, and Keep is the default. A timer that was
  hidden with time left counts too. Intensity asks too where it would
  start the clock over, as with other Tabata intervals.

`UI` keeps the private names (`_guardTimerFromSettingsChange`,
`_acceptedSettings`, …) as delegating methods and accessors.

## Timer, actions and extensions

- `timer/timer-start.js`: the two start buttons (`#wodTimeCapBadge` in the bottom
  bar, `#wodStartBtn` beside the title) and how the timer comes and goes. Whether it
  is open is the class `timer-open` on the root; CSS shows the bar or the card. The
  class changes first and the motion follows, so a tap never waits.
- `timer/timer-dock.js`: the phone's timer bar (`#wodTimerCompactCard`), the wide card
  (`#wodTimerDesktopCard`), what the full screen has in common with them, and the cue
  effects, plus `bindTimerDock`. `UI.startWorkoutTimer` opens the timer and starts it,
  `UI.openWorkoutTimer` only opens it, `UI.closeWorkoutTimer` clears and hides it.
  `UI.stopWorkoutTimer` and `UI.restartWorkoutTimer` ask first (`shell/timer-reset-guard.js`).
  `[data-timer-part]` marks what only some formats show: `rounds`, `finish` and `now`.
  For Time workouts with rounds or sets (`src/timer/round-target.js`) have `rounds`, and its
  button finishes on the last one. The iPhone app reads `rounds`, `roundTarget`, `roundWord`,
  `isLastRound` and `setNow` of the timer's snapshot.
  Functions that need the facade take `ui` first and call back through it, and the
  timer's render keys (`_lastFocusKey`, …) stay on `UI`.
- `timer/timer-full.js`: the rest of the full-screen timer (`#timerFocusModal`, a `full`
  sheet, `modals/timer-focus-modal.js`): the current movement or the list, and the area to
  tap (`tapAreaOf`). All of that area counts only while the clock runs. When finished, + and −
  correct the count.
- `timer/second-tap.js`: the second tap of a double tap does nothing where the first one
  has just put another button under the finger. Taps that count rounds and go on when the
  time is over do nothing either, and one that comes within a second of the last counted round
  does not finish a For Time workout.
- `round-feedback.js`: what a counted round looks like. It writes every
  `[data-round-counter]`, and the wave spreads from the finger.
- `actions/workout-actions.js`: share setup, roll, and reset
  preferences (`bindWorkoutActions`). Sharing a workout is `modals/share-modal.js`,
  a sheet drawn from the registry in `src/sharing/share-actions.js`.
- `extensions.js`: the extension context and hook calls, and the
  `globalThis.WodrollExtensions` registry, which is the iOS wrapper's entry
  point.
- `canvas-hover.js`: hover on any movement card animates its stick figure.

These modules read `AppState` directly. The rule above about state applies to new code.

## Progression graph

`progression-graph/` draws the progressions modal's graph:

- `trees.js`: layout constants and the stack trees.
- `templates.js`: lit templates for the shell, stack pills, edge arrows and
  movement cards.
- `graph-view.js`: `ProgressionGraphView` (layout, pan, zoom, selection) and
  its shared instance `graphViewInstance`.

The graph is its own build chunk: `modals/scale-modal.js` loads it with a
dynamic `import()`, prefetches it when the page is idle, and `UI.openScaleModal`
waits for it if the modal is opened before it has loaded. Don't import
`progression-graph/` statically from the startup code, or it goes back into
the main bundle.

Each mount renders a fresh shell (`keyed` on a mount counter), and each tree
render is keyed too. That way `_updateHighlightStates()` can toggle classes and
`aria-current` on the current nodes without lit later skipping a write. The
scale modal clears the container with `renderOwned(nothing, …)`, never
`innerHTML`.

A single block's jump button (`data-portal-target`) is not inside its node:
the node keeps an invisible spacer of the same size, and the button is drawn
over it from a sibling overlay (also `data-graph-block`, so it dims with the
block). Graph text is at least 11px.

Movement nodes are `role="button"`, `tabindex="0"`, with an `aria-label`
(name, gear, relation). Enter or Space does what a tap does. Keyboard focus pans
the camera to an off-screen node, and the arrow keys keep focus on the newly
selected node. The focus ring uses `focus-visible:` classes, so mouse use and
the screenshots look the same.

## Icons: use `icon()`, never `<i data-lucide>` in lit templates

`lucide.createIcons()` replaces every `<i data-lucide>` in the page with an
`<svg>`. If one sits inside lit-rendered DOM, lit's markers no longer match on
the next render. Inside templates, write `${icon('repeat', 'w-3 h-3')}` from
`icon.js`. It renders the same `<svg>` that `createIcons()` would. Add new
icons to its `ICON_NODES` map. `createIcons()` can still run for the static
markup in `index.html`, because it finds no `<i data-lucide>` in lit subtrees.

## Living with code outside lit

- Never set `textContent` or `innerHTML` on an element whose content lit
  renders. That deletes lit's markers. To animate a change, re-render, then
  call `play` from `motion.js` on the element (see `refreshAllRows`).
- `createIcons()` puts a new `<svg>` in the place of every static icon each time. So animate an
  element around the icon: `data-roll-icon`, `data-theme-icon`. `pop` from `motion.js` is for
  an icon that has taken the place of another.
- A number that changes rolls: give an empty element the `rolling(text)`
  directive from `rolling-number.js`, or call `setRollingText` on an element
  lit doesn't draw into.
- Adding classes, inline styles or extra child elements to lit-owned nodes is
  fine. For a `class` attribute that has a
  binding, use `classMap` so lit leaves classes it didn't set alone.
- One container is owned by one `render()` call. Don't mix `render()` and
  `innerHTML` on the same container.
- To rebuild a subtree from scratch (for example, to replay an entry
  animation), wrap it in `keyed(key, …)` and change the key.

## Tests

The `test/*-dom.test.js` files and most others about the UI draw into
[happy-dom](https://github.com/capricorn86/happy-dom) under `node:test`;
`test/helpers/app-dom.js` loads `index.html` into it. Set `globalThis.document` before
importing `lit-html`. Cover escaping of shared or user text, and re-render at least twice
with `createIcons()` in between. What needs a real layout, such as sizes, gestures and focus,
is in `e2e/`.
