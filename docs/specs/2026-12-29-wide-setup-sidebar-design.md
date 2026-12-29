# Setup as a sidebar on a wide screen

## Why

From 1024px Setup takes 340px of the window at all times, although it changes rarely. The workout should be
alone on screen, as on a phone, with Setup one click away.

## What changes, from 1024px

- **Setup** is closed at first. A glass button with an icon and the word "Setup" at the top left opens it. It
  slides in from the left and pushes the workout aside, which centers itself in the space that is left. It
  isn't modal and stays open until it is closed, also after a roll. The browser remembers whether it was open.
- **Closing:** a close button in the sidebar's header, or Escape. Movements, when open beside it, closes too.
  Escape closes Movements first.
- **Logo:** above the workout's title and in line with its left edge. It is part of the page and scrolls away.
  The top buttons stay.
- **Roll** is one floating button at the bottom, centered under the workout. The sidebar has none. It says
  "Update" after a change, and floats over Movements too. At the end of the page it is on the line of the
  version, between the footer's texts. If it would cover one, the footer makes room and Roll is below it.
- **Movements** has straight corners: it is a column beside Setup, not a card.
- **Equipment** opens as such a column too, 480px wide, with an icon for each piece of gear. One of the two is
  open at a time, and a roll closes it. On a phone it stays a page of Setup.
- **Timer:** while its card is open Roll is hidden, as on a phone. It is back when the timer is closed or a
  setting was changed.
- **Start** stays beside the title.

## What stays

The phone layout, the settings themselves, and the question before a running timer is reset. The `UI` methods
and element ids that the iPhone app uses keep their names. An iPad in landscape gets the wide layout.

## Approaches

- **Push (chosen):** several settings can be changed and rolled while the workout stays in view.
- **Cover:** Setup over a dimmed page, closed by a click outside or a roll. Simpler, but it has to be opened
  again for every small change.

## Left to the builder

How the open state is stored and applied before the first paint, the motion, and which tests change.
