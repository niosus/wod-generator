import { html } from 'lit-html';
import { unsafeSVG } from 'lit-html/directives/unsafe-svg.js';
import {
  ArrowDown,
  ArrowLeftRight,
  Bike,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Copy,
  Download,
  Dumbbell,
  FileText,
  Footprints,
  GitMerge,
  Image,
  Link,
  MountainSnow,
  PersonStanding,
  RefreshCw,
  Repeat,
  Share2,
  Target,
  Undo2,
  Waves,
  X
} from 'lucide';
import { escapeHtml } from './html.js';

// Icons that lit templates may use. Add an entry here (kebab-case name, as in
// `data-lucide`) before using a new icon in a template.
const ICON_NODES = {
  // Gear that lucide doesn't have, drawn with the same line.
  barbell: [
    ['path', { d: 'M7 5v14' }],
    ['path', { d: 'M17 5v14' }],
    ['path', { d: 'M3.5 8.5v7' }],
    ['path', { d: 'M20.5 8.5v7' }],
    ['path', { d: 'M7 12h10' }]
  ],
  bench: [
    ['rect', { x: '2', y: '8', width: '20', height: '4', rx: '1.5' }],
    ['path', { d: 'M6 12v7' }],
    ['path', { d: 'M18 12v7' }],
    ['path', { d: 'M4 19h4' }],
    ['path', { d: 'M16 19h4' }]
  ],
  'dip-bars': [
    ['path', { d: 'M8 5h14' }],
    ['path', { d: 'M20 5v11' }],
    ['path', { d: 'M2 10h14' }],
    ['path', { d: 'M4 10v10' }],
    ['path', { d: 'M14 10v10' }]
  ],
  'gym-rings': [
    ['path', { d: 'M7 2v10' }],
    ['path', { d: 'M17 2v10' }],
    ['circle', { cx: '7', cy: '16', r: '4' }],
    ['circle', { cx: '17', cy: '16', r: '4' }]
  ],
  'jump-rope': [
    ['rect', { x: '3.5', y: '2', width: '4', height: '7', rx: '1.5' }],
    ['rect', { x: '16.5', y: '2', width: '4', height: '7', rx: '1.5' }],
    ['path', { d: 'M5.5 9v5.5a6.5 6.5 0 0 0 13 0V9' }]
  ],
  kettlebell: [
    ['path', { d: 'M8 9 6.8 5A1.55 1.55 0 0 1 8.3 3h7.4a1.55 1.55 0 0 1 1.5 2L16 9' }],
    ['circle', { cx: '12', cy: '14.5', r: '6.75' }]
  ],
  'pullup-bar': [
    ['path', { d: 'M2 5h20' }],
    ['path', { d: 'M5 5v16' }],
    ['path', { d: 'M19 5v16' }],
    ['path', { d: 'M9 3.5v3' }],
    ['path', { d: 'M15 3.5v3' }]
  ],
  'arrow-down': ArrowDown,
  'arrow-left-right': ArrowLeftRight,
  bike: Bike,
  box: Box,
  check: Check,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevrons-up-down': ChevronsUpDown,
  copy: Copy,
  download: Download,
  dumbbell: Dumbbell,
  'file-text': FileText,
  footprints: Footprints,
  'git-merge': GitMerge,
  image: Image,
  link: Link,
  'mountain-snow': MountainSnow,
  'person-standing': PersonStanding,
  'refresh-cw': RefreshCw,
  repeat: Repeat,
  'share-2': Share2,
  target: Target,
  'undo-2': Undo2,
  waves: Waves,
  x: X
};

const childMarkupCache = new Map();

// The icon's child elements as SVG markup. Built only from lucide's static icon
// data (never from app or user data), so it is safe to hand to unsafeSVG.
function childMarkup(name) {
  let markup = childMarkupCache.get(name);
  if (markup === undefined) {
    const node = ICON_NODES[name];
    if (!node) throw new Error(`icon(): unknown icon "${name}"; add it to ICON_NODES`);
    markup = node
      .map(([tag, attrs]) => {
        const attrText = Object.entries(attrs)
          .map(([key, value]) => `${key}="${escapeHtml(value)}"`)
          .join(' ');
        return `<${tag} ${attrText}></${tag}>`;
      })
      .join('');
    childMarkupCache.set(name, markup);
  }
  return markup;
}

/**
 * A lucide icon as an inline SVG lit template, with the same attributes
 * `lucide.createIcons()` produces for `<i data-lucide="name" class="...">`.
 *
 * Use this inside lit templates instead of `<i data-lucide>`: createIcons()
 * replaces those elements in place, which breaks lit's markers on the next render.
 */
export function icon(name, className = '') {
  return html`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-lucide=${name} aria-hidden="true" class=${className ? `lucide lucide-${name} ${className}` : `lucide lucide-${name}`}>${unsafeSVG(childMarkup(name))}</svg>`;
}
