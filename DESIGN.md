# WODROLL design

Read this before changing any UI. It records which values to use and why.

Rules marked **[HIG]** come from Apple's Human Interface Guidelines. Everything else is a project decision.

## Context

WODROLL generates functional fitness workouts and times them. It is a web app that also ships inside an iOS wrapper.

People use it in a gym, often with the phone on the floor or a box, while out of breath and with sweaty hands. That leads to three priorities:

1. The workout and the timer can be read at a glance, from further away than normal.
2. Anything used during a workout is easy to hit.
3. Setup stays out of the way once the workout is on screen.

## Design system

**Apple's Human Interface Guidelines for principles and look, Tailwind's default scale for spacing.**

The same UI runs as an iOS app, so it looks and moves like one: cards on a grey page, segmented controls, sheets, the system font. Keep it subtle: few words, no visible color edges, nothing that jumps.

Don't use Material components, colors, elevation, or breakpoints.

## Source of truth

| What                                                     | Where                                                 |
| -------------------------------------------------------- | ----------------------------------------------------- |
| Colors, radii, glass, motion values, bar heights, insets | `css/tokens.css`, for light and dark                  |
| Color classes, such as `bg-card` and `text-sub`          | `tailwind.config.js`. Each reads a token              |
| Components, such as `.surface`, `.wod-row`, `.timer-bar` | `css/styles.css`                                      |
| Contrast of the colors                                   | `test/design-tokens.test.js` checks it. Add new pairs |

A color is always a token. If none fits, add one to `css/tokens.css` for both themes, to `tailwind.config.js` and to this file in the same change.

The variables at the top of `css/styles.css`, such as `--bg-subtle` and `--accent-volt`, are there for the iPhone app's own screens. Don't use them for new UI.

## Layout

The workout comes first at every size. It scrolls under buttons that float over it. On a wide screen Setup is a sidebar on the left that pushes the workout aside. It is closed at first, stays open until it is closed, and the browser remembers that.

| Part        | Phone, below `lg`                                           | Wide, from `lg` (1024px)                                                                   |
| ----------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Workout     | Up to 640px wide, 16px margins                              | Up to 640px wide, centered in the space beside Setup                                       |
| Logo        | At the top left, in line with the top buttons               | Above the workout's title, in line with its left edge                                      |
| Top         | A glass capsule with Benchmarks and Progressions, and theme | Setup at the left. The same buttons with their names, Sponsor and theme at the right       |
| Setup       | A sheet, opened from the bottom bar                         | A 340px sidebar, opened from the top left, closed with its button or Escape                |
| Roll, start | In the bottom bar, 56px high                                | Roll floats at the bottom, centered under the workout. Start is beside the workout's title |
| Timer       | A glass bar in the place of the bottom bar                  | A card below the workout's title, stays below the top buttons                              |

The logo scrolls away with the page, and only the buttons that float stay. On a wide screen the end of the page puts the version and the footer's links on one line with Roll, left and right of it. Where they don't fit beside it, as with large text or while About is open, the footer ends above Roll. While the timer is open Roll is hidden at every size, because it would be in the way of a workout. On a phone the workout runs under the glass buttons and under the status bar. Sheets come straight out of the bottom edge: they touch the left, right and bottom edges of the screen, and only their top corners are round. Their content goes on under Safari's toolbar, and Roll floats over the list in Setup as it does over the workout.

Classes for these are in `css/styles.css` ("The page frame"): `.page-header`, `.page-content`, `.page-main`, `.page-margin`, `.bottom-bar` and `.setup-column`. The bars, the workout and the footer share `--page-margin`, so their edges line up.

Keep content inside the safe areas with `--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left` from `css/tokens.css` **[HIG]**. What must stay above the bottom bar, or the timer's bar in its place, uses `--bottom-inset`. On a wide screen that is 0 while the timer is open. What Setup takes from the page there is `--setup-width`.

Bars are `position: fixed`. A sticky bar would jump when a dialog pins the page on a touch screen. Only the timer's card on a wide screen is sticky.

### Breakpoints

Lay out for the space available, not for a device or orientation **[HIG]**. Write the phone layout first.

| Condition               | What changes                                                        |
| ----------------------- | ------------------------------------------------------------------- |
| Base, tested from 320px | The phone layout                                                    |
| `sm`, 640px             | More padding in cards                                               |
| `lg`, 1024px            | The wide layout                                                     |
| Height up to 540px      | Phone in landscape. Dialogs fill the height and drop secondary text |

Avoid adding new `md` rules. Features stay the same at every size; only their arrangement changes **[HIG]**.

## Spacing

| Class step | Size | Use                                                              |
| ---------- | ---- | ---------------------------------------------------------------- |
| `1`        | 4px  | Lines of text that belong together                               |
| `1.5`      | 6px  | Between an icon and its label only                               |
| `2`        | 8px  | Between controls in one group                                    |
| `3`        | 12px | Inside a row, between thumbnail and text, and between rows       |
| `4`        | 16px | Between groups in a card. Card padding and page margin on phones |
| `6`        | 24px | Between sections. Card padding and page margin from `sm`         |
| `8`        | 32px | Between unrelated areas of a page                                |

The gap around a group is always larger than the gaps inside it. Separate things with space first, then a background tint, and a border only if both fail. Never put a bordered box inside another bordered box.

## Type

The system font for everything, which is San Francisco on Apple devices. Inter is the fallback elsewhere, and the font of the screenshots. Numbers that change in place have digits of equal width (`tabular-nums`), at all times.

| Role                         | Class                      | Size                                |
| ---------------------------- | -------------------------- | ----------------------------------- |
| Clock, full screen           | `.timer-full .timer-clock` | up to 112px, 210px on a wide screen |
| Clock, card on a wide screen | `.timer-card .timer-clock` | 64px                                |
| Clock, phone's timer bar     | `.timer-bar .timer-clock`  | 34px                                |
| Workout title                | `.wod-title`               | 32px                                |
| Title of a sheet or dialog   | `.surface-title`           | 20px                                |
| Movement and its reps, Roll  | `.wod-row-name`            | 17px                                |
| Load, reps per side          | `.wod-row-meta`            | 16px                                |
| Minute of an EMOM            | `.wod-minute`              | 13px bold                           |
| Setup rows, text fields      | `text-base`                | 16px                                |
| Segments, filters, questions | `text-sm font-semibold`    | 14px                                |
| Footer, small tags           | `text-xs`                  | 12px                                |

- 12px is the smallest text. Apple's minimum on iOS is 11pt and its default is 17pt **[HIG]**.
- Never put something people need mid-workout below 16px. The words of a movement's questions are 14px, because they are for before the workout.
- Text fields stay at 16px because iOS Safari zooms the page when a smaller field gets focus.
- Use weights 400, 600, and 700. 800 is for the workout title and the reps, 900 for the wordmark.
- Write labels in sentence case, without `uppercase` or `tracking-wider`. Names of workouts and movements are in title case.
- Let text wrap instead of truncating it. The layout must still work with text enlarged to 200% **[HIG]**. The clock, the titles and the wordmark stop growing before they leave the screen, and no word of a title is broken.
- The lines of a title, of the line under it and of a movement's name are about equally long. Short words in brackets and words with a hyphen stay in one piece. A paragraph doesn't end in a line of one word.

## Color

| Role                                   | Token       | Class                        |
| -------------------------------------- | ----------- | ---------------------------- |
| Page                                   | `--page`    | `bg-page`                    |
| Sheet or dialog                        | `--sheet`   | `bg-sheet`                   |
| Card, on the page or a sheet           | `--card`    | `bg-card`, `.surface-group`  |
| Round button, chip, segmented control  | `--fill`    | `bg-fill`                    |
| Thumb of a segmented control           | `--seg`     | `bg-seg`                     |
| Main text                              | `--ink`     | `text-ink`                   |
| Secondary text                         | `--sub`     | `text-sub`                   |
| Icons and lines, never text            | `--faint`   | `text-faint`                 |
| Line between rows                      | `--sep`     | `border-sep`                 |
| Blue text: reps, links, "Use"          | `--tint`    | `text-tint`                  |
| Blue areas: progress, focus ring       | `--blue`    | `bg-blue`                    |
| Primary button: black, or blue in dark | `--primary` | `bg-primary text-on-primary` |

Status colors have a text color and a background that goes with it:

| Color  | Meaning                                                                 | Classes                    |
| ------ | ----------------------------------------------------------------------- | -------------------------- |
| Orange | Timer rest and countdown. Swaps for optional gear                       | `text-orange bg-orange-bg` |
| Rose   | Missing gear, errors, destructive actions, and the timer's last seconds | `text-rose bg-rose-bg`     |
| Green  | Timer finished. An easier version of a movement                         | `text-green bg-green-bg`   |

`--optional` is the thumb of "Opt", and `--off` with `--off-ink` the one of "Off". `--amber` colors a round that is taken away.

- In the dark, a sheet over another sheet is a shade lighter: `--over-sheet`, `--over-card`, `--over-fill` and `--over-sub` take the place of the usual ones there, by themselves.
- Text needs a contrast of at least 4.5:1, or 3:1 when it is bold or at least 18pt **[HIG]**. We use 4.5:1 for all text below 24px.
- Never rely on color alone. Pair it with a word or an icon **[HIG]**. The timer says "Rest" as well as turning orange.
- The options for a movement are neutral. Their status color marks the question that opened them.
- No gradients, glows, or background patterns. The wave of a counted round is the exception.

### Glass

`.glass` is frosted, and only for what floats over the workout: the top buttons, the bottom bar, menus and the phone's timer bar. Never for cards or sheets. Text and icons on it are always `--ink`: `--sub` and `--tint` are hard to read there. It is solid when the browser can't blur or the user asked for less transparency.

## Shape

| Shape                                            | Radius                   |
| ------------------------------------------------ | ------------------------ |
| Buttons, bars, chips, segmented controls, fields | round, `rounded-full`    |
| Cards                                            | `--radius-card`, 24px    |
| Dialogs                                          | `--radius-dialog`, 32px  |
| The panels beside Setup                          | none                     |
| Top corners of a phone's sheet                   | `--radius-sheet`, 44px   |
| Menus                                            | 22px, their options 16px |
| Figures and options in a row                     | 14 to 18px               |

Only things that float have a shadow: the top and bottom buttons, the timer's bar and card, dialogs, menus, and the toast. So does what covers the whole page, while it moves (`--cover-shadow`). Over the workout it is `--float-shadow`. It is small, because the edges of the screen would cut off a larger one.

## Components

### Touch targets

- Every control has a hit area of at least 44 by 44px **[HIG]**. `e2e/a11y.spec.js` checks it.
- A compact control may look smaller, down to 28px, if `.touch-target` extends its hit area to 44px. Hit areas must not overlap.
- Leave about 12px between controls that have a background, and more around those that don't **[HIG]**. The options in one segmented control may touch.

### Controls

| Control                              | Height                                            |
| ------------------------------------ | ------------------------------------------------- |
| Bottom bar, Roll                     | 56px                                              |
| Phone's timer bar                    | 72px, more with the current movement              |
| Controls in the timer's bar and card | 50px and 52px, icon buttons 44px                  |
| Setup rows                           | 52px                                              |
| Text fields, icon buttons            | 44px                                              |
| Segments, filters                    | 36px, 42px with the track, and a hit area of 44px |

- Buttons that sit together have the same height. Show priority with style, not size **[HIG]**.
- One filled primary button per view: Roll in the bottom bar and in the phone's Setup sheet, start or pause in the timer. Give Roll the class `.roll-button`.
- Each custom button has hover, pressed, and keyboard focus states. With `.press` a control gets slightly smaller under the finger. Use the global focus ring in `css/styles.css`. `.float-button`, `.roll-button` and `.hover-layer` share one hover state, a faint layer over the background.
- Draw segmented controls with `segmented()` from `src/ui/segmented.js`. The thumb slides to the choice and can be dragged. To the keyboard it is a radio group: Tab stops at it once, and the arrow keys move the choice. Where the words have no room beside each other, the options are below each other: no word is broken or cut off.
- "Opt" has an orange thumb. "Off" has a dark one, and the gear's name is grey. Screen readers hear "Optional".
- One choice out of a longer list is a row with a menu (`openMenu`). On or off is a `role="switch"`.
- Take the classes of filters from `src/ui/control-classes.js`.
- A button that floats is a `.float-button`, and `.float-icon` when it has only an icon.
- An icon-only button needs an `aria-label`. Use Lucide icons through `icon()`, at 16 to 22px. For gear that Lucide lacks, `src/ui/icon.js` has icons drawn with the same line.

### Timer

- One tap on Start opens the timer and begins the countdown.
- The bar has the clock, the one control its format needs and pause. AMRAP: count a round. For time: Finish. EMOM and Tabata: the current movement on a line of its own, and the next one where there is room. Sound is in the full-screen timer. A tap on the clock opens it, or pulling the bar up. The arrow, Escape or dragging it down closes it.
- The full-screen timer is read from two meters away: the clock, then the round count or the current movement. The largest area is the one to tap, for a round or Finish. It is filled only while a tap counts, and outlined in the countdown and while paused. When finished it shows the result, in green, or in rose at the time cap, and small + and − correct the count.
- While the clock runs the one large button is Pause. Pausing splits it into Stop, Restart and Resume. The bar and the wide card have ✕ for Stop, always in the same place.
- Closing the full-screen timer makes it the bar again and changes nothing. Only Stop ends a workout. It pauses, asks "Stop the workout?" and clears the timer. Restart asks "Start over?", and then the timer waits for Start. Nothing is asked when nothing is lost: before the clock runs, and when it is over.
- Pausing the countdown takes it back.
- With large text the clock gets smaller, and the clock and the movements scroll, wherever the swipe begins. Then only the header drags the sheet down. The area to tap and the buttons always stay in view.
- Taps that go on when the time is over count nothing and don't start again, until the finger has paused for a second.
- The phase is a word in a `.timer-phase` chip with its own background, so its color can be read on glass: `--tint` for work, orange for rest and the countdown, rose for the last seconds, green when finished. The clock stays `--ink`, and its digits change without motion.
- A round more rolls the number, colors it blue for a second and sends a faint blue wave from the finger over the timer. A round less is amber, without a wave. With reduced motion only the color changes.
- Nothing moves when a number changes: four digits in the clock, room for "rounds" also when it says "round", and "Next" on a line of its own.

### Setup

- Gear and Length are segmented controls. Format and Workouts are rows with a menu, Hard movements is a switch, Equipment slides to its list on a phone, and Movements opens its own sheet. On a wide screen each opens a panel beside Setup, one at a time.
- In the Equipment panel each piece of gear has an icon, and the switches say "Optional" in full. The phone's list has no room for either.
- Below them is how many workouts match. If none do, a warning says so. On a phone it is also at the end of the equipment list and of Movements, where the settings are changed that cause it.
- After a change the workout is dimmed and Roll says "Update".

### Movement row

- All rows are in one card, with a 1px `--sep` line between them, inset by 14px. A row has no background of its own, except for a moment a faint tint when it was just changed. The timer says which movement is the current one, not the list.
- The whole top of the row opens the movement's details, with a chevron at the end.
- The figure is 56px, on `--page`. Beside it are the reps in `--tint` and the name, both 17px and bold, then the load and reps per side at 16px. "Rx+", gear that the name doesn't say and "Not in your gear" are on that line too.
- The minute of an EMOM is a small `--tint` label under the figure and as wide, never over it.
- Ways to change the movement are questions: "Too hard?" (green) and "No gear?" (orange, or rose when the gear is off). The accessible name of the second also says which gear. A question looks 32px high and takes taps on 44px. A row that needs nothing has none.
- Undo is an icon after the questions, on every row that was changed. It takes back that row's last swap and leaves the other rows' swaps. It is neutral (`--ink` on `--fill`), with the accessible name "Undo swap".
- These buttons are at the right, without gaps for the ones a row doesn't have: beside the minute, below the words, and from 36rem of card width beside the words, before the chevron. Below 22rem the questions lose their icons, so that all fit on one line.
- Rows start closed. A question opens its options in the row, and only one is open on the page. The row scrolls into view above the bottom bar. The same question or Escape closes it, and so does picking an option.
- An option is a button with a still figure, the reps and name, the gear it needs or "No gear", and "Use". Options are neutral: the color belongs to the question.
- With large text the words go below the figure, where they have the whole width.
- Names are in title case, although the generator writes some in capitals.
- The line under the title gives the format and its rules, and for a benchmark its kind: "Benchmark", "Girls benchmark" or "Hero benchmark".

### Intensity chart

- Movements switches between cards and this chart. The filters above work on both.
- At the top, one line turns the intensity of a rep (log scale) into reps. Small grey dots show where each movement is.
- There is one line, because a movement has one number of reps for all formats. A movement set by hand sits off the line, and its name shows both counts.
- Under the line, on the same scale, each movement type has a lane with a dot per movement. Dashed guides lead from the picked dot to its place on the line and to its reps.
- Filled dots are in the user's workouts, hollow dots are not. Only the picked dot has a ring.
- Dots are too small to hit, so a tap picks the nearest one within 24px. Its name shows above the chart, in place of a tooltip. Arrow keys move between dots.

### Dialogs

| Content            | Phone        | Wide                                             |
| ------------------ | ------------ | ------------------------------------------------ |
| Confirmation       | Small dialog | Dialog, 320px                                    |
| Share              | Sheet        | Dialog, 384px                                    |
| Movement details   | Sheet        | Dialog, 520px                                    |
| Benchmarks         | Sheet        | Dialog, 520px                                    |
| Setup              | Sheet        | Sidebar on the left, 340px                       |
| Movements          | Sheet        | Panel beside Setup, 752px, 72px of the page stay |
| Full-screen timer  | Full screen  | Full screen, two columns                         |
| Progressions graph | Full screen  | Dialog, up to 1280px                             |

- A sheet or dialog closes with its close button, a tap outside and Escape, a sheet also when its header is dragged down. Every drag has a button that does the same.
- On a phone a sheet that opens from another sheet stacks on it, as in iOS. The lower one stays open, 10px of it are seen above the new one, and it is 16px narrower on each side and darker. Dragging the upper one down brings it forward. In the dark the upper sheet is a shade lighter (`--over-sheet`, `--over-card`, `--over-fill`).
- What covers the whole page doesn't dim it.
- What fills a phone's screen has the color of the page (`--page`), which Safari's toolbar fades into. The graph is on a `--card` area there.
- On a wide screen Movements slides out from under Setup and is not modal: Setup and Roll stay in use, its row is marked, and the page behind is dimmed.
- Only movement details and the timer reset confirmation open over another dialog on a wide screen. For anything else, close the first **[HIG]**.
- Build all of them on `src/ui/modals/modal-base.js`.

### Motion

Every action that changes what is on screen moves, briefly and in one style. The movement shows where something came from or went. It is felt more than noticed.

| Token         | Time  | Use                                                                   |
| ------------- | ----- | --------------------------------------------------------------------- |
| `--ms-quick`  | 200ms | A press, a color, an icon that changes                                |
| `--ms-dialog` | 300ms | Dialogs and menus                                                     |
| `--ms-move`   | 340ms | Thumbs, rows making room, rolling numbers, sliding pages, the sidebar |
| `--ms-sheet`  | 400ms | Sheets, the panel, the full-screen timer                              |

- All of it uses the curve `--ease`. In scripts use `play` with `MS` from `src/ui/motion.js`.
- Content moves by 8px at most and scales by a few percent. Only sheets, sliding pages, the sidebar and what it pushes aside, the growing timer bar and rows making room travel further. No bounce.
- A number that changes rolls: up when it rises, down when it falls. Only the digits that change move, and the text beside them stays still. The clock's digits change without motion.
- An animation never blocks the next tap. A new action takes over from one that is still running.
- With reduced motion things change at once. Colors may still fade.

## Hierarchy

| View             | Most important element                                  |
| ---------------- | ------------------------------------------------------- |
| Workout          | The title, then the list of movements                   |
| Timer            | The clock, then the round count or the current movement |
| Movement details | The animation                                           |
| Setup            | The options themselves                                  |
| Benchmarks       | The list                                                |
| Progressions     | The graph                                               |

## Exceptions

- **Stick figures:** canvas drawing in `src/animator/` has its own colors and geometry. The L and R buttons on a figure are smaller than 44px.
- **Shared image:** the PNG card in `src/sharing/` is a fixed 1080 by 1080 image with its own colors and sizes, dark or light as chosen in the Share sheet, which shows it first. It has the wording and row order of the workout card, but shows only the selected movements, never swaps or easier versions. Because it is seen outside the app, it also has a solid blue band with the app icon, name and link.
- **Progressions graph:** labels may be 11px, because the graph can be zoomed.
- **Wordmark:** "WODROLL" stays in capitals.

## Checking a change

1. Run `npm run dev` and look at the screen at 390 by 844 and 1280 by 800, in light and dark. Also check 320px wide, 812 by 375, and text at 200%.
2. Check long workout names, missing gear, and a running timer if the change could affect them.
3. Run `npm test`, `npm run lint`, and `npm run test:e2e`. The end-to-end tests check accessibility, the size of touch targets and the whole way with the keyboard.
4. If bars, sheets or dragging are affected, try it in Safari on an iPhone. Its toolbar and status bar behave in ways no other browser shows.
5. If the change is meant to alter screenshots, update the baselines with `npm run test:e2e:update-screenshots` and review each one.

## Sources

Read on 27 December 2026.

Apple Human Interface Guidelines:

- [Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- [Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [Color](https://developer.apple.com/design/human-interface-guidelines/color)
- [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)

Material 3, compared but not used:

- [Canonical layouts](https://m3.material.io/foundations/layout/canonical-examples/overview)
- [Breakpoints](https://m3.material.io/foundations/layout/breakpoints/overview)
- [Spacing](https://m3.material.io/foundations/layout/grids-spacing/spacing)
