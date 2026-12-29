// One movement row of the workout card: the button that opens the details, the line below it
// (the minute of an EMOM, "Too hard?", "No gear?" and Undo), and the options that answer the
// open question. Which row is open, and how it moves, is in workout-card.js.
import { html, nothing } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import { repeat } from 'lit-html/directives/repeat.js';
import { EQUIPMENT_CATALOG, gearNames, gearOf } from '../data/index.js';
import { icon } from './icon.js';
import {
  gearInSentence,
  minuteLabel,
  repsAndSides,
  unnamedGear,
  withoutInterval
} from './labels.js';
import { rolling } from './rolling-number.js';
import { nameTemplate } from './wrapping.js';

/** @typedef {'scale' | 'gear'} Question */
/** @typedef {{ movement: object, text: string, repVal?: unknown }} Option */
/** @typedef {{ question: Question, options: Option[], leaving?: boolean }} OpenOptions
 *   `leaving`: the row closes over them, so they are only to be seen */

const swapsOf = (item) => {
  if (!item.isOptionalGear && !item.isMissingGear) return [];
  if (item.alternativeOptions?.length > 0) return item.alternativeOptions;
  return item.alternative ? [item.alternative] : [];
};

/**
 * What can be picked as an answer. Empty when the row doesn't ask that question.
 * @param {object} item
 * @param {Question} question
 * @returns {Option[]}
 */
export const optionsOf = (item, question) =>
  question === 'gear' ? swapsOf(item) : item.scaleDown ? [item.scaleDown] : [];

/** The gear a row's swaps are for: of a bench press, maybe only the bench. */
const missingGearName = ({ movement, uncertainGear }) => {
  const uncertain = uncertainGear?.length > 0;
  const names = (uncertain ? uncertainGear : gearOf(movement))
    .map((id) => EQUIPMENT_CATALOG.find((gear) => gear.id === id))
    .filter(Boolean)
    .map(gearInSentence);
  return names.join(uncertain ? ' or ' : ' + ') || 'gear';
};

/** The questions of a row, in order. The tone is also said by the icon and the words. */
function questionsOf(item) {
  const questions = [
    { id: 'scale', text: 'Too hard?', icon: 'arrow-down', tone: 'green' },
    {
      id: 'gear',
      text: 'No gear?',
      // Which gear, for those who don't see the row around it.
      label: `No gear? Swap ${missingGearName(item)}`,
      icon: 'repeat',
      tone: item.isMissingGear ? 'rose' : 'orange'
    }
  ];
  return questions.filter(({ id }) => optionsOf(item, id).length > 0);
}

const panelId = (index) => `wodRowOptions${index}`;

const pillTemplate = ({ text, icon: iconName }) => html`<span>${icon(iconName)}${text}</span>`;

const questionTemplate = (question, index, isOpen) => html`<button
      type="button"
      class="wod-ask"
      data-ask=${question.id}
      data-ask-index=${index}
      data-tone=${question.tone}
      aria-label=${question.label ?? nothing}
      aria-expanded=${isOpen ? 'true' : 'false'}
      aria-controls=${panelId(index)}
    >${pillTemplate(question)}</button>`;

const undoTemplate = (index) => html`<button
      type="button"
      class="wod-ask"
      data-undo-swap=${index}
      data-tone="neutral"
      aria-label="Undo swap"
    >${pillTemplate({ text: '', icon: 'undo-2' })}</button>`;

function optionTemplate({ movement, text }, index, question) {
  const label = withoutInterval(text);
  const gear = movement?.equipment === 'bodyweight' ? 'No gear' : movement && gearNames(movement);
  return html`<button
      type="button"
      class="wod-option"
      data-scale-item-index=${question === 'scale' ? index : nothing}
      data-swap-item-index=${question === 'gear' ? index : nothing}
      data-swap-mov-id=${question === 'gear' ? movement?.id : nothing}
      title="Swap to ${label}"
    >
      ${
        movement?.poseType
          ? html`<span class="wod-figure"><canvas data-choice-pose=${movement.poseType} width="48" height="48"></canvas></span>`
          : nothing
      }
      <span class="wod-option-text">
        <span data-wod-option-text class="wod-option-name">${nameTemplate(label)}</span>
        ${gear ? html`<span class="wod-option-gear">${gear}</span>` : nothing}
      </span>
      <span class="wod-option-use" aria-hidden="true">Use</span>
    </button>`;
}

/**
 * The options of the open question. The element is always there, for `aria-controls`.
 * @param {object} item
 * @param {number} index
 * @param {OpenOptions | null} open
 */
export function rowOptionsTemplate(item, index, open) {
  const label = questionsOf(item).find(({ id }) => id === open?.question)?.text;
  return html`<div
      id=${panelId(index)}
      class="wod-options"
      role="group"
      aria-label=${label ?? nothing}
      ?hidden=${!open}
      ?inert=${Boolean(open?.leaving)}
    >${
      open
        ? keyed(
            open.question,
            open.options.map((option) => optionTemplate(option, index, open.question))
          )
        : nothing
    }</div>`;
}

/** Figure, reps, name and what else to know about the movement. */
function movementTemplate(item) {
  const mov = item.movement;
  const { total, perSide } = repsAndSides(item.repsDisplay);
  const gear = unnamedGear(mov);
  return html`
        <span class="wod-figure"><canvas data-ik-pose=${mov.poseType} width="56" height="56"></canvas></span>
        <span class="wod-row-text">
          <span class="wod-row-name">${
            total ? html`<b data-wod-reps-badge ${rolling(total)}></b> ` : nothing
          }<span data-wod-prescription-text>${nameTemplate(withoutInterval(item.prescriptionText))}</span></span>
          <span data-wod-row-meta class="wod-row-meta">
            ${
              item.loadBadge
                ? html`<span data-wod-load-badge class="wod-row-key">${item.loadBadge}</span>`
                : nothing
            }
            ${perSide ? html`<span data-wod-per-side ${rolling(perSide)}></span>` : nothing}
            ${mov.difficulty === 'hard' ? html`<small class="wod-row-key">Rx+</small>` : nothing}
            ${gear ? html`<small>${gear}</small>` : nothing}
            ${item.isMissingGear ? html`<small class="wod-row-missing">Not in your gear</small>` : nothing}
          </span>
        </span>`;
}

/** The line below the movement: its minute and the buttons. */
function footTemplate(item, index, isOpen, undo) {
  const minute = minuteLabel(item.emomMinuteBadge);
  const questions = questionsOf(item);
  const hasButtons = undo || questions.length > 0;
  if (!minute && !hasButtons) return nothing;
  return html`<div class="wod-row-foot">
          ${minute ? html`<span data-wod-emom-badge class="wod-minute">${minute}</span>` : nothing}
          ${
            hasButtons
              ? html`<div class="wod-row-asks">
            ${repeat(
              questions,
              ({ id }) => id,
              (question) => questionTemplate(question, index, isOpen(question.id))
            )}
            ${undo ? undoTemplate(index) : nothing}
          </div>`
              : nothing
          }
        </div>`;
}

/**
 * One movement row.
 * @param {object} item
 * @param {number} index
 * @param {object} [opts]
 * @param {OpenOptions | null} [opts.open] the question that is open, with its options
 * @param {boolean} [opts.undo] the row was changed
 */
export function wodRowTemplate(item, index, opts = {}) {
  const { open = null, undo = false } = opts;
  const isOpen = (id) => open?.question === id && !open.leaving;
  return html`
      <div data-wod-row-index=${index} class="wod-row">
        <div class="wod-row-main"><button
          type="button"
          class="wod-row-open"
          data-demo-mov=${item.movement.id}
          data-wod-row=${index}
          aria-haspopup="dialog"
        >
          ${keyed(item.movement.id, movementTemplate(item))}
          ${icon('chevron-right', 'wod-row-chevron')}
        </button>
        ${footTemplate(item, index, isOpen, undo)}</div>
        ${rowOptionsTemplate(item, index, open)}
      </div>
    `;
}

export const emptyListTemplate = () => html`
        <p class="wod-rows-empty">
          No movements are turned on. <button type="button" data-open-adv-from-empty class="touch-target press">Choose equipment</button>
        </p>
      `;
