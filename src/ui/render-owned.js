// Containers in index.html that lit takes over may start with static
// placeholder markup. lit's render() appends after existing children, so the
// first render into such a container clears it; later renders are plain
// render() calls into the container lit then owns.
import { render } from 'lit-html';

const owned = new WeakSet();

/**
 * render(template, container), dropping the container's static children the
 * first time.
 * @param {unknown} template
 * @param {HTMLElement} container
 */
export function renderOwned(template, container) {
  if (!owned.has(container)) {
    container.replaceChildren();
    owned.add(container);
  }
  render(template, container);
}
