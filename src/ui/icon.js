import { html } from 'lit-html';
import { unsafeSVG } from 'lit-html/directives/unsafe-svg.js';
import {
  ArrowDown,
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  GitMerge,
  Image,
  Link,
  RefreshCw,
  Repeat,
  Share2,
  X
} from 'lucide';
import { escapeHtml } from './html.js';

// Icons that lit templates may use. Add an entry here (kebab-case name, as in
// `data-lucide`) before using a new icon in a template.
const ICON_NODES = {
  'arrow-down': ArrowDown,
  'arrow-left-right': ArrowLeftRight,
  check: Check,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevrons-up-down': ChevronsUpDown,
  copy: Copy,
  download: Download,
  eye: Eye,
  'eye-off': EyeOff,
  'file-text': FileText,
  'git-merge': GitMerge,
  image: Image,
  link: Link,
  'refresh-cw': RefreshCw,
  repeat: Repeat,
  'share-2': Share2,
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
