# Setup as a sidebar on a wide screen: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** From 1024px Setup is a sidebar that opens on demand and pushes the workout aside, with the logo above the workout and one floating Roll.

**Architecture:** One class on the root, `setup-open`, set before first paint. CSS turns it into `--setup-width`, which the page, the bottom bar and the Movements panel all use. `src/ui/shell/setup-sidebar.js` sets the class, stores it and moves things. The bottom bar shows at every size, on a wide screen with only Roll in it.

**Tech stack:** as before, no new dependency.

**Spec:** [Setup as a sidebar](../specs/2026-12-29-wide-setup-sidebar-design.md)

## Global constraints

- Wide starts at 1024px. The sidebar is 340px, the workout at most 640px.
- The phone layout and its screenshots don't change. Ids and `UI` methods keep their names.
- 44px targets, text at 200%, full keyboard use, safe areas, reduced motion.
- One version bump. No AI attribution. Never commit `.claude/`.

## Review focus

1. Escape in an open menu or an open question of the workout closes only that, not the sidebar.
2. Closing the sidebar while Movements is open leaves nothing inert and no scroll lock.
3. The window gets wide while the phone's Setup sheet or Movements is open: the sidebar is open then.
4. Storage is blocked or its settings are corrupt: the page still starts, with the sidebar closed or as it was.
5. The last row, the footer and the last card in Movements can be scrolled clear of Roll.

## Task 1: The sidebar

**Files:** create `src/ui/shell/setup-sidebar.js`, `test/setup-sidebar.test.js`, `e2e/sidebar.spec.js`. Modify `index.html`, `css/tokens.css`, `css/styles.css`, `src/ui/shell/page-frame.js`, `src/ui/modals/modal-base.js`, `src/ui/ui.js`.

**Produces:**

- `isSidebarOpen(): boolean`, `setSidebarOpen(open: boolean): void` (class, storage key `wodroll_setup_open` = `'1'` or absent, motion)
- `registerEscapeClose(id, priority, close, isShown?)`, `ESCAPE_PRIORITY.sidebar = 70`
- `#showSetupBtn` at the top left, `#hideSetupBtn` in the sidebar's header, `--setup-width`

Steps: write the tests (closed at first; opens, takes 340px and centers the workout beside it; remembered over a reload without a flash; closed by the button and by Escape, focus back on `#showSetupBtn`; Review focus 1 to 4), see them fail, build, see them pass, commit.

## Task 2: Logo and floating Roll

**Files:** `index.html` (also the placeholder), `css/styles.css`, `css/tokens.css`, `src/ui/timer/timer-start.js`, `e2e/sidebar.spec.js`.

Steps: tests (one logo, in line with the title, out of view after scrolling; one Roll, centered under the workout, the same one with Movements open; hidden while the timer is open and back after it; Review focus 5), fail, build, pass, commit.

## Task 3: The rest follows

Update the tests that expect the column, `DESIGN.md`, `src/ui/README.md`, the wide screenshots and the version. Run `npm test`, `npx biome ci .`, `npm run build` and `npm run test:e2e`. Look at 1024, 1280 and 1440px, light and dark, and text at 200%.
