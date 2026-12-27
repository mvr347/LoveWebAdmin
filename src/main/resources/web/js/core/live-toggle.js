// "Обновляется" indicator with an on/off switch, shared by every auto-refreshing view.
const paused = new Set();

export const isPaused = (key) => paused.has(key);

const text = (on) => (on ? "Обновляется" : "Остановлено");

export function liveToggle(key) {
  const on = !paused.has(key);
  return `<label class="live-toggle${on ? "" : " is-paused"}"><span class="live-beacon-dot"></span><span class="live-toggle-text" role="status">${text(on)}</span><input type="checkbox" class="toggle-switch-input" data-live-toggle="${key}" aria-label="Автообновление"${on ? " checked" : ""}><span class="toggle-switch"></span></label>`;
}

document.addEventListener("change", (event) => {
  const input = event.target.closest?.("[data-live-toggle]");
  if (!input) return;
  if (input.checked) paused.delete(input.dataset.liveToggle);
  else paused.add(input.dataset.liveToggle);
  const label = input.closest(".live-toggle");
  label.classList.toggle("is-paused", !input.checked);
  label.querySelector(".live-toggle-text").textContent = text(input.checked);
});
