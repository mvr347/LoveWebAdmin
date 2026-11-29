import { api, attachPlayerAutocomplete, esc, hasPerm, renderSvgIcon } from "./ui.js";
import { confirmDialog } from "../core/dialogs.js";

// Game access is independent of panel roles. Never fetch a list without its explicit permission.
export async function renderGameAccess(container) {
  const sections = [
    [
      "whitelist",
      "Белый список",
      "Включённый белый список разрешает вход на сервер только добавленным игрокам.",
      "MANAGE_WHITELIST",
    ],
    [
      "ops",
      "Операторы Minecraft",
      "Оператор получает расширенные игровые права. Это не выдаёт доступ к веб-панели.",
      "MANAGE_OPERATORS",
    ],
  ].filter((s) => hasPerm(s[3]));
  container.innerHTML = `<div class="server-access-grid">${sections.map(([id, title, description]) => `
    <section class="server-access-card" data-access="${id}">
      <header class="server-access-head">
        <div>
          <h3>${title}</h3>
          <p>${description}</p>
        </div>
        <div class="server-access-badges">
          ${id === "whitelist" ? '<span class="badge gray" data-mode-badge>…</span>' : ""}
          <span class="badge purple" data-count-badge>0</span>
        </div>
      </header>
      ${id === "whitelist" ? '<div class="server-access-mode-bar"><div data-status>Загрузка режима…</div><button type="button" class="secondary btn-sm" data-toggle disabled>Загрузка…</button></div>' : '<div class="server-access-mode-bar"><div data-status>Загрузка операторов…</div></div>'}
      <form class="server-access-add">
        <label for="access-player-${id}">Ник игрока</label>
        <div class="server-access-add-row">
          <input id="access-player-${id}" name="player" pattern="[A-Za-z0-9_]{1,16}" maxlength="16" placeholder="Ник Minecraft" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" required>
          <button type="submit" class="${id === "ops" ? "danger" : "primary"}" disabled>${id === "ops" ? "Выдать права" : "Добавить"}</button>
        </div>
      </form>
      <p role="alert" class="form-error"></p>
      <div class="server-access-filter" hidden>
        <input type="search" data-filter placeholder="Фильтр по списку…" aria-label="Фильтр списка">
      </div>
      <div data-list>Загрузка списка…</div>
      <div class="server-access-footer">
        <button type="button" class="secondary btn-sm" data-refresh>Обновить список</button>
      </div>
    </section>`).join("") || "<p>Нет права управления доступом к игровому серверу.</p>"}</div>`;
  const root = container.firstElementChild;
  await Promise.all(
    sections.map(async ([id]) => {
      const section = root.querySelector(`[data-access="${id}"]`);
      const form = section.querySelector("form"),
        input = form.elements.player,
        submit = form.querySelector("[type=submit]"),
        error = section.querySelector("[role=alert]"),
        filterWrap = section.querySelector(".server-access-filter"),
        filterInput = section.querySelector("[data-filter]");
      attachPlayerAutocomplete(input);
      let snapshot = null,
        players = [],
        busy = false,
        loading = false;
      const alive = () => section.isConnected;
      function controls() {
        input.disabled = busy;
        submit.disabled = busy || loading || !form.checkValidity();
        const toggle = section.querySelector("[data-toggle]");
        if (toggle) toggle.disabled = busy || loading || !snapshot;
        section
          .querySelectorAll("[data-remove]")
          .forEach((b) => (b.disabled = busy || loading));
        section.querySelector("[data-refresh]").disabled = busy || loading;
      }
      function renderList() {
        if (!alive()) return;
        const needle = (filterInput?.value || "").trim().toLowerCase();
        const shown = needle
          ? players.filter((p) => (p.name || "").toLowerCase().includes(needle))
          : players;
        if (filterWrap) filterWrap.hidden = players.length <= 5;
        section.querySelector("[data-list]").innerHTML = shown.length
          ? `<ul class="server-access-list">${shown
              .map(
                (p) => `<li>
                  <div class="server-access-player">
                    <img src="https://mc-heads.net/avatar/${encodeURIComponent(p.name)}/24" class="player-avatar-sm" alt="" width="24" height="24">
                    <strong>${esc(p.name)}</strong>
                  </div>
                  <button type="button" class="secondary btn-sm" data-remove="${esc(p.name)}">${id === "ops" ? "Снять права" : "Убрать"}</button>
                </li>`,
              )
              .join("")}</ul>`
          : `<div class="server-access-empty">${renderSvgIcon(id === "ops" ? "shield" : "users", "gray", 20)}<div><strong>${needle ? "Совпадений нет" : "Список пуст"}</strong><span>${needle ? "Попробуйте другой запрос." : id === "whitelist" ? "Добавьте ники игроков выше, чтобы разрешить им вход при включённом белом списке." : "На сервере нет назначенных операторов."}</span></div></div>`;
        controls();
      }
      async function load() {
        if (loading || !alive()) return;
        loading = true;
        controls();
        try {
          const data = await api("GET", `/api/server/${id}`);
          if (!alive()) return;
          snapshot = data;
          players = id === "ops" ? data.operators || [] : data.players || [];
          section.querySelector("[data-status]").textContent =
            id === "whitelist"
              ? `Вход по списку: ${data.enabled ? "включён" : "выключен"}.`
              : `Назначено операторов: ${players.length}.`;
          const countBadge = section.querySelector("[data-count-badge]");
          if (countBadge) countBadge.textContent = `${players.length} чел.`;
          const modeBadge = section.querySelector("[data-mode-badge]");
          if (modeBadge) {
            modeBadge.textContent = data.enabled ? "ВКЛЮЧЁН" : "ВЫКЛЮЧЕН";
            modeBadge.className = `badge ${data.enabled ? "green" : "gray"}`;
          }
          const toggle = section.querySelector("[data-toggle]");
          if (toggle) {
            toggle.textContent = data.enabled
              ? "Выключить белый список"
              : "Включить белый список";
            toggle.className = data.enabled ? "secondary btn-sm" : "primary btn-sm";
          }
          renderList();
          error.textContent = "";
        } catch (e) {
          if (alive()) error.textContent = e.message;
        } finally {
          loading = false;
          if (alive()) controls();
        }
      }
      async function mutate(action, player) {
        if (busy || loading || !alive()) return;
        busy = true;
        controls();
        try {
          const question =
            action === "enable"
              ? "Игроки вне белого списка не смогут войти. Уже подключённые игроки останутся на сервере."
              : action === "disable"
                ? "Вход на сервер больше не будет ограничен белым списком."
                : id === "ops"
                  ? `${action === "add" ? "Выдать полные права оператора игроку" : "Снять права оператора с игрока"} ${player}?`
                  : `${action === "add" ? "Добавить игрока" : "Убрать игрока"} ${player} ${action === "add" ? "в белый список" : "из белого списка"}?`;
          if (
            !(await confirmDialog(
              "Доступ к Minecraft-серверу",
              question,
              "Применить",
            )) ||
            !alive()
          )
            return;
          await api("POST", `/api/server/${id}`, {
            action,
            ...(player ? { player } : {}),
          });
          if (!alive()) return;
          if (action === "add") input.value = "";
          await load();
        } catch (e) {
          if (alive()) error.textContent = e.message;
        } finally {
          busy = false;
          if (alive()) controls();
        }
      }
      filterInput?.addEventListener("input", renderList);
      form.oninput = controls;
      form.onsubmit = (event) => {
        event.preventDefault();
        if (form.reportValidity()) mutate("add", input.value.trim());
      };
      section.querySelector("[data-toggle]")?.addEventListener("click", () => {
        if (snapshot) mutate(snapshot.enabled ? "disable" : "enable");
      });
      section.querySelector("[data-refresh]").onclick = load;
      section.querySelector("[data-list]").onclick = (event) => {
        const button = event.target.closest("[data-remove]");
        if (button) mutate("remove", button.dataset.remove);
      };
      await load();
    }),
  );
}
