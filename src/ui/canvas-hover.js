// Hover on a movement card (workout rows, the matrix, progression ladders, the
// timer focus area) animates that card's stick figure. One delegated listener
// pair per container; touch is ignored.
import { BiomechanicalStickAnimator } from '../core/index.js';

let hoverBound = false;

export function bindCanvasHoverDelegation() {
  if (typeof document === 'undefined' || hoverBound) return;
  hoverBound = true;

  let activeCard = null;
  const clearActiveHover = () => {
    if (!activeCard) return;
    activeCard = null;
    BiomechanicalStickAnimator.setHoveredCanvas(null);
  };

  const findHoverCard = (el) => {
    if (!el || typeof el.closest !== 'function') return null;
    const card =
      el.closest(
        '[data-wod-row-index], [data-mov-card], [data-preview-ladder-mov], #timerFocusMovementsArea'
      ) || el.closest('[data-demo-mov]');
    if (!card) return null;
    const canvas = card.querySelector('canvas');
    if (!canvas || canvas.id === 'demoModalCanvas') return null;
    return { card, canvas };
  };

  const onOver = (e) => {
    if (e.pointerType === 'touch') return;
    if (activeCard && activeCard.contains(e.target)) return;
    const hit = findHoverCard(e.target);
    if (hit) {
      activeCard = hit.card;
      BiomechanicalStickAnimator.setHoveredCanvas(hit.canvas);
    } else {
      clearActiveHover();
    }
  };

  const onOut = (e) => {
    if (e.pointerType === 'touch' || !activeCard) return;
    if (e.relatedTarget && activeCard.contains(e.relatedTarget)) return;
    clearActiveHover();
  };

  const containerIds = [
    'wodMovementsList',
    'movementAnimatedGrid',
    'demoModalProgressionSteps',
    'scaleLaddersContainer',
    'timerFocusMovementsArea'
  ];
  for (const id of containerIds) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.addEventListener('pointerover', onOver, { passive: true });
    el.addEventListener('pointerout', onOut, { passive: true });
    el.addEventListener('pointerleave', clearActiveHover, { passive: true });
  }
}
