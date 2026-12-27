// Workout names. A roll is named after its hardest move, or after a pair of moves
// (src/generator/workout-names.js). At most 24 characters; no jokes about bodies,
// injuries or beginners.

/**
 * Every name there is or was. APPEND-ONLY: shared links store the index, so never
 * reorder, change or remove an entry. Add new names at the END, here and in
 * test/fixtures/workout-names.json. To stop using one, add its index to
 * RETIRED_NAMES; test/workout-names.test.js enforces this.
 */
export const WORKOUT_NAMES = Object.freeze([
  'PUSHING MY LUCK',
  'PUSH NOTIFICATIONS',
  'DOWN TO EARTH',
  'FLOOR SHOW',
  'PUSHOVER',
  'PUSH COMES TO SHOVE',
  'GROUND RULES',
  'FLOORED',
  'HEAD OVER HEELS',
  'UP THE WALL',
  'UPSIDE DOWNTIME',
  'FLIP THE SCRIPT',
  'DOWN UNDER',
  'FEET IN THE CLOUDS',
  'DOUBLE DIPPING',
  'CHIPS AND DIPS',
  'BIG DIPPER',
  'DIP DIP HOORAY',
  'SALSA AND DIPS',
  'TAKE A DIP',
  'COUCH POTENTIAL',
  'OFF THE COUCH',
  'COUCH SURFING',
  'FURNITURE WORKOUT',
  'TABLE MANNERS',
  'UNDER THE TABLE',
  'TABLE FOR ONE',
  'TURNING THE TABLES',
  'TABLE SERVICE',
  'TABLED FOR LATER',
  'TABLE TALK',
  'CHAIR NOT INCLUDED',
  'THROW IN THE TOWEL',
  'DOOR TO DOOR',
  "DON'T FORGET YOUR TOWEL",
  'KNOCK KNOCK',
  'TOWEL SERVICE',
  'DOORMAN DUTIES',
  'CAPE NOT INCLUDED',
  'FLYING LOW',
  'UP, UP AND A MAT',
  'CARPET FLIGHT',
  'NO PHONE BOOTH NEEDED',
  "IT'S A BIRD",
  'SIT HAPPENS',
  'DIDDLY SQUAT',
  'SQUAT GOALS',
  'DROP IT LIKE A SQUAT',
  "SQUATTER'S RIGHTS",
  'SQUAT TEAM',
  'HOT SEAT',
  'OUT TO LUNGE',
  'FREE LUNGE',
  'LUNGE BREAK',
  'THREE COURSE LUNGE',
  'LUNGE MONEY',
  'LUNGE MEETING',
  'LUNGE IS SERVED',
  'INVISIBLE CHAIR',
  'HAVE A SEAT',
  'WAITING ROOM',
  'NO CHAIR, NO PROBLEM',
  'STILL WAITING',
  'SITTING THIS ONE OUT',
  'SPLIT DECISION',
  'BACK FOOT FORWARD',
  'BANANA SPLIT',
  'SPLIT THE BILL',
  'POSTCARD FROM BULGARIA',
  'ONE LEG TO STAND ON',
  'SOLO LEG',
  'FLAMINGO HOUR',
  'OTHER LEG ON VACATION',
  'SIDE HUSTLE',
  'SIDE QUEST',
  'SIDE DISH',
  'SLIDE TO THE SIDE',
  'JUMP TO CONCLUSIONS',
  'HOP TO IT',
  'LEAP OF FAITH',
  'JUMP SCARE',
  'AIR TIME',
  'JUMPING THE QUEUE',
  'BOX OFFICE HIT',
  'OUTSIDE THE BOX',
  'UNBOXING VIDEO',
  'BOXING DAY',
  'BOX SET',
  'THIS SIDE UP',
  'SOAP BOX',
  'SIT UP STRAIGHT',
  'CORE VALUES',
  'SIT-UP COMEDY',
  'RISE AND SHINE',
  'NAP INTERRUPTED',
  'CORE MEMORY',
  'WALK THE PLANK',
  'PLANK YOU VERY MUCH',
  'LONGEST MINUTE EVER',
  'TIME STANDS STILL',
  'TWO SHORT PLANKS',
  "CAPTAIN'S ORDERS",
  'PLOT TWIST',
  'TWISTED HUMOR',
  'TWIST OF FATE',
  'WITH A TWIST',
  'SPIN DOCTOR',
  'UNDER THE BRIDGE',
  'BRIDGE LOAN',
  'CROSS THAT BRIDGE',
  'BRIDGE CLUB',
  'HIP HIP HOORAY',
  'BRIDGE TO SOMEWHERE',
  'GOT YOUR BACK',
  'ARCH ENEMY',
  'BACK BY DEMAND',
  'BACK TO BACK',
  'BACK IN ACTION',
  'SEA LION IMPRESSION',
  'BACKING UP',
  'ROCK BOTTOM',
  'HOLLOW PROMISES',
  'BANANA MODE',
  'ROCK THE BOAT',
  'GOING BANANAS',
  'HOLLOW AT ME',
  'JACK OF ALL TRADES',
  'CRACKER JACKS',
  'HIT THE ROAD, JACK',
  'JACKPOT',
  'UNION JACKS',
  'NO VIEW AT THE TOP',
  'MOLEHILL MOUNTAINEER',
  'FLAT EVEREST',
  'SUMMIT MEETING',
  'BASE CAMP',
  'GOING NOWHERE FAST',
  'LATE FOR THE BUS',
  'TREADMILL NOT FOUND',
  'MARCHING ORDERS',
  'HIGH KNEES, LOW SPEED',
  'FLOOR ENTHUSIAST',
  'UP, DOWN, REGRET',
  'GRAVITY WINS AGAIN',
  'HELLO AGAIN, FLOOR',
  'FLOOR INSPECTION',
  'THE FLOOR CALLED',
  'UPS AND DOWNS',
  'DROP EVERYTHING',
  'BEAR WITH ME',
  'UNBEARABLE',
  'GRIN AND BEAR IT',
  'BEAR MINIMUM',
  'BEAR NECESSITIES',
  'OVERBEARING',
  'PUT A RING ON IT',
  'RING LEADER',
  'THREE RING CIRCUS',
  'RINGSIDE SEATS',
  'WRONG NUMBER',
  'RING RING, HELLO?',
  'PARALLEL UNIVERSE',
  'BETWEEN TWO BARS',
  'PARALLEL PARKING',
  'HANDRAIL ENTHUSIAST',
  'SAVED BY THE BELL',
  'PUT THE KETTLE ON',
  'FOR WHOM THE BELL TIRES',
  'MORE COWBELL',
  'ALARM BELLS',
  'TEA TIME',
  'CLEAR AS A BELL',
  'CUP HOLDER',
  'RAISE A GLASS',
  'LAST SIP',
  'HOLY GRAIL',
  'MOOD SWINGS',
  'SWING STATE',
  'SWING AND A MISS',
  'IN FULL SWING',
  'SWING DANCE',
  'GROCERIES IN ONE TRIP',
  'CARRY ON LUGGAGE',
  'EXCESS BAGGAGE',
  'CARRIED AWAY',
  'CASH AND CARRY',
  'FIVE MORE MINUTES',
  'GET UP AND GO',
  'SNOOZE BUTTON',
  'TURKISH ALARM CLOCK',
  'SLOWLY OUT OF BED',
  'COME CLEAN',
  'SPRING CLEANING',
  'CLEAN GETAWAY',
  'DRY CLEAN ONLY',
  'CLEAN SLATE',
  'CLEANUP, AISLE FIVE',
  'SQUEAKY CLEAN',
  'SNATCH VICTORY',
  'GRAB AND GO',
  'BLINK AND MISS IT',
  'UP IN A FLASH',
  'CATCH OF THE DAY',
  'HOUSTON, WE HAVE THRUST',
  'THRUST ISSUES',
  'ROCKET SCIENCE',
  'LIFTOFF',
  'T MINUS TIRED',
  'GROUND CONTROL',
  'UNHINGED',
  'DEAD SERIOUS',
  'HINGE BENEFITS',
  'PICK IT UP, PUT IT DOWN',
  'DEADLINE EXTENDED',
  'DEADPAN',
  'PRESSING MATTERS',
  'FREE PRESS',
  'OVERHEAD COSTS',
  'STOP THE PRESSES',
  'PRESS ANY KEY',
  'HOT OFF THE PRESS',
  'FULL COURT PRESS',
  'REBEL ROWS',
  'FRONT ROW SEATS',
  'ALL IN A ROW',
  'ROW MODEL',
  'DEVIL IN THE DETAILS',
  'SPEAK OF THE DEVIL',
  'NOT A MORNING PERSON',
  'RISE AND HINGE',
  'BEFORE COFFEE',
  'BOW AND APOLOGIZE',
  'RAISING THE BAR',
  'BAR TAB',
  'BAR NONE',
  'OPEN BAR',
  'BAR HOPPING',
  'NO HOLDS BARRED',
  'DUMBBELL, SMART MOVE',
  'HEAVY HANDED',
  'HANDS FULL',
  'DUMB LUCK',
  'DOUBLE TROUBLE',
  'PAIR OF PROBLEMS',
  'PULL YOURSELF TOGETHER',
  'CHIN UP, BUTTERCUP',
  'PULLING STRINGS',
  'PULL REQUEST',
  'PULL THE OTHER ONE',
  'PULLING RANK',
  'LIKE PULLING TEETH',
  'HANG IN THERE',
  'JUST HANGING OUT',
  'CLIFFHANGER',
  'SLOTH MODE',
  'LAUNDRY DAY',
  'NO HANG-UPS',
  'TOE THE LINE',
  'KNEES TO KNOW BASIS',
  'LEG UP',
  'LEG ROOM',
  'TOE-TAL CONTROL',
  'KNEE-DEEP',
  'UP TO HERE',
  'SHOWING OFF AGAIN',
  'OVER THE BAR',
  'MIND OVER MUSCLE',
  'UP AND OVER',
  'MUSCLING IN',
  'TRANSITION PERIOD',
  'OFF THE WALL',
  'TALKING TO A WALL',
  'HAVING A BALL',
  'PLAYING CATCH ALONE',
  'WALL OF FAME',
  'WRITING ON THE WALL',
  'DROPPED THE BALL',
  'ON THE BALL',
  'BALLPARK FIGURE',
  'CURVEBALL',
  'BIKE TO NOWHERE',
  'WHEELY TIRED',
  'TOUR DE GARAGE',
  'VICIOUS CYCLE',
  'SPIN CYCLE',
  'STILL IN THE GARAGE',
  'NO WATER IN SIGHT',
  'ROW ROW ROW YOUR LATS',
  'UP THE CREEK',
  'OARSOME',
  'ALL OARS, NO SHORE',
  'DRY DOCK',
  'NO SNOW REQUIRED',
  'SKI YOU LATER',
  'SNOW WAY',
  'SLIPPERY SLOPE',
  'OFF PISTE',
  'WRONG SEASON',
  'SKIPPING CLASS',
  'LEARNING THE ROPES',
  'ROPED INTO THIS',
  'HOP, SKIP AND A HUFF',
  'SKIP TO THE END',
  'WHIP IT GOOD',
  'RUN OF THE MILL',
  'RUNNING COMMENTARY',
  'RUN IT BY ME',
  'RUNNING JOKE',
  'RUN-ON SENTENCE',
  'HOME RUN',
  'RUNNING LATE',
  'DRY RUN',
  'L OF A TIME',
  'TAKE THE L',
  'LEVITATION CLASS',
  'WHAT THE L',
  'L IS FOR LIFTOFF',
  'HOVER MODE',
  'HOLD, PLEASE',
  'YOUR CALL IS ON HOLD',
  'EMOTIONAL SUPPORT HOLD',
  'HOLD THAT THOUGHT',
  'TECH SUPPORT',
  'BAR CRAWL',
  'SURF AND TURF',
  'HANG UP AND RUN',
  'SIT, STAY, SQUAT',
  'RUN FOR THE BELLS',
  'TRIATHLON-ISH',
  'MIXED SIGNALS',
  'PUSH-PULL PARTY',
  'STAIRS TOMORROW? NO.',
  'LEG DAY IN DISGUISE',
  'TRAMPOLINE NOT INCLUDED',
  'BELLS AND PULLEYS',
  'THE SHOW CAN WAIT',
  'CLEAN GETAWAY CAR',
  'LOOK MA, NO HANDS',
  'HANDS OFF',
  'DIAMOND IN THE ROUGH',
  'UNPOLISHED DIAMOND',
  'POLITELY DECLINED',
  'STEADY DECLINE',
  "THE BEE'S KNEES",
  'ON BENDED KNEE',
  'SPIDER PRACTICE',
  'IF WALLS COULD WALK',
  'FRONT PAGE NEWS',
  'UP FRONT',
  'BACK TO THE RACK',
  'HEAVY SITTING',
  'HIGH AND LOW',
  'RAISE THE ROOF',
  'LUNGE TO GO',
  'TWO STEPS BACK',
  'LEAPS AND BOUNDS',
  'KANGAROO COURT',
  'FROG MODE',
  'STAIRWAY TO NOWHERE',
  'NEXT STEPS',
  'GET OVER IT',
  'OVER AND OVER',
  'V FOR VICTORY',
  'TUCKED IN',
  'PICK A SIDE',
  'SIDE EFFECTS',
  'WHO TAPPED ME?',
  'ON TAP',
  'MAKE UP YOUR MIND',
  'BURPEES OF JOY',
  'PARDON MY BURPEES',
  'BAR EXAM',
  "FARMER'S MARKET",
  'E-I-E-I-OH NO',
  'LOST LUGGAGE',
  'RUNNING TO GATE 42',
  'OVERHEAD BIN FULL',
  'WAITER, ONE BELL',
  'DEEP CLEAN',
  'KNEE-JERK REACTION',
  'WHEN IN ROMANIA',
  'ROMANIAN HOLIDAY',
  'HIGH PULL, LOW DRAMA',
  'ROW-DEO',
  'OUTLAW COUNTRY',
  'DEVIL WEARS DUMBBELLS',
  'DEVIL MAY CARE',
  'MANUAL LABOR',
  'SOME ASSEMBLY REQUIRED',
  'TAKE IT ON THE CHIN',
  'CHIN CHIN',
  'CLOSE TO THE CHEST',
  'TREASURE CHEST',
  'TIC TAC TOES',
  'ELBOW ROOM',
  'KNEE, MEET ELBOW',
  'SLAM POETRY',
  'GRAND SLAM',
  'ANGER MANAGEMENT',
  'DOUBLE OR NOTHING',
  'ANIMAL FARM',
  'JACK IN THE BOX',
  'TO BE FRANK',
  'MONKEY BUSINESS',
  'CORE BLIMEY',
  'RECESS',
  'PLAYGROUND RULES',
  'SHIP TO SLOPE',
  'DEAD ENDS',
  'RUN, FLOP, REPEAT',
  'QUADS HAVE QUESTIONS',
  'LIMBO CHAMPION',
  'LOW BAR, HIGH HOPES',
  'OFF THE BENCH',
  'BENCH WARMER',
  'BENCH MEETING',
  'ORDER IN THE COURT',
  'PIGEONS NOT INCLUDED',
  'PRESSED FOR TIME',
  'LYING DOWN ON THE JOB',
  'SHUTTLE SERVICE',
  'SPACE SHUTTLE',
  'BACK AND FORTH',
  'AIRPORT SHUTTLE',
  'THERE AND BACK AGAIN',
  'U-TURN AHEAD',
  'SKATING BY',
  'THIN ICE',
  'ICE TO MEET YOU',
  'ZAMBONI BREAK',
  'NO RINK REQUIRED',
  'HALF-PIPE DREAM',
  'FEATURE, NOT A BUG',
  'BUG REPORT',
  'DEBUG MODE',
  'SNUG AS A BUG',
  "WHAT'S BUGGING YOU?",
  'BUG FIXES INCLUDED',
  'LATERAL THINKING',
  'HANDS DOWN',
  'WALLFLOWER',
  'STEP UP YOUR GAME',
  'STAIRWAY TO HEAVY',
  'UP, OVER AND OUT',
  'SPECIAL DELIVERY',
  'ONE-LANE BRIDGE'
]);

/** Indices of names that are no longer given out. Old links still show them. */
export const RETIRED_NAMES = new Set();

/**
 * Which moves a name is about.
 *   move  one of `moves`
 *   gear  one of `moves`, but the name is only about the gear, so it comes up less
 *   pair  one of `moves` together with one of `with`
 * Every move needs at least five names from `move` and `gear` rules.
 */
export const NAME_RULES = Object.freeze([
  {
    kind: 'move',
    moves: [
      'pushups',
      'knee_pushups',
      'pike_pushups',
      'hand_release_pushups',
      'diamond_pushups',
      'ring_pushups',
      'pbar_pushups',
      'box_decline_pushups',
      'box_pike_pushups',
      'couch_pike_pushups',
      'incline_pushups',
      'bench_decline_pushups'
    ],
    names: [
      'PUSHING MY LUCK',
      'PUSH NOTIFICATIONS',
      'DOWN TO EARTH',
      'FLOOR SHOW',
      'PUSHOVER',
      'PUSH COMES TO SHOVE',
      'GROUND RULES',
      'FLOORED'
    ]
  },
  {
    kind: 'move',
    moves: [
      'pike_pushups',
      'hspu',
      'box_pike_pushups',
      'couch_pike_pushups',
      'wall_walks',
      'handstand_hold'
    ],
    names: [
      'HEAD OVER HEELS',
      'UP THE WALL',
      'UPSIDE DOWNTIME',
      'FLIP THE SCRIPT',
      'DOWN UNDER',
      'FEET IN THE CLOUDS'
    ]
  },
  {
    kind: 'move',
    moves: ['ring_dips', 'parallel_bar_dips', 'box_dips', 'couch_dips', 'bench_dips'],
    names: [
      'DOUBLE DIPPING',
      'CHIPS AND DIPS',
      'BIG DIPPER',
      'DIP DIP HOORAY',
      'SALSA AND DIPS',
      'TAKE A DIP'
    ]
  },
  {
    kind: 'move',
    moves: ['couch_pike_pushups', 'couch_dips'],
    names: ['COUCH POTENTIAL', 'OFF THE COUCH', 'COUCH SURFING', 'FURNITURE WORKOUT']
  },
  {
    kind: 'move',
    moves: ['table_rows'],
    names: [
      'TABLE MANNERS',
      'UNDER THE TABLE',
      'TABLE FOR ONE',
      'TURNING THE TABLES',
      'TABLE SERVICE',
      'TABLED FOR LATER',
      'TABLE TALK',
      'CHAIR NOT INCLUDED'
    ]
  },
  {
    kind: 'move',
    moves: ['doorway_towel_rows'],
    names: [
      'THROW IN THE TOWEL',
      'DOOR TO DOOR',
      "DON'T FORGET YOUR TOWEL",
      'KNOCK KNOCK',
      'TOWEL SERVICE',
      'DOORMAN DUTIES'
    ]
  },
  {
    kind: 'move',
    moves: ['superman_pulls'],
    names: [
      'CAPE NOT INCLUDED',
      'FLYING LOW',
      'UP, UP AND A MAT',
      'CARPET FLIGHT',
      'NO PHONE BOOTH NEEDED',
      "IT'S A BIRD"
    ]
  },
  {
    kind: 'move',
    moves: [
      'air_squats',
      'bulgarian_split_squats',
      'kb_bulgarian_split_squats',
      'db_bulgarian_split_squats',
      'bb_bulgarian_split_squats',
      'pistol_squats',
      'goblet_squats',
      'db_front_squats',
      'bb_front_squats',
      'bb_back_squat',
      'bb_overhead_squat',
      'db_overhead_squat',
      'kb_overhead_squat',
      'cossack_squats',
      'bb_squat_snatch',
      'jump_squats',
      'bb_squat_clean'
    ],
    names: [
      'SIT HAPPENS',
      'DIDDLY SQUAT',
      'SQUAT GOALS',
      'DROP IT LIKE A SQUAT',
      "SQUATTER'S RIGHTS",
      'SQUAT TEAM',
      'HOT SEAT'
    ]
  },
  {
    kind: 'move',
    moves: [
      'step_back_lunges',
      'walking_lunges',
      'jumping_lunges',
      'db_walking_lunges',
      'kb_rack_lunges',
      'bb_front_rack_lunges',
      'lateral_lunges'
    ],
    names: [
      'OUT TO LUNGE',
      'FREE LUNGE',
      'LUNGE BREAK',
      'THREE COURSE LUNGE',
      'LUNGE MONEY',
      'LUNGE MEETING',
      'LUNGE IS SERVED'
    ]
  },
  {
    kind: 'move',
    moves: ['wall_sit'],
    names: [
      'INVISIBLE CHAIR',
      'HAVE A SEAT',
      'WAITING ROOM',
      'NO CHAIR, NO PROBLEM',
      'STILL WAITING',
      'SITTING THIS ONE OUT'
    ]
  },
  {
    kind: 'move',
    moves: [
      'bulgarian_split_squats',
      'kb_bulgarian_split_squats',
      'db_bulgarian_split_squats',
      'bb_bulgarian_split_squats'
    ],
    names: [
      'SPLIT DECISION',
      'BACK FOOT FORWARD',
      'BANANA SPLIT',
      'SPLIT THE BILL',
      'POSTCARD FROM BULGARIA'
    ]
  },
  {
    kind: 'move',
    moves: ['pistol_squats'],
    names: ['ONE LEG TO STAND ON', 'SOLO LEG', 'FLAMINGO HOUR', 'OTHER LEG ON VACATION']
  },
  {
    kind: 'move',
    moves: ['cossack_squats', 'lateral_lunges'],
    names: ['SIDE HUSTLE', 'SIDE QUEST', 'SIDE DISH', 'SLIDE TO THE SIDE']
  },
  {
    kind: 'move',
    moves: ['jumping_lunges', 'jump_squats', 'broad_jumps'],
    names: [
      'JUMP TO CONCLUSIONS',
      'HOP TO IT',
      'LEAP OF FAITH',
      'JUMP SCARE',
      'AIR TIME',
      'JUMPING THE QUEUE'
    ]
  },
  {
    kind: 'move',
    moves: ['box_jumps', 'box_step_ups', 'box_jump_overs', 'db_step_ups', 'burpee_box_jump_overs'],
    names: [
      'BOX OFFICE HIT',
      'OUTSIDE THE BOX',
      'UNBOXING VIDEO',
      'BOXING DAY',
      'BOX SET',
      'THIS SIDE UP'
    ]
  },
  {
    kind: 'move',
    moves: ['box_decline_pushups', 'box_pike_pushups', 'box_dips'],
    names: ['BOX OFFICE HIT', 'SOAP BOX']
  },
  {
    kind: 'move',
    moves: ['situps', 'v_ups', 'tuck_ups', 'med_ball_situps'],
    names: [
      'SIT UP STRAIGHT',
      'CORE VALUES',
      'SIT-UP COMEDY',
      'RISE AND SHINE',
      'NAP INTERRUPTED',
      'CORE MEMORY'
    ]
  },
  {
    kind: 'move',
    moves: [
      'db_plank_renegade_row',
      'knee_plank',
      'plank',
      'straight_arm_plank',
      'side_plank',
      'plank_shoulder_taps',
      'plank_up_downs'
    ],
    names: [
      'WALK THE PLANK',
      'PLANK YOU VERY MUCH',
      'LONGEST MINUTE EVER',
      'TIME STANDS STILL',
      'TWO SHORT PLANKS',
      "CAPTAIN'S ORDERS"
    ]
  },
  {
    kind: 'move',
    moves: ['twists', 'med_ball_twists', 'kb_twists', 'db_twists'],
    names: ['PLOT TWIST', 'TWISTED HUMOR', 'TWIST OF FATE', 'WITH A TWIST', 'SPIN DOCTOR']
  },
  {
    kind: 'move',
    moves: ['glute_bridges', 'bb_hip_thrust', 'single_leg_bridges', 'bench_hip_thrusts'],
    names: [
      'UNDER THE BRIDGE',
      'BRIDGE LOAN',
      'CROSS THAT BRIDGE',
      'BRIDGE CLUB',
      'HIP HIP HOORAY',
      'BRIDGE TO SOMEWHERE'
    ]
  },
  {
    kind: 'move',
    moves: ['back_extensions'],
    names: [
      'GOT YOUR BACK',
      'ARCH ENEMY',
      'BACK BY DEMAND',
      'BACK TO BACK',
      'BACK IN ACTION',
      'SEA LION IMPRESSION',
      'BACKING UP'
    ]
  },
  {
    kind: 'move',
    moves: ['hollow_hold', 'hollow_rocks'],
    names: [
      'ROCK BOTTOM',
      'HOLLOW PROMISES',
      'BANANA MODE',
      'ROCK THE BOAT',
      'GOING BANANAS',
      'HOLLOW AT ME'
    ]
  },
  {
    kind: 'move',
    moves: ['jumping_jacks'],
    names: ['JACK OF ALL TRADES', 'CRACKER JACKS', 'HIT THE ROAD, JACK', 'JACKPOT', 'UNION JACKS']
  },
  {
    kind: 'move',
    moves: ['mountain_climbers'],
    names: [
      'NO VIEW AT THE TOP',
      'MOLEHILL MOUNTAINEER',
      'FLAT EVEREST',
      'SUMMIT MEETING',
      'BASE CAMP'
    ]
  },
  {
    kind: 'move',
    moves: ['high_knees'],
    names: [
      'GOING NOWHERE FAST',
      'LATE FOR THE BUS',
      'TREADMILL NOT FOUND',
      'MARCHING ORDERS',
      'HIGH KNEES, LOW SPEED'
    ]
  },
  {
    kind: 'move',
    moves: [
      'plank_up_downs',
      'burpees',
      'athletic_up_downs',
      'bar_facing_burpees',
      'burpee_box_jump_overs'
    ],
    names: [
      'FLOOR ENTHUSIAST',
      'UP, DOWN, REGRET',
      'GRAVITY WINS AGAIN',
      'HELLO AGAIN, FLOOR',
      'FLOOR INSPECTION',
      'THE FLOOR CALLED',
      'UPS AND DOWNS',
      'DROP EVERYTHING'
    ]
  },
  {
    kind: 'move',
    moves: ['bear_crawls'],
    names: [
      'BEAR WITH ME',
      'UNBEARABLE',
      'GRIN AND BEAR IT',
      'BEAR MINIMUM',
      'BEAR NECESSITIES',
      'OVERBEARING'
    ]
  },
  {
    kind: 'move',
    moves: [
      'ring_dips',
      'ring_pushups',
      'ring_support_hold',
      'ring_muscle_up',
      'ring_rows',
      'ring_pullups',
      'ring_knee_raises',
      'ring_fallouts',
      'ring_leg_raises'
    ],
    names: [
      'PUT A RING ON IT',
      'RING LEADER',
      'THREE RING CIRCUS',
      'RINGSIDE SEATS',
      'WRONG NUMBER',
      'RING RING, HELLO?'
    ]
  },
  {
    kind: 'move',
    moves: [
      'parallel_bar_dips',
      'pbar_pushups',
      'pbar_support_hold',
      'bar_inverted_rows',
      'pbar_knee_raises',
      'pbar_leg_raises',
      'pbar_l_sit'
    ],
    names: ['PARALLEL UNIVERSE', 'BETWEEN TWO BARS', 'PARALLEL PARKING', 'HANDRAIL ENTHUSIAST']
  },
  {
    kind: 'gear',
    moves: [
      'kb_strict_press',
      'kb_push_press',
      'kb_push_jerk',
      'kb_bent_row',
      'kb_hang_power_clean',
      'kb_clean',
      'kb_sdhp',
      'kb_bulgarian_split_squats',
      'goblet_squats',
      'kb_overhead_squat',
      'kb_rack_lunges',
      'kb_deadlifts',
      'kb_rdl',
      'kb_rfe_rdl',
      'kb_swings',
      'kb_twists',
      'kb_farmers_carry',
      'kb_suitcase_carry',
      'kb_overhead_carry',
      'kb_thrusters',
      'kb_snatch',
      'kb_clean_and_jerk',
      'kb_turkish_getup',
      'kb_floor_press'
    ],
    names: [
      'SAVED BY THE BELL',
      'PUT THE KETTLE ON',
      'FOR WHOM THE BELL TIRES',
      'MORE COWBELL',
      'ALARM BELLS',
      'TEA TIME',
      'CLEAR AS A BELL'
    ]
  },
  {
    kind: 'move',
    moves: ['goblet_squats'],
    names: ['CUP HOLDER', 'RAISE A GLASS', 'LAST SIP', 'HOLY GRAIL']
  },
  {
    kind: 'move',
    moves: ['kb_swings'],
    names: ['MOOD SWINGS', 'SWING STATE', 'SWING AND A MISS', 'IN FULL SWING', 'SWING DANCE']
  },
  {
    kind: 'move',
    moves: [
      'db_farmers_carry',
      'kb_farmers_carry',
      'kb_suitcase_carry',
      'db_suitcase_carry',
      'kb_overhead_carry',
      'db_overhead_carry'
    ],
    names: [
      'GROCERIES IN ONE TRIP',
      'CARRY ON LUGGAGE',
      'EXCESS BAGGAGE',
      'CARRIED AWAY',
      'CASH AND CARRY'
    ]
  },
  {
    kind: 'move',
    moves: ['kb_turkish_getup', 'db_turkish_getup'],
    names: [
      'FIVE MORE MINUTES',
      'GET UP AND GO',
      'SNOOZE BUTTON',
      'TURKISH ALARM CLOCK',
      'SLOWLY OUT OF BED'
    ]
  },
  {
    kind: 'move',
    moves: [
      'kb_hang_power_clean',
      'db_hang_power_clean',
      'bb_hang_power_clean',
      'kb_clean',
      'db_power_clean',
      'bb_power_clean',
      'bb_squat_clean',
      'bb_clean_and_jerk',
      'db_clean_and_jerk',
      'kb_clean_and_jerk',
      'med_ball_cleans'
    ],
    names: [
      'COME CLEAN',
      'SPRING CLEANING',
      'CLEAN GETAWAY',
      'DRY CLEAN ONLY',
      'CLEAN SLATE',
      'CLEANUP, AISLE FIVE',
      'SQUEAKY CLEAN'
    ]
  },
  {
    kind: 'move',
    moves: ['bb_squat_snatch', 'db_snatch', 'kb_snatch', 'bb_power_snatch'],
    names: [
      'SNATCH VICTORY',
      'GRAB AND GO',
      'BLINK AND MISS IT',
      'UP IN A FLASH',
      'CATCH OF THE DAY'
    ]
  },
  {
    kind: 'move',
    moves: ['kb_thrusters', 'db_thrusters', 'bb_thrusters'],
    names: [
      'HOUSTON, WE HAVE THRUST',
      'THRUST ISSUES',
      'ROCKET SCIENCE',
      'LIFTOFF',
      'T MINUS TIRED',
      'GROUND CONTROL'
    ]
  },
  {
    kind: 'move',
    moves: [
      'kb_sdhp',
      'bb_sdhp',
      'kb_deadlifts',
      'db_deadlifts',
      'bb_deadlifts',
      'kb_rdl',
      'db_rdl',
      'bb_rdl',
      'rfe_rdl',
      'kb_rfe_rdl',
      'db_rfe_rdl',
      'bb_rfe_rdl'
    ],
    names: [
      'UNHINGED',
      'DEAD SERIOUS',
      'HINGE BENEFITS',
      'PICK IT UP, PUT IT DOWN',
      'DEADLINE EXTENDED',
      'DEADPAN'
    ]
  },
  {
    kind: 'move',
    moves: [
      'kb_strict_press',
      'db_strict_press',
      'bb_strict_press',
      'kb_push_press',
      'db_push_press',
      'bb_push_press',
      'kb_push_jerk',
      'db_push_jerk',
      'bb_push_jerk',
      'devil_press',
      'bb_clean_and_jerk',
      'db_clean_and_jerk',
      'kb_clean_and_jerk'
    ],
    names: [
      'PRESSING MATTERS',
      'FREE PRESS',
      'OVERHEAD COSTS',
      'STOP THE PRESSES',
      'PRESS ANY KEY',
      'HOT OFF THE PRESS',
      'FULL COURT PRESS'
    ]
  },
  {
    kind: 'move',
    moves: [
      'kb_bent_row',
      'db_renegade_row',
      'bb_bent_row',
      'db_plank_renegade_row',
      'db_bench_row'
    ],
    names: ['REBEL ROWS', 'FRONT ROW SEATS', 'ALL IN A ROW', 'ROW MODEL']
  },
  {
    kind: 'move',
    moves: ['man_makers', 'devil_press'],
    names: ['DEVIL IN THE DETAILS', 'SPEAK OF THE DEVIL']
  },
  {
    kind: 'move',
    moves: ['bb_good_morning'],
    names: ['NOT A MORNING PERSON', 'RISE AND HINGE', 'BEFORE COFFEE', 'BOW AND APOLOGIZE']
  },
  {
    kind: 'gear',
    moves: [
      'bb_strict_press',
      'bb_push_press',
      'bb_push_jerk',
      'bb_bent_row',
      'bb_hang_power_clean',
      'bb_power_clean',
      'bb_sdhp',
      'bb_bulgarian_split_squats',
      'bb_front_squats',
      'bb_back_squat',
      'bb_overhead_squat',
      'bb_front_rack_lunges',
      'bb_deadlifts',
      'bb_rdl',
      'bb_rfe_rdl',
      'bb_good_morning',
      'bb_hip_thrust',
      'bb_thrusters',
      'bb_squat_snatch',
      'bar_facing_burpees',
      'bb_squat_clean',
      'bb_clean_and_jerk',
      'bb_power_snatch',
      'bb_floor_press',
      'bb_bench_press'
    ],
    names: ['RAISING THE BAR', 'BAR TAB', 'BAR NONE', 'OPEN BAR', 'BAR HOPPING', 'NO HOLDS BARRED']
  },
  {
    kind: 'gear',
    moves: [
      'db_strict_press',
      'db_push_press',
      'db_push_jerk',
      'db_renegade_row',
      'db_hang_power_clean',
      'db_plank_renegade_row',
      'db_power_clean',
      'db_bulgarian_split_squats',
      'db_front_squats',
      'db_overhead_squat',
      'db_walking_lunges',
      'db_deadlifts',
      'db_rdl',
      'db_rfe_rdl',
      'db_twists',
      'db_farmers_carry',
      'db_suitcase_carry',
      'db_overhead_carry',
      'man_makers',
      'devil_press',
      'db_thrusters',
      'db_snatch',
      'db_clean_and_jerk',
      'db_turkish_getup',
      'db_floor_press',
      'db_bench_press',
      'db_step_ups'
    ],
    names: [
      'DUMBBELL, SMART MOVE',
      'HEAVY HANDED',
      'HANDS FULL',
      'DUMB LUCK',
      'DOUBLE TROUBLE',
      'PAIR OF PROBLEMS'
    ]
  },
  {
    kind: 'move',
    moves: ['pullups', 'chin_ups', 'chest_to_bar', 'ring_pullups'],
    names: [
      'PULL YOURSELF TOGETHER',
      'CHIN UP, BUTTERCUP',
      'PULLING STRINGS',
      'PULL REQUEST',
      'PULL THE OTHER ONE',
      'PULLING RANK',
      'LIKE PULLING TEETH'
    ]
  },
  {
    kind: 'move',
    moves: ['bar_hang', 'active_bar_hang'],
    names: [
      'HANG IN THERE',
      'JUST HANGING OUT',
      'CLIFFHANGER',
      'SLOTH MODE',
      'LAUNDRY DAY',
      'NO HANG-UPS'
    ]
  },
  {
    kind: 'move',
    moves: [
      'hanging_knee_raises',
      'knees_to_elbows',
      'toes_to_bar',
      'ring_knee_raises',
      'pbar_knee_raises',
      'pbar_leg_raises',
      'hanging_leg_raises',
      'ring_leg_raises'
    ],
    names: [
      'TOE THE LINE',
      'KNEES TO KNOW BASIS',
      'LEG UP',
      'LEG ROOM',
      'TOE-TAL CONTROL',
      'KNEE-DEEP',
      'UP TO HERE'
    ]
  },
  {
    kind: 'move',
    moves: ['bar_muscle_up', 'ring_muscle_up'],
    names: [
      'SHOWING OFF AGAIN',
      'OVER THE BAR',
      'MIND OVER MUSCLE',
      'UP AND OVER',
      'MUSCLING IN',
      'TRANSITION PERIOD'
    ]
  },
  {
    kind: 'move',
    moves: ['wall_balls'],
    names: [
      'OFF THE WALL',
      'TALKING TO A WALL',
      'HAVING A BALL',
      'PLAYING CATCH ALONE',
      'WALL OF FAME',
      'WRITING ON THE WALL'
    ]
  },
  {
    kind: 'move',
    moves: ['med_ball_twists', 'med_ball_situps', 'med_ball_cleans', 'med_ball_slams'],
    names: ['HAVING A BALL', 'DROPPED THE BALL', 'ON THE BALL', 'BALLPARK FIGURE', 'CURVEBALL']
  },
  {
    kind: 'move',
    moves: ['bike_erg_cal', 'bike_erg_meters'],
    names: [
      'BIKE TO NOWHERE',
      'WHEELY TIRED',
      'TOUR DE GARAGE',
      'VICIOUS CYCLE',
      'SPIN CYCLE',
      'STILL IN THE GARAGE'
    ]
  },
  {
    kind: 'move',
    moves: ['row_erg_cal', 'row_erg_meters'],
    names: [
      'NO WATER IN SIGHT',
      'ROW ROW ROW YOUR LATS',
      'UP THE CREEK',
      'OARSOME',
      'ALL OARS, NO SHORE',
      'DRY DOCK'
    ]
  },
  {
    kind: 'move',
    moves: ['ski_erg_cal', 'ski_erg_meters'],
    names: [
      'NO SNOW REQUIRED',
      'SKI YOU LATER',
      'SNOW WAY',
      'SLIPPERY SLOPE',
      'OFF PISTE',
      'WRONG SEASON'
    ]
  },
  {
    kind: 'move',
    moves: ['double_unders', 'single_unders'],
    names: [
      'SKIPPING CLASS',
      'LEARNING THE ROPES',
      'ROPED INTO THIS',
      'HOP, SKIP AND A HUFF',
      'SKIP TO THE END',
      'WHIP IT GOOD'
    ]
  },
  {
    kind: 'move',
    moves: ['run'],
    names: [
      'RUN OF THE MILL',
      'RUNNING COMMENTARY',
      'RUN IT BY ME',
      'RUNNING JOKE',
      'RUN-ON SENTENCE',
      'HOME RUN',
      'RUNNING LATE',
      'DRY RUN'
    ]
  },
  {
    kind: 'move',
    moves: ['l_sit', 'pbar_l_sit'],
    names: [
      'L OF A TIME',
      'TAKE THE L',
      'LEVITATION CLASS',
      'WHAT THE L',
      'L IS FOR LIFTOFF',
      'HOVER MODE'
    ]
  },
  {
    kind: 'move',
    moves: ['ring_support_hold', 'pbar_support_hold'],
    names: [
      'HOLD, PLEASE',
      'YOUR CALL IS ON HOLD',
      'EMOTIONAL SUPPORT HOLD',
      'HOLD THAT THOUGHT',
      'TECH SUPPORT'
    ]
  },
  {
    kind: 'pair',
    moves: ['bear_crawls'],
    with: [
      'bb_strict_press',
      'bb_push_press',
      'bb_push_jerk',
      'pullups',
      'chin_ups',
      'bar_hang',
      'active_bar_hang',
      'bb_bent_row',
      'bb_hang_power_clean',
      'ring_pullups',
      'bb_power_clean',
      'bb_sdhp',
      'bb_bulgarian_split_squats',
      'bb_front_squats',
      'bb_back_squat',
      'bb_overhead_squat',
      'bb_front_rack_lunges',
      'bb_deadlifts',
      'bb_rdl',
      'bb_rfe_rdl',
      'bb_good_morning',
      'bb_hip_thrust',
      'bb_thrusters',
      'bb_squat_snatch',
      'bb_squat_clean',
      'bb_clean_and_jerk',
      'bb_power_snatch'
    ],
    names: ['BAR CRAWL']
  },
  {
    kind: 'pair',
    moves: ['row_erg_cal', 'row_erg_meters'],
    with: ['run', 'burpees', 'bar_facing_burpees'],
    names: ['SURF AND TURF']
  },
  {
    kind: 'pair',
    moves: ['bar_hang', 'active_bar_hang'],
    with: ['run'],
    names: ['HANG UP AND RUN']
  },
  {
    kind: 'pair',
    moves: ['wall_sit', 'situps', 'med_ball_situps'],
    with: [
      'air_squats',
      'bulgarian_split_squats',
      'kb_bulgarian_split_squats',
      'db_bulgarian_split_squats',
      'bb_bulgarian_split_squats',
      'pistol_squats',
      'goblet_squats',
      'db_front_squats',
      'bb_front_squats',
      'cossack_squats',
      'jump_squats'
    ],
    names: ['SIT, STAY, SQUAT']
  },
  {
    kind: 'pair',
    moves: ['run'],
    with: [
      'kb_strict_press',
      'kb_push_press',
      'kb_push_jerk',
      'kb_bent_row',
      'kb_hang_power_clean',
      'kb_clean',
      'kb_sdhp',
      'kb_bulgarian_split_squats',
      'kb_overhead_squat',
      'kb_rack_lunges',
      'kb_deadlifts',
      'kb_rdl',
      'kb_rfe_rdl',
      'kb_swings',
      'kb_twists',
      'kb_farmers_carry',
      'kb_suitcase_carry',
      'kb_overhead_carry',
      'kb_thrusters',
      'kb_snatch',
      'kb_clean_and_jerk',
      'kb_turkish_getup'
    ],
    names: ['RUN FOR THE BELLS']
  },
  {
    kind: 'pair',
    moves: ['bike_erg_cal', 'row_erg_cal', 'run', 'row_erg_meters', 'bike_erg_meters'],
    with: [
      'bike_erg_cal',
      'row_erg_cal',
      'ski_erg_cal',
      'row_erg_meters',
      'ski_erg_meters',
      'bike_erg_meters'
    ],
    names: ['TRIATHLON-ISH']
  },
  {
    kind: 'pair',
    moves: [
      'pushups',
      'knee_pushups',
      'pike_pushups',
      'hand_release_pushups',
      'diamond_pushups',
      'ring_pushups',
      'pbar_pushups',
      'box_decline_pushups',
      'box_pike_pushups',
      'couch_pike_pushups'
    ],
    with: [
      'pullups',
      'ring_rows',
      'bar_inverted_rows',
      'table_rows',
      'doorway_towel_rows',
      'kb_bent_row',
      'db_renegade_row',
      'bb_bent_row',
      'ring_pullups',
      'db_plank_renegade_row'
    ],
    names: ['MIXED SIGNALS', 'PUSH-PULL PARTY']
  },
  {
    kind: 'pair',
    moves: [
      'air_squats',
      'bulgarian_split_squats',
      'kb_bulgarian_split_squats',
      'db_bulgarian_split_squats',
      'bb_bulgarian_split_squats',
      'pistol_squats',
      'goblet_squats',
      'db_front_squats',
      'bb_front_squats',
      'cossack_squats',
      'jump_squats'
    ],
    with: [
      'step_back_lunges',
      'walking_lunges',
      'jumping_lunges',
      'db_walking_lunges',
      'kb_rack_lunges',
      'bb_front_rack_lunges',
      'wall_sit',
      'box_jumps'
    ],
    names: ['STAIRS TOMORROW? NO.', 'LEG DAY IN DISGUISE']
  },
  {
    kind: 'pair',
    moves: ['plank_up_downs', 'burpees', 'athletic_up_downs', 'bar_facing_burpees'],
    with: [
      'jumping_lunges',
      'jumping_jacks',
      'box_jumps',
      'box_jump_overs',
      'jump_squats',
      'broad_jumps'
    ],
    names: ['TRAMPOLINE NOT INCLUDED']
  },
  {
    kind: 'pair',
    moves: [
      'kb_strict_press',
      'kb_push_press',
      'kb_push_jerk',
      'kb_bent_row',
      'kb_hang_power_clean',
      'kb_clean',
      'kb_sdhp',
      'kb_bulgarian_split_squats',
      'kb_overhead_squat',
      'kb_rack_lunges',
      'kb_deadlifts',
      'kb_rdl',
      'kb_rfe_rdl',
      'kb_swings',
      'kb_twists',
      'kb_farmers_carry',
      'kb_suitcase_carry',
      'kb_overhead_carry',
      'kb_thrusters',
      'kb_snatch',
      'kb_clean_and_jerk',
      'kb_turkish_getup'
    ],
    with: ['pullups', 'chin_ups', 'ring_pullups'],
    names: ['BELLS AND PULLEYS']
  },
  {
    kind: 'pair',
    moves: ['couch_pike_pushups', 'couch_dips'],
    with: [
      'db_plank_renegade_row',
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
      'db_walking_lunges',
      'kb_rack_lunges',
      'bb_front_rack_lunges',
      'cossack_squats',
      'knee_plank',
      'plank',
      'straight_arm_plank',
      'side_plank',
      'plank_shoulder_taps',
      'plank_up_downs',
      'jumping_jacks',
      'jump_squats'
    ],
    names: ['THE SHOW CAN WAIT']
  },
  {
    kind: 'pair',
    moves: [
      'kb_hang_power_clean',
      'db_hang_power_clean',
      'bb_hang_power_clean',
      'kb_clean',
      'db_power_clean',
      'bb_power_clean',
      'bb_squat_clean',
      'med_ball_cleans'
    ],
    with: ['bike_erg_cal', 'run', 'bike_erg_meters'],
    names: ['CLEAN GETAWAY CAR']
  },
  { kind: 'move', moves: ['hand_release_pushups'], names: ['LOOK MA, NO HANDS', 'HANDS OFF'] },
  {
    kind: 'move',
    moves: ['diamond_pushups'],
    names: ['DIAMOND IN THE ROUGH', 'UNPOLISHED DIAMOND']
  },
  {
    kind: 'move',
    moves: ['box_decline_pushups', 'bench_decline_pushups'],
    names: ['POLITELY DECLINED', 'STEADY DECLINE']
  },
  {
    kind: 'move',
    moves: ['knee_pushups', 'knee_plank'],
    names: ["THE BEE'S KNEES", 'ON BENDED KNEE']
  },
  { kind: 'move', moves: ['wall_walks'], names: ['SPIDER PRACTICE', 'IF WALLS COULD WALK'] },
  {
    kind: 'move',
    moves: ['db_front_squats', 'bb_front_squats'],
    names: ['FRONT PAGE NEWS', 'UP FRONT']
  },
  { kind: 'move', moves: ['bb_back_squat'], names: ['BACK TO THE RACK', 'HEAVY SITTING'] },
  {
    kind: 'move',
    moves: ['bb_overhead_squat', 'db_overhead_squat', 'kb_overhead_squat'],
    names: ['HIGH AND LOW', 'RAISE THE ROOF']
  },
  { kind: 'move', moves: ['walking_lunges', 'db_walking_lunges'], names: ['LUNGE TO GO'] },
  { kind: 'move', moves: ['step_back_lunges'], names: ['TWO STEPS BACK'] },
  {
    kind: 'move',
    moves: ['broad_jumps'],
    names: ['LEAPS AND BOUNDS', 'KANGAROO COURT', 'FROG MODE']
  },
  {
    kind: 'move',
    moves: ['box_step_ups', 'db_step_ups'],
    names: ['STAIRWAY TO NOWHERE', 'NEXT STEPS']
  },
  {
    kind: 'move',
    moves: ['box_jump_overs', 'burpee_box_jump_overs'],
    names: ['GET OVER IT', 'OVER AND OVER']
  },
  { kind: 'move', moves: ['v_ups'], names: ['V FOR VICTORY'] },
  { kind: 'move', moves: ['tuck_ups'], names: ['TUCKED IN'] },
  { kind: 'move', moves: ['side_plank'], names: ['PICK A SIDE', 'SIDE EFFECTS'] },
  { kind: 'move', moves: ['plank_shoulder_taps'], names: ['WHO TAPPED ME?', 'ON TAP'] },
  { kind: 'move', moves: ['plank_up_downs'], names: ['MAKE UP YOUR MIND'] },
  {
    kind: 'move',
    moves: ['burpees', 'bar_facing_burpees'],
    names: ['BURPEES OF JOY', 'PARDON MY BURPEES']
  },
  { kind: 'move', moves: ['bar_facing_burpees'], names: ['BAR EXAM'] },
  {
    kind: 'move',
    moves: ['db_farmers_carry', 'kb_farmers_carry'],
    names: ["FARMER'S MARKET", 'E-I-E-I-OH NO']
  },
  {
    kind: 'move',
    moves: ['kb_suitcase_carry', 'db_suitcase_carry'],
    names: ['LOST LUGGAGE', 'RUNNING TO GATE 42']
  },
  {
    kind: 'move',
    moves: ['kb_overhead_carry', 'db_overhead_carry'],
    names: ['OVERHEAD BIN FULL', 'WAITER, ONE BELL']
  },
  { kind: 'move', moves: ['bb_squat_clean'], names: ['DEEP CLEAN'] },
  {
    kind: 'move',
    moves: [
      'kb_push_jerk',
      'db_push_jerk',
      'bb_push_jerk',
      'bb_clean_and_jerk',
      'db_clean_and_jerk',
      'kb_clean_and_jerk'
    ],
    names: ['KNEE-JERK REACTION']
  },
  {
    kind: 'move',
    moves: ['kb_rdl', 'db_rdl', 'bb_rdl', 'rfe_rdl', 'kb_rfe_rdl', 'db_rfe_rdl', 'bb_rfe_rdl'],
    names: ['WHEN IN ROMANIA', 'ROMANIAN HOLIDAY']
  },
  { kind: 'move', moves: ['kb_sdhp', 'bb_sdhp'], names: ['HIGH PULL, LOW DRAMA'] },
  { kind: 'move', moves: ['db_plank_renegade_row'], names: ['ROW-DEO', 'OUTLAW COUNTRY'] },
  { kind: 'move', moves: ['devil_press'], names: ['DEVIL WEARS DUMBBELLS', 'DEVIL MAY CARE'] },
  { kind: 'move', moves: ['man_makers'], names: ['MANUAL LABOR', 'SOME ASSEMBLY REQUIRED'] },
  { kind: 'move', moves: ['chin_ups'], names: ['TAKE IT ON THE CHIN', 'CHIN CHIN'] },
  { kind: 'move', moves: ['chest_to_bar'], names: ['CLOSE TO THE CHEST', 'TREASURE CHEST'] },
  { kind: 'move', moves: ['toes_to_bar'], names: ['TIC TAC TOES'] },
  { kind: 'move', moves: ['knees_to_elbows'], names: ['ELBOW ROOM', 'KNEE, MEET ELBOW'] },
  {
    kind: 'move',
    moves: ['med_ball_slams'],
    names: ['SLAM POETRY', 'GRAND SLAM', 'ANGER MANAGEMENT']
  },
  { kind: 'move', moves: ['double_unders'], names: ['DOUBLE OR NOTHING'] },
  {
    kind: 'pair',
    moves: ['db_farmers_carry', 'kb_farmers_carry'],
    with: ['bear_crawls'],
    names: ['ANIMAL FARM']
  },
  {
    kind: 'pair',
    moves: ['jumping_jacks'],
    with: [
      'box_decline_pushups',
      'box_pike_pushups',
      'box_dips',
      'box_jumps',
      'box_step_ups',
      'box_jump_overs'
    ],
    names: ['JACK IN THE BOX']
  },
  {
    kind: 'pair',
    moves: ['kb_thrusters', 'db_thrusters', 'bb_thrusters'],
    with: ['pullups', 'chin_ups', 'ring_pullups'],
    names: ['TO BE FRANK']
  },
  {
    kind: 'pair',
    moves: ['kb_swings'],
    with: ['pullups', 'chin_ups', 'bar_hang', 'active_bar_hang', 'ring_pullups'],
    names: ['MONKEY BUSINESS']
  },
  {
    kind: 'pair',
    moves: ['situps', 'v_ups', 'tuck_ups', 'hollow_hold', 'hollow_rocks', 'med_ball_situps'],
    with: [
      'knee_plank',
      'plank',
      'straight_arm_plank',
      'side_plank',
      'twists',
      'med_ball_twists',
      'kb_twists',
      'db_twists'
    ],
    names: ['CORE BLIMEY']
  },
  {
    kind: 'pair',
    moves: ['double_unders', 'single_unders'],
    with: [
      'med_ball_twists',
      'med_ball_situps',
      'jumping_jacks',
      'wall_balls',
      'med_ball_cleans',
      'med_ball_slams'
    ],
    names: ['RECESS', 'PLAYGROUND RULES']
  },
  {
    kind: 'pair',
    moves: ['row_erg_cal', 'row_erg_meters'],
    with: ['ski_erg_cal', 'ski_erg_meters'],
    names: ['SHIP TO SLOPE']
  },
  {
    kind: 'pair',
    moves: ['bar_hang', 'active_bar_hang'],
    with: [
      'kb_deadlifts',
      'db_deadlifts',
      'bb_deadlifts',
      'kb_rdl',
      'db_rdl',
      'bb_rdl',
      'rfe_rdl',
      'kb_rfe_rdl',
      'db_rfe_rdl',
      'bb_rfe_rdl'
    ],
    names: ['DEAD ENDS']
  },
  {
    kind: 'pair',
    moves: ['run'],
    with: ['plank_up_downs', 'burpees', 'athletic_up_downs', 'bar_facing_burpees'],
    names: ['RUN, FLOP, REPEAT']
  },
  {
    kind: 'pair',
    moves: ['bike_erg_cal', 'row_erg_cal', 'row_erg_meters', 'bike_erg_meters'],
    with: [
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
      'db_walking_lunges',
      'kb_rack_lunges',
      'bb_front_rack_lunges',
      'cossack_squats',
      'jump_squats'
    ],
    names: ['QUADS HAVE QUESTIONS']
  },
  { kind: 'move', moves: ['bar_inverted_rows'], names: ['LIMBO CHAMPION', 'LOW BAR, HIGH HOPES'] },
  {
    kind: 'move',
    moves: [
      'bb_bench_press',
      'db_bench_press',
      'db_bench_row',
      'incline_pushups',
      'bench_decline_pushups',
      'bench_dips',
      'bench_hip_thrusts'
    ],
    names: [
      'OFF THE BENCH',
      'BENCH WARMER',
      'BENCH MEETING',
      'ORDER IN THE COURT',
      'PIGEONS NOT INCLUDED'
    ]
  },
  {
    kind: 'move',
    moves: [
      'bb_bench_press',
      'db_bench_press',
      'bb_floor_press',
      'db_floor_press',
      'kb_floor_press'
    ],
    names: [
      'PRESSED FOR TIME',
      'LYING DOWN ON THE JOB',
      'PRESSING MATTERS',
      'FREE PRESS',
      'STOP THE PRESSES',
      'PRESS ANY KEY',
      'HOT OFF THE PRESS',
      'FULL COURT PRESS'
    ]
  },
  {
    kind: 'move',
    moves: ['shuttle_runs'],
    names: [
      'SHUTTLE SERVICE',
      'SPACE SHUTTLE',
      'BACK AND FORTH',
      'AIRPORT SHUTTLE',
      'THERE AND BACK AGAIN',
      'U-TURN AHEAD'
    ]
  },
  {
    kind: 'move',
    moves: ['skater_hops'],
    names: [
      'SKATING BY',
      'THIN ICE',
      'ICE TO MEET YOU',
      'ZAMBONI BREAK',
      'NO RINK REQUIRED',
      'HALF-PIPE DREAM'
    ]
  },
  {
    kind: 'move',
    moves: ['dead_bugs'],
    names: [
      'FEATURE, NOT A BUG',
      'BUG REPORT',
      'DEBUG MODE',
      'SNUG AS A BUG',
      "WHAT'S BUGGING YOU?",
      'BUG FIXES INCLUDED'
    ]
  },
  { kind: 'move', moves: ['lateral_lunges'], names: ['LATERAL THINKING'] },
  { kind: 'move', moves: ['handstand_hold'], names: ['HANDS DOWN', 'WALLFLOWER'] },
  { kind: 'move', moves: ['db_step_ups'], names: ['STEP UP YOUR GAME', 'STAIRWAY TO HEAVY'] },
  {
    kind: 'move',
    moves: ['burpee_box_jump_overs'],
    names: ['UP, OVER AND OUT', 'SPECIAL DELIVERY']
  },
  { kind: 'move', moves: ['single_leg_bridges'], names: ['ONE-LANE BRIDGE'] }
]);
