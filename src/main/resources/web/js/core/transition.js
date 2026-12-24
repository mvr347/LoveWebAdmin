// The previous screen stays visible until the next one is ready, then both cross-fade once.
// Without this every section was wiped to a skeleton and popped in, which read as a jerk.
const HOLD_MS = 2500; // a slow server must not freeze the panel: after this the new screen is shown as it is
let holding = false;

export function swapContent(update) {
  let result;
  const run = () => (result = Promise.resolve().then(update));
  // A nested start would abort the outer transition and reveal the half-built screen.
  if (holding || !document.startViewTransition) return run();
  holding = true;
  const transition = document.startViewTransition(() => {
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
  return transition.updateCallbackDone.then(() => result);
}

/** Rewrites the element only when the markup changed, so live lists do not flash on every poll. */
export function setMarkup(element, html) {
  if (element.lwaMarkup === html && element.lwaNode === element.firstChild) return false;
  element.innerHTML = html;
  element.lwaMarkup = html;
  element.lwaNode = element.firstChild;
  return true;
}
