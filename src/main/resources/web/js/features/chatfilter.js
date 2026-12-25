import { filterMenuFromButtons } from "../core/filterbar.js";
import { swapContent } from "../core/transition.js";
import { api, esc, fmtTime, hasPerm, showToast } from "./ui.js";

// ==========================================================================
// ФИЛЬТР ЧАТА (LoveChatFilter): слова, проверка текста, настройки, статистика
// ==========================================================================

const KINDS = [
  ["bad", "Запрещённые слова", "Мат и оскорбления: ловятся всеми слоями обхода (латиница, цифры, разбивка пробелами, опечатки)."],
  ["safe", "Безопасные слова", "Невинные слова, которые никогда не считаются матом, даже если содержат запрещённый кусок. «*» в конце - любое окончание."],
  ["ad", "Реклама", "Домен, адрес или название сервера, которые нельзя писать в чате."],
];
let viewLoad = 0;
let wordLoad = 0;

export async function renderChatFilterView() {
  const visit = ++viewLoad;
  ++wordLoad;
  const area = document.getElementById("content-area");
  area.innerHTML = `
    <div class="view-header">
      <div class="view-title-block">
        <h2>Фильтр чата</h2>
        <p>Слова, проверка текста и настройки фильтра</p>
      </div>
    </div>
    <div class="workspace-primary-tabs" id="cf-tabs" role="tablist" aria-label="Разделы фильтра чата">
      <button type="button" class="sub-tab-btn active" role="tab" aria-selected="true" data-tab="words">Слова</button>
      <button type="button" class="sub-tab-btn" role="tab" aria-selected="false" data-tab="check">Проверка текста</button>
      <button type="button" class="sub-tab-btn" role="tab" aria-selected="false" data-tab="settings">Настройки</button>
    </div>
    <div id="cf-content"></div>`;
  const content = area.querySelector("#cf-content");
  const canManage = hasPerm("MANAGE_CHATFILTER");
  let status;
  try {
    status = await api("GET", "/api/chatfilter/status");
  } catch (error) {
    content.innerHTML = `<p class="error">${esc(error.message)}</p>`;
    return;
  }
  if (visit !== viewLoad || !area.querySelector("#cf-content")) return;
  if (!status.available) {
    area.querySelector("#cf-tabs").hidden = true;
    content.innerHTML = `<div class="stat-card"><div class="stat-label">Фильтр чата недоступен</div><p>Модуль фильтра не установлен или ещё не загрузился. Откройте раздел позже.</p></div>`;
    return;
  }
  const tabs = { words: wordsTab, check: checkTab, settings: settingsTab };
  const open = async (name) => {
    ++wordLoad;
    area.querySelectorAll("#cf-tabs .sub-tab-btn").forEach((b) => {
      const active = b.dataset.tab === name;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    content.replaceChildren();
    try {
      await tabs[name](content, canManage);
    } catch (error) {
      content.innerHTML = `<p class="error">${esc(error.message)}</p>`;
    }
  };
  area.querySelectorAll("#cf-tabs .sub-tab-btn").forEach((b) => b.addEventListener("click", () => swapContent(() => open(b.dataset.tab))));
  await open("words");
}

// ---------------------------------------------------------------- слова

async function wordsTab(content, canManage, kind = "bad", query = "") {
  const load = ++wordLoad;
  const current = () => load === wordLoad && content.isConnected;
  const info = KINDS.find((k) => k[0] === kind);
  let rows = [], page = 0;
  const pageSize = 50;
  content.innerHTML = `
    <section class="reference-panel cf-words-panel">
      <div class="reference-panel-head">
        <div style="display:flex;align-items:center;gap:8px;">
          <h3>${esc(info[1])}</h3>
          <span class="badge gray" style="cursor:help;" data-tooltip="${esc(info[2])} Исключения safe относятся к мату; ограничения спама, капса и рекламы действуют отдельно.">?</span>
        </div>
        <div class="filter-tags" id="cf-kinds">
          ${KINDS.map((k) => `<button type="button" class="filter-tag-btn ${k[0] === kind ? "active" : ""}" data-kind="${k[0]}">${esc(k[1])}</button>`).join("")}
        </div>
      </div>
      <div class="cf-panel-body">
        <div class="cf-toolbar">
          ${canManage ? `<form id="cf-add" class="cf-add-form"><input type="text" name="word" maxlength="100" placeholder="Новое слово или шаблон" aria-label="Новое слово" autocorrect="off" autocapitalize="none" spellcheck="false" required><button class="primary" type="submit">Добавить</button></form>` : ""}
          <div class="cf-search-group">
            <input type="search" id="cf-filter" maxlength="64" placeholder="Поиск по списку" aria-label="Поиск по списку" value="${esc(query)}" autocorrect="off" autocapitalize="none" spellcheck="false">
          </div>
        </div>
        <div id="cf-list-status" class="muted" style="color:var(--text-muted);font-size:12.5px;margin-bottom:10px;">Загрузка…</div>
        <div class="table-wrap"><table><thead><tr><th>Слово</th><th>Источник</th><th>Добавил</th><th style="width:1%;white-space:nowrap;"></th></tr></thead><tbody id="cf-rows"></tbody></table></div>
        <div id="cf-pages" style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;">
          <button type="button" class="secondary btn-sm" id="cf-prev" disabled>Назад</button>
          <span id="cf-page" class="muted" style="color:var(--text-muted);font-size:12.5px;"></span>
          <button type="button" class="secondary btn-sm" id="cf-next" disabled>Далее</button>
        </div>
      </div>
    </section>`;
  const body = content.querySelector("#cf-rows");
  const sourceName = {game: "Из игры и панели", config: "config.yml", bundled: "Встроенный словарь"};
  const draw = () => {
    if (!current()) return;
    const needle = content.querySelector("#cf-filter").value.trim().toLowerCase().replaceAll("ё", "е");
    const matches = rows.filter((r) => !needle || r.word.toLowerCase().replaceAll("ё", "е").includes(needle));
    const pages = Math.max(1, Math.ceil(matches.length / pageSize));
    page = Math.max(0, Math.min(page, pages - 1));
    const shown = matches.slice(page * pageSize, (page + 1) * pageSize);
    body.innerHTML = shown.length
      ? shown
          .map(
            (r, i) => `<tr>
              <td class="font-mono cf-word-cell">${esc(r.word)}</td>
              <td style="white-space:nowrap;"><span class="badge ${r.source === "game" ? "purple" : "gray"}">${esc(sourceName[r.source] || r.source || "Неизвестен")}</span></td>
              <td>${r.source === "game" ? `${esc(r.addedBy || "")} · ${fmtTime(r.addedAt)}` : "—"}</td>
              <td style="text-align:right;white-space:nowrap;">${canManage && r.source === "game" ? `<button type="button" class="danger btn-sm" data-remove="${i}">Убрать</button>` : ""}</td>
            </tr>`,
          )
          .join("")
      : `<tr><td colspan="4" class="muted" style="color:var(--text-muted);">${needle ? "По запросу ничего не найдено" : "В этом списке пока нет слов"}</td></tr>`;
    content.querySelector("#cf-list-status").textContent = `Всего: ${matches.length}`;
    content.querySelector("#cf-page").textContent = `Страница ${page + 1} из ${pages}`;
    content.querySelector("#cf-prev").disabled = page === 0;
    content.querySelector("#cf-next").disabled = page + 1 >= pages;
    body.querySelectorAll("[data-remove]").forEach((button) =>
      button.addEventListener("click", async () => {
        const word = shown[Number(button.dataset.remove)].word;
        try {
          await api("POST", "/api/chatfilter/words/remove", { kind, word });
          showToast("Слово убрано", word, "success");
          if (current()) await wordsTab(content, canManage, kind, content.querySelector("#cf-filter").value);
        } catch (error) {
          showToast("Не удалось убрать", error.message, "error");
        }
      }),
    );
  };
  content.querySelector("#cf-filter").addEventListener("input", () => {page = 0;draw();});
  content.querySelector("#cf-prev").addEventListener("click", () => {page--;draw();});
  content.querySelector("#cf-next").addEventListener("click", () => {page++;draw();});
  filterMenuFromButtons(content.querySelector("#cf-kinds"), { title: "Какой список показать" });
  content.querySelectorAll("#cf-kinds [data-kind]").forEach(b => b.addEventListener("click", () => wordsTab(content, canManage, b.dataset.kind)));
  content.querySelector("#cf-add")?.addEventListener("submit", async event => {
    event.preventDefault();
    const input = event.target.elements.word;
    try {
      const result = await api("POST", "/api/chatfilter/words", {kind, word: input.value});
      showToast("Слово добавлено", result.word + " — применяется к новым сообщениям", "success");
      if (current()) await wordsTab(content, canManage, kind, result.word);
    } catch (error) { showToast("Не удалось добавить", error.message, "error"); }
  });
  try {
    const result = await api("GET", "/api/chatfilter/words?kind=" + encodeURIComponent(kind));
    if (!current()) return;
    if (!Array.isArray(result)) throw Error("Сервер вернул неверный формат списка слов");
    rows = result;draw();
  } catch (error) {
    if (!current()) return;
    const status = content.querySelector("#cf-list-status");
    status.textContent = "Не удалось загрузить список: " + error.message + " ";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.id = "cf-retry";
    retry.className = "secondary btn-sm";
    retry.textContent = "Повторить";
    retry.addEventListener("click", () => wordsTab(content, canManage, kind, content.querySelector("#cf-filter").value));
    status.append(retry);
    content.querySelector("#cf-prev").disabled = true;
    content.querySelector("#cf-next").disabled = true;
  }
}

// ---------------------------------------------------------------- проверка текста

async function checkTab(content, canManage) {
  content.innerHTML = `<section class="ui-panel cf-check"><header><h3>Проверка текста</h3><p>Ничего не отправляется в чат: показывает, как фильтр обработает фразу.</p></header>
    <p class="muted" style="color:var(--text-muted);font-size:12.5px;line-height:1.5;margin:0 0 12px;">Проверка ничего не отправляет в чат: показывается, что сделает фильтр с текстом.</p>
    <div class="form-group"><textarea id="cf-text" rows="4" maxlength="500" placeholder="Введите фразу для проверки"></textarea></div>
    <div style="margin-bottom:16px;"><button class="primary" type="button" id="cf-run">Проверить</button></div>
    <div id="cf-result"></div></section>`;
  const text = content.querySelector("#cf-text");
  const result = content.querySelector("#cf-result");
  const run = async () => {
    if (!text.value.trim()) return;
    try {
      const r = await api("POST", "/api/chatfilter/check", { text: text.value });
      const found = [];
      if (r.profane) found.push("мат" + (r.layers && r.layers.length ? " (" + r.layers.join(", ") + ")" : ""));
      if (r.ads) found.push("реклама");
      if (r.caps) found.push("капс");
      result.innerHTML = `
        <div class="stat-card" style="margin-bottom:14px;">
          <div class="stat-label">${r.clean ? `<span class="badge green">Чисто</span>` : `<span class="badge red">Найдено: ${esc(found.join(", "))}</span>`}</div>
          <p style="margin:4px 0 0;">Так увидят в чате: <span class="font-mono">${esc(r.text)}</span></p>
        </div>
        ${
          canManage
            ? `<form id="cf-quick" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:8px;">
                 <input type="text" name="word" maxlength="100" placeholder="Слово или кусок текста" required style="flex:2 1 220px;min-width:0;width:auto;">
                 <select name="kind" style="flex:1 1 180px;min-width:0;width:auto;">${KINDS.map((k) => `<option value="${k[0]}">${esc(k[1])}</option>`).join("")}</select>
                 <button class="secondary" type="submit" style="flex-shrink:0;white-space:nowrap;">Добавить в список</button>
               </form>
               <p class="muted" style="color:var(--text-muted);font-size:12.5px;line-height:1.5;margin:0;">Выделите слово в тексте выше и нажмите «Добавить в список»: оно подставится само. Если мат не нашёлся, добавьте его в «Запрещённые», если слово зря закрасилось, добавьте в «Безопасные».</p>`
            : ""
        }`;
      const quick = result.querySelector("#cf-quick");
      quick?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.target.elements;
        try {
          const added = await api("POST", "/api/chatfilter/words", { kind: form.kind.value, word: form.word.value });
          showToast("Слово добавлено", added.word + " - работает сразу", "success");
          await run();
        } catch (error) {
          showToast("Не удалось добавить", error.message, "error");
        }
      });
      // The selected part of the text becomes the word to add; the whole text is not taken, so a phrase is never added by accident.
      quick?.querySelector("button")?.addEventListener("mousedown", () => {
        const selected = text.value.slice(text.selectionStart, text.selectionEnd).trim();
        if (selected) quick.elements.word.value = selected;
      });
    } catch (error) {
      result.innerHTML = `<p class="error">${esc(error.message)}</p>`;
    }
  };
  content.querySelector("#cf-run").addEventListener("click", run);
}

// ---------------------------------------------------------------- настройки

async function settingsTab(content, canManage) {
  const rows = await api("GET", "/api/chatfilter/settings");
  const groups = [...new Set(rows.map((r) => r.group))];
  content.innerHTML = `
    <div class="settings-page-grid">
      <div class="settings-cards">
        <p class="settings-help">Значения, изменённые здесь, хранятся поверх config.yml (сам файл не переписывается). «Вернуть» возвращает значение из файла.</p>
        ${groups
          .map(
            (group, index) => `<section class="settings-group" id="cf-group-${index}"><h5 class="settings-group-title">${esc(group)}</h5>
          ${rows
            .filter((r) => r.group === group)
            .map(
              (r) => `<div class="settings-row" data-key="${esc(r.key)}">
                <div class="settings-row-text"><label>${esc(r.label)}${r.overridden ? ` <span class="badge purple">из панели</span>` : ""}</label>
                  <p class="settings-meta"><code>${esc(r.key)}</code></p></div>
                <div class="settings-row-control">${control(r, canManage)}</div></div>`,
            )
            .join("")}</section>`,
          )
          .join("")}
      </div>
      ${
        groups.length > 1
          ? `<nav class="settings-toc" aria-label="Разделы настроек">${groups.map((group, index) => `<a href="#cf-group-${index}"${index === 0 ? ' aria-current="true"' : ""}>${esc(group)}</a>`).join("")}</nav>`
          : ""
      }
    </div>`;
  content.querySelectorAll(".settings-toc a").forEach((link) =>
    link.addEventListener("click", (event) => {
      event.preventDefault();
      content.querySelector(link.getAttribute("href"))?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      content.querySelectorAll(".settings-toc a").forEach((item) => item.removeAttribute("aria-current"));
      link.setAttribute("aria-current", "true");
    }),
  );
  content.querySelectorAll(".settings-row[data-key]").forEach((row) => {
    const key = row.dataset.key;
    const input = row.querySelector("[data-value]");
    const value = () => (input.type === "checkbox" ? input.checked : input.value);
    const save = async () => {
      try {
        await api("POST", "/api/chatfilter/settings", { key, value: String(value()) });
        showToast("Настройка сохранена", key, "success");
        await settingsTab(content, canManage);
      } catch (error) {
        showToast("Не сохранено", error.message, "error");
        await settingsTab(content, canManage);
      }
    };
    if (input?.type === "checkbox") input.addEventListener("change", save);
    row.querySelector("[data-save]")?.addEventListener("click", save);
    input?.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && input.type !== "checkbox") {
        event.preventDefault();
        save();
      }
    });
    row.querySelector("[data-reset]")?.addEventListener("click", async () => {
      try {
        await api("POST", "/api/chatfilter/settings/reset", { key });
        showToast("Значение из config.yml", key, "success");
        await settingsTab(content, canManage);
      } catch (error) {
        showToast("Не сброшено", error.message, "error");
      }
    });
  });
}

function control(row, canManage) {
  const disabled = canManage ? "" : "disabled";
  const reset = canManage && row.overridden ? `<button type="button" class="secondary btn-sm" data-reset>Вернуть</button>` : "";
  if (row.type === "bool")
    return `<div class="cf-control"><input type="checkbox" switch role="switch" data-value aria-label="${esc(row.label)}" ${row.value === true ? "checked" : ""} ${disabled}>${reset}</div>`;
  const attrs = row.type === "int" ? `type="number" min="${Number(row.min)}" max="${Number(row.max)}"` : `type="text" maxlength="${Number(row.max)}"`;
  return `<div class="cf-control"><input data-value ${attrs} aria-label="${esc(row.label)}" value="${esc(String(row.value ?? ""))}" ${disabled}>${canManage ? `<button type="button" class="primary btn-sm" data-save>Сохранить</button>` : ""}${reset}</div>`;
}
