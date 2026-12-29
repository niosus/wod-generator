# WODROLL design

Read this before changing any UI. It records which values to use and why.

Rules marked **[HIG]** come from Apple's Human Interface Guidelines. Everything else is a project decision.

The rules describe the target. Older screens don't meet all of them yet (see [Known gaps](#known-gaps)). Apply them to the UI you are changing, and leave the rest for its own change.

## Context

WODROLL generates functional fitness workouts and times them. It is a web app that also ships inside an iOS wrapper.

People use it in a gym, often with the phone on the floor or a box, while out of breath and with sweaty hands. That leads to three priorities:

1. The workout and the timer can be read at a glance, from further away than normal.
2. Anything used during a workout is easy to hit.
3. Setup stays out of the way once the workout is on screen.

## Design system

**Apple's Human Interface Guidelines for principles, Tailwind's default scale for values.**

Apple's guidelines fit because the same UI runs as an iOS app. They set text, contrast, and touch sizes, but give no web breakpoints or spacing scale, so those come from Tailwind, which the project already uses.

Don't use Material components, colors, elevation, or breakpoints. Use the frosted `.glass` only for what floats over the workout: the top buttons, the bottom bar, menus and the phone's timer bar. Text and icons on it are always `--ink`.

## Source of truth

Values live in `tailwind.config.js`, Tailwind's defaults, and the CSS variables in `css/styles.css`. Use the classes named here. Don't use arbitrary values such as `text-[11px]` or `h-[30px]` when a class below fits.

If no class fits, propose a new token in `tailwind.config.js` and add it here in the same change.

## Layout

The workout comes first at every size. On a phone it scrolls between two bars that float over it. On a wide screen Setup has its own column on the left.

| Part        | Phone, below `lg`                                           | Wide, from `lg` (1024px)                                        |
| ----------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| Workout     | Up to 640px wide, 16px margins                              | Up to 640px wide, centered in the space beside the column       |
| Top         | A glass capsule with Benchmarks and Progressions, and theme | The same buttons with their names, Sponsor and theme            |
| Setup       | A sheet, opened from the bottom bar                         | A 340px column with the wordmark at the top and Roll at the end |
| Roll, start | In the bottom bar, 56px high                                | Roll is in the column, start is beside the workout's title      |
| Timer       | A glass bar in the place of the bottom bar                  | A card below the workout's title, stays below the top buttons   |

On a phone the logo scrolls away with the page. Only the glass buttons stay, and the workout runs under them and under the status bar. Sheets come straight out of the bottom edge: they touch the left, right and bottom edges of the screen, and only their top corners are round. Their content goes on under Safari's toolbar, and Roll floats over the list in Setup as it does over the workout.

Classes for these are in `css/styles.css` ("The page frame"): `.page-header`, `.page-content`, `.page-main`, `.page-margin`, `.bottom-bar` and `.setup-column`. The bars, the workout and the footer share `--page-margin`, so their edges line up.

Keep content inside the safe areas with `--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left` from `css/tokens.css` **[HIG]**. What must stay above the bottom bar, or the timer's bar in its place, uses `--bottom-inset`, which is 0 on a wide screen.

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

Inter for everything. Use `tabular-nums` for the clock and for any number that changes in place, so digits don't shift.

Fira Code is only for literal machine text, such as a share link. It isn't for reps, loads, times, or labels.

| Role                              | Classes                                     | Size                                |
| --------------------------------- | ------------------------------------------- | ----------------------------------- |
| Clock, full screen                | `.timer-full .timer-clock`                  | up to 112px, 210px on a wide screen |
| Clock, card on a wide screen      | `.timer-card .timer-clock`                  | 64px                                |
| Clock, phone's timer bar          | `.timer-bar .timer-clock`                   | 34px                                |
| Workout title                     | `.wod-title`                                | 32px                                |
| Dialog title                      | `text-lg font-bold`                         | 18px                                |
| Movement and its reps             | `.wod-row-name`                             | 17px                                |
| Load, minute, reps per side       | `.wod-row-meta`                             | 16px                                |
| Text fields                       | `text-base`                                 | 16px                                |
| Body text, buttons, setup options | `text-sm`, with `font-semibold` on controls | 14px                                |
| Secondary details                 | `text-xs`                                   | 12px                                |

- 12px is the smallest text. Apple's minimum on iOS is 11pt and its default is 17pt **[HIG]**.
- Never put something people need mid-workout below 16px.
- Text fields stay at 16px because iOS Safari zooms the page when a smaller field gets focus.
- Use weights 400, 600, and 700. Keep 900 for the wordmark and the workout title.
- Write labels in sentence case, without `uppercase` or `tracking-wider`.
- Let text wrap instead of truncating it. The layout must still work with text enlarged to 200% **[HIG]**.

## Color

Neutrals are Tailwind's `zinc`. Every color needs both themes.

| Role                          | Light                    | Dark                    |
| ----------------------------- | ------------------------ | ----------------------- |
| Page                          | `--bg-app`               | `--bg-app`              |
| Card, dialog                  | `bg-white`               | `bg-zinc-900`           |
| Tinted area, secondary button | `bg-zinc-100`            | `bg-zinc-800`           |
| Selected segment              | `bg-white`               | `bg-zinc-600`           |
| Border, when needed           | `border-zinc-200`        | `border-zinc-800`       |
| Main text                     | `text-zinc-950`          | `text-zinc-50`          |
| Secondary text                | `text-zinc-600`          | `text-zinc-400`         |
| Primary button                | `bg-zinc-950 text-white` | `bg-volt text-zinc-950` |
| Link, active movement         | `text-volt-700`          | `text-volt`             |

Status colors mark the timer and the movement choices:

| Color   | Meaning                                                                 | Text classes                             |
| ------- | ----------------------------------------------------------------------- | ---------------------------------------- |
| Orange  | Timer rest and countdown. Optional gear and its swaps                   | `text-orange-800 dark:text-orange-300`   |
| Rose    | Missing gear, errors, destructive actions, and the timer's last seconds | `text-rose-700 dark:text-rose-300`       |
| Emerald | Timer finished. An easier version of a movement                         | `text-emerald-700 dark:text-emerald-300` |

- Text needs a contrast of at least 4.5:1, or 3:1 when it is bold or at least 18pt **[HIG]**. We use 4.5:1 for all text below 24px.
- Don't use these for text: `volt-600` on white (4.10:1), `zinc-500` on `zinc-100` (4.40:1), or `zinc-500` on `zinc-900` (3.67:1).
- Never rely on color alone. Pair it with a word or an icon **[HIG]**. The timer says "Rest" as well as turning orange.
- The options for a movement are neutral. Their status color marks the question that opened them.
- No gradients, glows, or background patterns. The wave of a counted round is the exception.

## Shape

| Class          | Size | Use                                                    |
| -------------- | ---- | ------------------------------------------------------ |
| `rounded-lg`   | 8px  | Buttons, fields, segmented controls                    |
| `rounded-xl`   | 12px | Tiles, thumbnails, tinted areas                        |
| `rounded-2xl`  | 16px | Cards and dialogs                                      |
| `rounded-full` |      | Floating buttons, Roll, start, switches, bars and dots |

Only things that float have a shadow: the top and bottom buttons, dialogs, menus, and the toast.

## Components

### Touch targets

- Every control has a hit area of at least 44 by 44px on touch screens **[HIG]**.
- A compact control may look smaller, down to 28px, if padding or a pseudo-element extends its hit area to 44px. Hit areas must not overlap.
- Leave about 12px between controls that have a background, and more around those that don't **[HIG]**. The options in one segmented control may touch.

### Controls

| Control                                        | Height                                            |
| ---------------------------------------------- | ------------------------------------------------- |
| Bottom bar, Roll                               | 56px                                              |
| Phone's timer bar                              | 72px, more with the current movement              |
| Controls in the timer's bar and card           | 50px and 52px, icon buttons 44px                  |
| Text fields                                    | `h-11` (44px)                                     |
| Secondary and icon buttons, segmented controls | `h-11`, or `h-9` (36px) with an extended hit area |

- Buttons that sit together have the same height. Show priority with style, not size **[HIG]**.
- One filled primary button per view: Roll in the bottom bar and in Setup, start or pause in the timer. Give Roll the class `.roll-button`.
- Each custom button has hover, pressed, and keyboard focus states. Use the global focus ring in `css/styles.css`. `.float-button`, `.roll-button` and `.hover-layer` share one hover state, a faint layer over the background.
- Draw segmented controls with `segmented()` from `src/ui/segmented.js`. Where their words have no room beside each other, the options are below each other: no word is broken or cut off. Take the classes of filters from `src/ui/control-classes.js`. A selected "Optional" gear button has an orange background. Its text matches the other options. Use `touch-target` to extend a hit area.
- A button that floats is a `.float-button`, and `.float-icon` when it has only an icon.
- An icon-only button needs an `aria-label`. Use Lucide icons through `icon()`, at `w-4 h-4`.

### Timer

- One tap on Start opens the timer and begins the countdown. Hidden with time left, the start button shows that time and continues.
- The bar has the clock, the one control its format needs and pause. AMRAP: count a round. For time: Finish. EMOM and Tabata: the current movement on a line of its own, and the next one where there is room. The rest (sound, reset, End) is in the full-screen timer. A tap on the clock opens it, or pulling the bar up. The arrow, Escape or dragging it down closes it.
- The full-screen timer is read from two meters away: the clock, then the round count or the current movement. The largest area is the one to tap, for a round or Finish. It is filled only while a tap counts, and outlined in the countdown and while paused. Then small + and − correct the count, and Finish is a button. When finished it shows the result, in green, or in rose at the time cap.
- With large text the clock gets smaller, and the clock and the movements scroll, wherever the swipe begins. Then only the header drags the sheet down. The area to tap and the buttons always stay in view.
- Taps that go on when the time is over count nothing and don't start again, until the finger has paused for a second.
- The phase is a word in a `.timer-phase` chip with its own background, so its color can be read on glass: `--tint` for work, orange for rest and the countdown, rose for the last seconds, green when finished. The clock stays `--ink`, and its digits change without motion.
- A round more rolls the number, colors it blue for a second and sends a faint blue wave from the finger over the timer. A round less is amber, without a wave. With reduced motion only the color changes.
- Nothing moves when a number changes: four digits in the clock, room for "rounds" also when it says "round", and "Next" on a line of its own.

### Movement row

- All rows are in one card, with a 1px `--sep` line between them, inset by 14px. A row has no background of its own, except a faint tint for the current movement and, for a moment, for one that was just changed.
- The whole top of the row opens the movement's details, with a chevron at the end.
- The figure is 56px, on `--page`. Beside it are the reps in `--tint` and the name, both 17px and bold, then the minute, load and reps per side at 16px. "Rx+" and "Not in your gear" are on that line too.
- Ways to change the movement are questions below it: "Too hard?" (emerald) and "No kettlebell?" (orange, or rose when the gear is off), which names the gear. A question looks 32px high and takes taps on 44px. A row that needs nothing has none. Gymnastic rings are just "rings" in the question, to keep it short.
- "Undo" follows the questions, on the row changed last only. It is neutral (`--ink` on `--fill`), with the accessible name "Undo swap".
- Rows start closed. A question opens its options in the row, and only one is open on the page. The row scrolls into view above the bottom bar. The same question or Escape closes it, and so does picking an option.
- An option is a button with a still figure, the reps and name, the gear it needs or "No gear", and "Use". Options are neutral: the color belongs to the question.
- With large text the words go below the figure, where they have the whole width.
- Names are in title case, although the generator writes some in capitals.
- The line under the title gives the format, its rules and what the workout is: "Generated workout", "Benchmark", "Girls benchmark" or "Hero benchmark".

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
| Confirmation       | Small dialog | Dialog, `max-w-sm`                               |
| Share              | Sheet        | Dialog, `max-w-sm`                               |
| Movement details   | Sheet        | Dialog, `max-w-xl`                               |
| Full-screen timer  | Full screen  | Full screen, two columns                         |
| Benchmarks         | Sheet        | Dialog, `max-w-4xl`                              |
| Setup              | Sheet        | The column on the left                           |
| Movements          | Sheet        | Panel beside Setup, 47rem, 72px of the page stay |
| Progressions graph | Full screen  | Dialog, `max-w-6xl xl:max-w-7xl`                 |

- On a phone a sheet that opens from another sheet stacks on it, as in iOS. The lower one stays open, 10px of it are seen above the new one, and it is 16px narrower on each side and darker. Dragging the upper one down brings it forward. In the dark the upper sheet is a shade lighter (`--over-sheet`, `--over-card`, `--over-fill`).
- What fills a phone's screen has the color of the page (`--page`), which Safari's toolbar fades into. The graph is on a `--card` area there.
- On a wide screen Movements slides out from under Setup and is not modal: Setup stays in use, its row is marked, and the page behind is dimmed.
- Only movement details and the timer reset confirmation open over another dialog on a wide screen. For anything else, close the first **[HIG]**.
- Build all of them on `src/ui/modals/modal-base.js`.

### Motion

Use motion to show what changed, not as decoration. Keep it under 350ms, or 400ms for sheets and the panel, and respect `prefers-reduced-motion` through the rules in `css/styles.css`.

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

- **Stick figures:** canvas drawing in `src/animator/` has its own colors and geometry.
- **Shared image:** the PNG card in `src/sharing/` is a fixed 1080 by 1080 image with its own sizes. It follows the neutrals, wording and row order of the workout card, but shows only the selected movements, never swaps or easier versions. Because it is seen outside the app, it also has a solid `volt` band with the app icon, name and link, and its reps, loads and clock are `volt-700`, or `volt` in dark.
- **Progressions graph:** labels may be 11px, because the graph can be zoomed.
- **Wordmark:** "WODROLL" stays in capitals.

## Checking a change

1. Run `npm run dev` and look at the screen at 375 by 812 and 1440 by 900, in light and dark. If the timer or a dialog is affected, also check 1024px wide and 812 by 375.
2. Check long workout names, missing gear, and a running timer if the change could affect them.
3. Run `npm test`, `npm run lint`, and `npm run test:e2e`. The end-to-end tests include accessibility checks.
4. If the change is meant to alter screenshots, update the baselines with `npm run test:e2e:update-screenshots` and review each one.

## Known gaps

- Colors are written as `zinc` classes in most places, while `css/styles.css` defines a second, partly unused set of variables.

Remove an item here once it is fixed.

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
