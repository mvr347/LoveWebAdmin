/** Debounced search fields. Columns are fixed: the panel does not offer to hide them. */
export function installTableControls() {
  const timers = new WeakMap();
  document.addEventListener(
    "input",
    (event) => {
      const input = event.target;
      if (
        !event.isTrusted ||
        input.tagName !== "INPUT" ||
        !/search/i.test(input.id)
      )
        return;
      event.stopImmediatePropagation();
      clearTimeout(timers.get(input));
      timers.set(
        input,
        setTimeout(() => {
          if (input.isConnected)
            input.dispatchEvent(new Event("input", { bubbles: true }));
        }, 250),
      );
    },
    true,
  );
}
