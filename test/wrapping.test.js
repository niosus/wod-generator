// Where the workout's texts may break into lines (src/ui/wrapping.js).
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rollMany } from './helpers/structure.js';

const core = await import('../src/core/index.js');
const { partsOfLine, partsOfName } = await import('../src/ui/wrapping.js');
const { prescriptionLine } = await import('../src/ui/labels.js');

const marked = (parts) => parts.map(({ text, keep }) => (keep ? `[${text}]` : text)).join(' ');
const joined = (parts) => parts.map(({ text }) => text).join(' ');

test('a name keeps what is in brackets and hyphenated words in one piece', () => {
  for (const [name, parts] of [
    ['Run (Outdoor / Treadmill)', 'Run [(Outdoor / Treadmill)]'],
    ['Alternating Step-Forward Lunges', 'Alternating [Step-Forward] Lunges'],
    [
      'Bulgarian Split Squats (Rear-Foot Elevated)',
      'Bulgarian Split Squats [(Rear-Foot Elevated)]'
    ],
    ['Burpees', 'Burpees']
  ]) {
    assert.equal(marked(partsOfName(name)), parts);
  }
});

test('the line under the title breaks between its phrases', () => {
  for (const [line, parts] of [
    ['EMOM, Rotate 1 Movement/Min (6 Rounds)', '[EMOM,] [Rotate 1 Movement/Min] [(6 Rounds)]'],
    // Too long for one piece.
    [
      'For Time (Complete All Reps Before Moving On)',
      '[For Time] (Complete All Reps Before Moving On)'
    ],
    // The comma in the brackets ends no phrase.
    [
      'For Time (Pull-Ups, Push-Ups & Squats as 20 Rounds), Hero benchmark',
      '[For Time] [(Pull-Ups,] [Push-Ups] & Squats as 20 Rounds), [Hero benchmark]'
    ]
  ]) {
    assert.equal(marked(partsOfLine(line)), parts);
  }
});

test('nothing of a text is lost', () => {
  const { CLASSICAL_BENCHMARKS, MOVEMENTS_DB, WorkoutGenerator } = core;
  const wods = [
    ...rollMany(core, 'full', 200, 5),
    ...CLASSICAL_BENCHMARKS.map((b) => WorkoutGenerator.formatBenchmarkWod(b))
  ];
  for (const line of wods.map(prescriptionLine)) assert.equal(joined(partsOfLine(line)), line);
  const odd = ['', ' a  b ', '(', ') (a', '<img src=x onerror=alert(1)>'];
  for (const name of [...MOVEMENTS_DB.map((m) => m.name), ...odd]) {
    assert.equal(joined(partsOfName(name)), name);
  }
});
