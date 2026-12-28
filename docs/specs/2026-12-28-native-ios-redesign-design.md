# Native iOS redesign

Status: approved on 2026-12-28. Written against v4.10.4.

Mockup: [2026-12-28-native-ios-redesign-mockup/index.html](2026-12-28-native-ios-redesign-mockup/index.html). Open it in a browser and click through it. It settles how things look and move. This document settles behavior, and wins where the two disagree. The mockup is throwaway code, so don't copy from it.

Items marked **(call)** were decided while writing this down and were not discussed with the owner first.

## Why

WODROLL should feel like a native iOS app, above all on a phone. It ships inside an iOS app, and people use it in the gym with the phone on the floor.

**Goals**

- On a phone, the workout fills the screen. Setup, Roll and the timer are within reach of a thumb.
- On a wide screen, setup and the workout sit side by side.
- The app takes its look from the prototype the owner liked: grouped cards, segmented controls, sheets, system font, frosted bars.
- Every feature of today's app is still there.

**Not in this change:** how workouts are generated, stick figures, how the timer counts, links, saved settings, the shared image, the inside of the progression graph, the iOS wrapper, and real Liquid Glass.

**It fails if** a feature gets lost, bars cover what people need mid-workout, old links or saved settings stop working, or visitors see a half-finished design.

## Approaches considered

|                                                  | Trade-off                                                                                                 |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| **A. Side branch, one release (chosen)**         | Visitors never see a mix of old and new. Changes made on `main` meanwhile must be merged into the branch. |
| B. Straight to `main` in pieces                  | Simplest to run. Every merge deploys, so the live site would mix two designs for a while.                 |
| C. Ready-made iOS components (Framework7, Ionic) | Look like iOS out of the box, but replace working code, add weight and need restyling.                    |

## Layouts

| Width              | Layout                                                                          |
| ------------------ | ------------------------------------------------------------------------------- |
| Below 1024px       | One column, at most 640px wide **(call)**. Floating top buttons and bottom bar. |
| From 1024px (`lg`) | Setup column of 340px on the left, workout on the right, at most 640px wide.    |

The page itself keeps scrolling, so today's scroll lock and scroll restoring still apply **(call)**. On a wide screen the setup column stays in place at full window height.

### Phone

- **Top:** the wordmark, one glass capsule with the Benchmarks and Progressions icons, and a light/dark button (website only). The logo scrolls away with the page. Only the glass buttons stay, and the workout runs under them and under the status bar.
- **Workout:** see below.
- **Bottom bar:** Setup (icon), Roll (the filled button), and a start pill with a play icon and the length, such as "16:00".
- While the timer is open, the timer bar replaces the bottom bar.

### Wide

- **Left column:** wordmark at the top, settings in the middle, Roll at the bottom. Only the settings scroll. Nothing overlaps them.
- **Right:** Benchmarks and Progressions as named glass buttons, then Sponsor and light/dark as icons (website only). A Start button sits beside the workout's title.
- While the timer is open, its card sits between the title and the movements and stays in view while scrolling. Setup stays where it is.

### Website and iPhone app

The web code already knows when it runs inside the iPhone app. There is no "…" menu.

|            | Website                                                                              | iPhone app                                         |
| ---------- | ------------------------------------------------------------------------------------ | -------------------------------------------------- |
| Light/dark | A button in the top bar                                                              | An Appearance row in Setup: Automatic, Light, Dark |
| Sponsor    | An icon in the wide top bar, and a row below the coach's notes on a phone **(call)** | Not shown: it will be a paid app                   |

- The button switches between light and dark, as today. When the result is what the device uses anyway, the app follows the device again. This replaces today's separate Auto button **(call)**.
- Copy setup link and Reset settings are the last rows in Setup **(call)**.
- In the app, the light/dark button is hidden, not removed, because the app places its Logbook button next to it.

The footer with the version, the About text and the GitHub link stays at the end of the page.

## Workout

From top to bottom: shared-workout notice when there is one, title with a round Share button, a line with format and rules, one card with the movements, Intensity, coach's notes.

- The line under the title carries everything today's prescription and type lines say, such as "Tabata, 20s work / 10s rest" and "Girls benchmark".
- Workout names are in title case. The wordmark stays in capitals.
- Changing the intensity rolls the changed reps to their new value.

### Movement row

- Figure, reps, name, load, reps per side, and a chevron. Rows are separated by a thin line with space around it.
- The EMOM minute, the "Rx+" mark, and the gear when the name doesn't say it stay on the row, as today. They wrap onto their own line when space is short **(call)**.
- Tapping the row opens the movement's details.
- Below the name are up to two buttons: "Too hard?" (green) and "No kettlebell?" (orange when the gear is optional, rose when it is off, with "Not in your gear").
- Tapping one expands the row with the options for that question. Tapping it again, or the other one, closes it. One row is open at a time.
- An option shows its figure, reps, name and the gear it needs, or "No gear". Tapping it swaps the movement, closes the row and highlights it for a moment.
- The new movement gets its own buttons, worked out again as today. If it has an easier version, "Too hard?" is there again. If it needs gear that is optional or off, "No …?" is there again. So a movement can be scaled or swapped step by step until nothing easier is left.
- The row changed last also shows "Undo", after those buttons. It puts the workout back as it was before that swap, because one swap can change other rows' reps and the workout's name **(call)**:
  - After an undo, the swap before it can be undone, and so on.
  - The intensity picked since then stays.
  - A movement changed from its details can be undone too.
  - A roll or a reload clears it.
- Rows start closed, so today's close buttons, "Easier" and "Swap" links and "Hide options" go away.
- While an EMOM or Tabata runs, today's "Now" and "Next" tags and dimming stay.

## Setup

The same settings appear in the left column and in the phone's Setup sheet.

| Control                   | Settings                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------- |
| Segmented                 | Gear: Bodyweight, Minimal, Full gym                                                                     |
| Segmented                 | Length: 10 min, 15 min, 25+ min                                                                         |
| Row with a menu           | Format: Any, AMRAP, EMOM, For time, Tabata                                                              |
| Row with a menu           | Workouts: Mixed, Generated, Benchmarks                                                                  |
| Switch                    | Hard movements (today's Rx+)                                                                            |
| Row that slides to a list | Equipment (Have, Opt or Off for each), with a summary such as "7 optional"                              |
| Row that opens a dialog   | Movements: everything in today's Movements tab, including filters, reps by hand and the intensity chart |

- In every segmented control the selected part is a thumb that slides to the new choice. It follows a tap or a dragging finger.
- "Opt" is read out as "Optional" by screen readers. The summary keeps the full word.
- Off has a dark thumb and greys the gear's name, so it reads as disabled. Red stays for gear a workout needs and you don't have **(call)**.
- When the gear matches no preset, no Gear segment is selected. The Equipment row still shows the summary **(call)**.
- The number of matching workouts, or the warning that none match, appears under the settings.
- The Movements row shows how many movements were changed by hand, if any. With the other settings in view, this replaces the number on today's Tune button **(call)**.
- After a setting changes, the workout is dimmed and Roll says "Update", as today. The timer can't start until then.
- Today's prompt before a change resets a running timer stays. It also appears when the timer is hidden but has time left, so Roll never throws away a workout that can still be continued **(call)**.
- On a phone, Movements opens as a second sheet over Setup, as in iOS. Setup stays open behind it, see "Sheets over sheets".
- On a wide screen, Movements slides out from under the Setup column and covers most of the workout, like the next column of an iPad app. It isn't modal: Setup stays in view and usable, and its Movements row is marked. The rest of the page is dimmed. Close, Escape, a click on the dimmed page or on the row again close it, and so does Roll, to show the new workout.

## Timer

| Place       | Shows                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| Phone bar   | Clock, rounds with +, pause                                                                                  |
| Wide card   | Larger clock, rounds with − and +, pause, full screen, close, progress line                                  |
| Full screen | Everything: huge clock, progress, movements, a large area to tap for each round, −, pause, reset, sound, End |

- **Start** begins the existing 3-second countdown at once. Today it takes a second tap **(call)**.
- **Full screen** is a sheet that covers the whole screen. On a phone, tap the clock or drag it up. Drag down or tap the arrow to go back. On a wide screen, a button opens it and it uses two columns.
- **End** and close pause the timer and hide it, as closing does today. The start button then shows the time left and continues from there. Reset starts over **(call)**.
- After a reload the timer comes back paused, as today.

By format **(call: the mockup only shows AMRAP)**:

| Format       | In place of the rounds                                                                     |
| ------------ | ------------------------------------------------------------------------------------------ |
| AMRAP        | Rounds, once the clock runs                                                                |
| For time     | A Finish button                                                                            |
| EMOM, Tabata | The current movement, on a line of its own under the clock, and "Next" where there is room |

Work, rest, countdown, last seconds and finished keep today's colors, each with a word such as "Rest". When finished, pause becomes restart.

### Counting a round

- The number rolls to its new value, turns blue and fades back, as today.
- A soft blue wave spreads from the finger across the timer. Removing a round turns the number amber, without a wave.
- Phones that support it vibrate briefly in the browser.
- With reduced motion, only the color changes.
- Fast tapping must never stack effects or miss a round.

## Other screens

| Screen                                         | Phone        | Wide                   |
| ---------------------------------------------- | ------------ | ---------------------- |
| Benchmarks, movement details, share            | Bottom sheet | Centered dialog        |
| Movements                                      | Bottom sheet | Panel beside Setup     |
| Progressions                                   | Full screen  | Large dialog, as today |
| Timer reset question                           | Small alert  | Small alert            |

Their content and behavior don't change, only their look. Movement details keep the figure, Form, Scaling, the Harder, Similar and Easier lists with their "Use" buttons, and the way to the progression graph. Movement details still open on top of Movements and Progressions, so closing them returns to the same place **(call)**. On a phone, sheets touch the left, right and bottom edges of the screen, and only their top corners are round. They are part of the page, so that Safari shows their content under its toolbar. For the same reason the page behind them is not pinned, only kept from scrolling. In Setup, Roll floats over the list. Sheets close by dragging down, tapping outside, the close button or Escape. Messages that pop up sit above the bottom bar.

### Sheets over sheets

On a phone, a sheet that opens from another sheet comes up over it. The lower one stays open, steps back (a little smaller and darker) and shows its top edge above the new one. The page behind is not dimmed a second time. When the upper sheet is dragged down, the lower one comes forward with the finger. With a third sheet, the second one steps back and covers the first. When the upper sheet is lower than the one behind it, that one only gets darker. In dark mode the upper sheet is a shade lighter, so the two can be told apart.

## Look

The mockup holds the values. They become shared tokens for light and dark, not one-off values.

- **Font:** the system font, which is San Francisco on Apple devices. Inter stays as the fallback.
- **Color:** iOS grouped greys, with WODROLL blue as the accent. The iOS blue is too light for text on white. Roll is black in light mode and blue in dark mode.
- **Shape:** round buttons and pills, cards with large corners.
- **Frosted glass:** only on things that float over the workout: top buttons, bottom bar, menus, and the phone's timer bar. Never on cards or sheets. It becomes solid when the browser can't blur or the user asked for less transparency.
- **Motion:** see below.

## Motion

Every action that changes what is on screen moves, briefly and in one style. Movement shows where something came from or went. Nothing moves for decoration, apart from the figures. It should be felt more than noticed: short distances, almost no scaling, no bounce.

| Action                       | What moves                                                                                                                                                  |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start on a phone             | The start pill grows into the timer bar while Setup and Roll fade away. End plays it backwards.                                                             |
| Start on a wide screen       | The timer card drops in under the title and the movements slide down to make room. Close plays it backwards.                                                |
| Movements on a wide screen   | Slides out from under Setup, and back under it.                                                                                                             |
| A sheet over a sheet         | Slides up while the lower one steps back. Close and drag play it backwards.                                                                                 |
| Full-screen timer            | Slides up from the bottom and follows the finger.                                                                                                           |
| Roll, or loading a benchmark | The Roll icon makes a half turn, the old workout fades out, and the new rows fade in one shortly after another.                                             |
| Too hard?, No kettlebell?    | The row grows and the options drop in. Changing question changes the height smoothly.                                                                       |
| Swap and undo                | The new figure and name come in, the row changes height smoothly, and it is tinted lightly for a moment.                                                    |
| Segmented control, switch    | The thumb slides.                                                                                                                                           |
| A number changes             | Reps, reps per side and rounds roll to the new value: up when it rises, down when it falls. Only the digits that change move. This replaces today's bounce. |
| Setup to Equipment and back  | The two pages slide sideways.                                                                                                                               |
| Sheets, dialogs, menus       | Sheets slide up and dialogs scale in. Menus grow from their button. All of them also animate on closing.                                                    |
| Coach's notes                | Unfold and fold.                                                                                                                                            |
| Pause, play, sound           | The icons change with a small pop.                                                                                                                          |
| Any press                    | The control shrinks slightly under the finger.                                                                                                              |

- About 0.2s for small changes, and 0.3 to 0.4s for things that travel. Content moves by 8px at most, and scales by a few percent at most. Only sheets, sliding pages, the growing timer bar and rows making room travel further. All of it uses the mockup's curve. These become shared tokens.
- When a swap changes the reps of other rows, those numbers roll too.
- The text next to a rolling number, such as "per side" or the movement's name, stays still. Digits have equal widths at all times, not only while rolling. When a digit is added or removed, the text slides by that one digit's width.
- Screen readers get the new number at once, never the digits in between.
- An animation never blocks the next tap. A new action takes over from one that is still running.
- The clock's digits change without animation.
- With reduced motion, things change at once or fade.

## Constraints

- Keep today's rules for reading and touch: 44px targets, 12px smallest text, 16px for anything needed mid-workout, 4.5:1 contrast (also for text on glass with the workout behind it), text enlarged to 200%, full keyboard use. Every drag has a button that does the same.
- Works at 320px wide, in landscape, and with the notch and home indicator.
- No new library, unless a plan shows why one is needed.
- The iOS app stays on its pinned version until its own change. To keep that change small, elements that keep their job keep their id, and the `UI` methods and hooks in `src/ui/README.md` keep their names.
- `DESIGN.md` is rewritten in the same release. Today it asks for one column, Inter and no blur.

## Release

- Work happens in small PRs, one stack on top of `main`, each run locally for the owner. Nothing is merged before the stack is complete.
- The whole stack goes to `main` at once, as 5.0.0.
- Before that: tests and accessibility checks pass, new screenshots are reviewed, and the owner has tried it in Safari on an iPhone. The mockup was only tested in Chrome, so check blur, safe areas and dragging in Safari early.
- The mockup file is deleted before the release **(call)**.

Afterwards, as separate designs: move the iOS app to 5.0 and give its Logbook and Log buttons a place, then draw its bars with real Liquid Glass.

## Left to the builder

The order of the PRs, how files and components are split, exact token names, how sheets and dragging are built, and which tests change.
