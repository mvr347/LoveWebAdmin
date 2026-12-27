// The previous screen stays visible until the next one is ready, then both cross-fade once.
// Without this every section was wiped to a skeleton and popped in, which read as a jerk.
const HOLD_MS = 2500; // a slow server must not freeze the panel: after this the new screen is shown as it is
let holding = false;
let waiting = null; // the swap whose screen the browser has not started to draw yet

export function swapContent(update) {
  // The browser starts the callback a frame later. A second navigation in that frame (a double "back")
  // must replace the first one, or the older screen is drawn over the newer one.
  if (waiting) {
    waiting.update = update;
    const shared = waiting;
    return shared.done.then(() => shared.result);
  }
  const swap = { update };
  const run = () => (swap.result = Promise.resolve().then(swap.update));
  // A nested start would abort the outer transition and reveal the half-built screen.
  if (holding || !document.startViewTransition) return run();
  holding = true;
  waiting = swap;
  const transition = document.startViewTransition(() => {
    waiting = null;
    let timer;
    return Promise.race([
      run().catch(() => {}),
      new Promise((resolve) => (timer = setTimeout(resolve, HOLD_MS))),
    ]).finally(() => {
      clearTimeout(timer);
      holding = false;
    });
  });
  transition.ready.catch(() => {});
  transition.finished.catch(() => {});
  swap.done = transition.updateCallbackDone;
  return swap.done.then(() => swap.result);
}

/** Rewrites the element only when the markup changed, so live lists do not flash on every poll. */
export function setMarkup(element, html) {
  if (element.lwaMarkup === html && element.lwaNode === element.firstChild) return false;
  element.innerHTML = html;
  element.lwaMarkup = html;
  element.lwaNode = element.firstChild;
  return true;
}
