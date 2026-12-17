import { html } from 'lit-html';
import { unsafeSVG } from 'lit-html/directives/unsafe-svg.js';
import {
  Activity,
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Bike,
  Box,
  ChevronRight,
  CircleDot,
  Clock,
  Dumbbell,
  Flame,
  Footprints,
  GitMerge,
  GripHorizontal,
  GripVertical,
  Repeat,
  Target,
  TrendingDown,
  UserCheck,
  Waves,
  Wind,
  X
} from 'lucide';
import { escapeHtml } from './html.js';

// Icons that lit templates may use. Add an entry here (kebab-case name, as in
// `data-lucide`) before using a new icon in a template.
const ICON_NODES = {
  activity: Activity,
  'arrow-down': ArrowDown,
  'arrow-left-right': ArrowLeftRight,
  'arrow-right': ArrowRight,
  'arrow-up': ArrowUp,
  bike: Bike,
  box: Box,
  'chevron-right': ChevronRight,
  'circle-dot': CircleDot,
  clock: Clock,
  dumbbell: Dumbbell,
  flame: Flame,
  footprints: Footprints,
  'git-merge': GitMerge,
  'grip-horizontal': GripHorizontal,
  'grip-vertical': GripVertical,
  repeat: Repeat,
  target: Target,
  'trending-down': TrendingDown,
  'user-check': UserCheck,
  waves: Waves,
  wind: Wind,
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
