# New moves and a bench

Status: approved 2026-12-28. Built on v4.5.1.

## Why

An audit found common moves missing (floor press, side-to-side leg work, shuttle runs,
easy core) and most weighted moves without an easier version. A bench is common
gear and opens up pressing and rowing.

**Goals:** 18 new moves that work in rolls, swaps, easier links, shared links and
animations. A bench that people can switch on. Easier versions for weighted moves.

**Not in this change:** incline dumbbell press (needs an adjustable bench), and changes to
how existing moves are drawn.

**It fails if** a move comes up without all the gear it needs, or an old link opens differently.

## Two kinds of gear

A bench press needs a bench and a barbell, but a move could only name one kind of gear.

|                                                  | Trade-off                                                                                 |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| A. File bench presses under Bench only           | No new rule, but they come up for people without a barbell.                               |
| **B. An optional second gear, `needs` (chosen)** | One small rule, checked in one place. `equipment` keeps its meaning everywhere else.      |
| C. A list of gear on every move                  | Most general, but touches every move, the generator and link code for a handful of moves. |

- A move is usable when both are on. It counts as "maybe" when either is, and as missing when either is off.
- Swaps are offered for the gear that is missing: a bench press without a bench can become a floor
  press with the same weights.
- Dumbbell Step-Ups need dumbbells and a plyo box.

## The bench

- Last in the gear list, so links that store gear by position keep working. Old links read it as off.
- Off by default and in Minimal; on in Full gym. Someone who saved Full gym keeps Full gym, now with a bench.

## Moves

| Move                                           | Gear                | Level  | Easier version     |
| ---------------------------------------------- | ------------------- | ------ | ------------------ |
| Dumbbell / Barbell / Single-Arm KB Floor Press | that weight         | normal | Push-Ups           |
| Alternating Lateral Lunges                     | none                | normal | Air Squats         |
| Skater Hops                                    | none                | normal | Lateral Lunges     |
| Shuttle Runs (10 m)                            | running area        | normal | High Knees         |
| Wall Handstand Hold                            | none                | hard   | Pike Push-Ups      |
| Dumbbell Step-Ups                              | dumbbells + box     | normal | Step-Back Lunges   |
| Burpee Box Jump-Overs                          | box                 | hard   | Box Jump-Overs     |
| Dead Bugs                                      | none                | easy   | none               |
| Single-Leg Glute Bridges                       | none                | normal | Glute Bridges      |
| Barbell / Dumbbell Bench Press                 | that weight + bench | normal | Push-Ups           |
| Single-Arm Dumbbell Bench Row                  | dumbbells + bench   | normal | Doorway Towel Rows |
| Incline Push-Ups                               | bench               | easy   | Knee Push-Ups      |
| Bench Decline Push-Ups                         | bench               | normal | Push-Ups           |
| Bench Dips                                     | bench               | easy   | none               |
| Bench Hip Thrusts                              | bench               | normal | Glute Bridges      |

Rolls skip easy moves unless they stand on their own. Dead Bugs do, like Glute Bridges. Incline
Push-Ups come up as the easier version of Push-Ups when there is a bench; without one it stays
Knee Push-Ups.

Bench Dips follow the box and couch dips: they are held back while Push-Ups or harder presses are on.
All presses done lying down form one group, so they swap for each other and only one comes up per workout.

Every weighted move gets an easier version, except sixteen where lighter weight is the only good
answer: push jerks, thrusters and Turkish get-ups with any weight; dumbbell bent-over rows; hang power
clean, sumo deadlift high pull and power snatch with a barbell; dumbbell snatch; both suitcase carries;
medicine ball slams. A different movement with the same weight is not an easier version.

The progressions graph draws no arrow from a weighted move to one without weights. The label on the
card names that move instead.
