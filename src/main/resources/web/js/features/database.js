import { state } from "../state.js";
import { currentSubsection } from "./subsections.js";
import { trustScoreCard } from "../core/trust-score.js";
import { createPeriodPicker, resolveRange } from "../core/period-picker.js";
import { drawChart, formatNumber, heatmap, sparkline, topList } from "../core/charts.js";
import { api, attachPlayerAutocomplete, esc, fmtDuration, fmtTime, playerAvatarUrl, renderSvgIcon } from "./ui.js";
// Информация: подразделы статистики. Период — справа от заголовка.

const card = (label, value, hint = "", spark = "") =>
  `<div class="stat-card ui-kpi"><div class="stat-label">${esc(label)}</div><div class="stat-value">${value}</div>${hint ? `<div class="stat-sub">${esc(hint)}</div>` : ""}${spark}</div>`;
const panel = (title, sub, body) =>
  `<section class="ui-panel"><header><h3>${esc(title)}</h3>${sub ? `<p>${esc(sub)}</p>` : ""}</header>${body}</section>`;
// Замеры даёт только наш слой Open Bukkit на Soulshale, на другом ядре список пуст.
const pluginLoad = (load) => {
  if (!load) return '<p class="ui-note" role="alert">Не удалось загрузить замеры плагинов.</p>';
  if (!load.plugins?.length)
    return '<p class="ui-note">За этот период замеров нет. Они появляются через пару минут после запуска на Soulshale с обновлённым слоем Open Bukkit; хранятся 14 дней.</p>';
  const rows = load.plugins.slice(0, 20).map((p) =>
    `<tr><td>${esc(p.plugin)}</td><td class="font-mono">${p.msPerTick.toFixed(2)}</td><td class="font-mono">${(p.msPerTick * 2).toFixed(1)}%</td><td class="font-mono">${formatNumber(p.calls)}</td><td class="font-mono">${p.maxMs} мс</td><td class="font-mono" title="${esc(p.worst)}">${esc(shortSource(p.worst))}</td></tr>`).join("");
  return `<div id="db-chart-plugins"></div><div class="table-wrap"><table><thead><tr><th>Плагин</th><th>Мс на тик</th><th>Доля тика</th><th>Вызовов</th><th>Самый долгий с запуска</th><th>Где</th></tr></thead><tbody>${rows}</tbody></table></div>`;
};
// «me.lovelace.x.Task» → «Task», «PlayerMoveEvent@me.lovelace.x.Listener» → «PlayerMoveEvent@Listener».
const shortSource = (source) => String(source || "").replace(/(?:[\w$]+\.)+/g, "");
const series = (points, key) => (points || []).map((p) => p[key]);

export async function renderDatabaseView() {
  const area = document.getElementById("content-area");
  const lifetime = {};
  area.databaseOwner = lifetime;
  const page = currentSubsection("database");
  const tab = page.id;
  // Период общий для всех подразделов: переход между ними не должен его сбрасывать.
  let period = state.databasePeriod || { preset: "24h" };
  let generation = 0;
  area.innerHTML = `
    <div class="view-header"><div class="view-title-block"><h2>${esc(page.title)}</h2><p>${esc(page.intro)}</p></div></div>
    <section class="db-summary"><div class="db-summary-head"><h3>Статистика за период</h3><div id="db-periods"></div></div><div id="db-summary-cards" class="ui-stats-body"></div></section>
    <div id="db-body" class="ui-stats-body"></div>`;
  const body = area.querySelector("#db-body");
  const summary = area.querySelector("#db-summary-cards");
  const range = () => resolveRange(period);
  const fetchSeries = (metric) => {
    const { from, to } = range();
    return api("GET", `/api/analytics/series?metric=${metric}&from=${from}&to=${to}`);
  };
  const skeleton = () => {
    body.setAttribute("aria-busy", "true");
    summary.replaceChildren();
    body.innerHTML = `<div class="ui-skeleton" aria-hidden="true" inert><div class="sk-grid">${'<div class="sk sk-card"></div>'.repeat(4)}</div><div class="sk sk-chart"></div></div>`;
  };
  const alive = (token) => area.isConnected && area.databaseOwner === lifetime && token === generation;
  const fail = (token, error) => {
    if (!alive(token)) return;
    body.removeAttribute("aria-busy");
    body.innerHTML = `<div class="ui-error" role="alert"><p>Не удалось загрузить: ${esc(error.message || "ошибка")}</p><button type="button" class="secondary btn-sm" id="db-retry">Повторить</button></div>`;
    body.querySelector("#db-retry").onclick = () => load();
  };
  const paint = (token, html) => {
    if (!alive(token)) return false;
    body.removeAttribute("aria-busy");
    body.innerHTML = html;
    // The period button and the numbers it controls are one block.
    const cards = body.querySelector(".cards-grid");
    summary.replaceChildren(...(cards ? [cards] : []));
    return true;
  };
  const chart = (selector, options) => drawChart(body.querySelector(selector), options);

  const views = {
    async online(token) {
      const data = await fetchSeries("online");
      const s = data.summary || {};
      const avg = series(data.points, "avg");
      if (!paint(token, `
        <div class="cards-grid">${card("Пиковый онлайн", s.peak ?? "—", s.samples ? "за период" : "Измерений пока нет")}
        ${card("Средний онлайн", s.average ?? "—", "по измерениям раз в минуту", sparkline(avg))}
        ${card("Измерений", formatNumber(s.samples || 0), "точек в выборке")}</div>
        ${panel("Онлайн по времени", "Среднее и максимум за интервал", '<div id="db-chart-online"></div>')}
        ${panel("Когда играют", "Средний онлайн по дням недели и часам (UTC)", heatmap(data.heatmap || []))}`)) return;
      chart("#db-chart-online", { points: data.points, bucket: data.bucket, unit: "игроков", series: [{ key: "max", label: "Максимум", type: "line" }, { key: "avg", label: "Среднее", type: "area" }] });
    },
    async players(token) {
      const [data, top] = await Promise.all([fetchSeries("players"), api("GET", "/api/analytics/top-players?limit=20").catch(() => [])]);
      const s = data.summary || {};
      const dist = data.distribution || [];
      if (!paint(token, `
        <div class="cards-grid">${card("Входов", formatNumber(s.logins || 0), "каждый вход на сервер считается отдельно", sparkline(series(data.points, "logins")))}
        ${card("Новых игроков", formatNumber(s.newPlayers || 0), "первый вход за период", sparkline(series(data.points, "newPlayers")))}
        ${card("Активных игроков", formatNumber(s.activePlayers || 0), "заходили за период")}
        ${card("Средняя сессия", (s.avgSessionMinutes ?? 0) + " мин", formatNumber(s.sessions || 0) + " сессий")}</div>
        ${panel("Входы и новые игроки по дням", "", '<div id="db-chart-players"></div>')}
        <div class="ui-two-col">
          ${panel("Сколько играют", "Все игроки в базе по наигранному времени", topList(dist.map((d) => ({ label: d.label, count: d.count }))))}
          <section class="ui-panel" id="db-inspector"><header><h3>Карточка игрока</h3><p>Статистика одного игрока</p></header>
            <div class="inspect-search"><div class="ui-filterbar-search"><span class="ui-filterbar-icon">${renderSvgIcon("search", "gray", 14)}</span><input type="search" id="inspect-player-name" placeholder="Ник игрока" aria-label="Ник игрока"></div><button type="button" class="primary" id="btn-inspect-player">Показать</button></div>
            <div id="inspector-card-result"></div></section>
        </div>
        ${panel("Топ по наигранному времени", "Все время, не зависит от периода", `<div class="table-wrap"><table><thead><tr><th>#</th><th>Игрок</th><th>Время в игре</th><th>Первый вход</th><th></th></tr></thead><tbody>${
          top.length ? top.map((p, i) => `<tr><td class="font-mono">${i + 1}</td><td><span class="ui-player" data-profile="${esc(p.name)}"><img src="${playerAvatarUrl(p.name)}" class="player-avatar-sm" alt=""><b>${esc(p.name)}</b></span></td><td>${fmtDuration(p.playtimeSeconds)}</td><td class="font-mono">${fmtTime(p.firstJoinedAt)}</td><td><button type="button" class="secondary btn-sm" data-profile="${esc(p.name)}">Досье</button></td></tr>`).join("") : '<tr><td colspan="5" class="muted">Нет данных</td></tr>'}</tbody></table></div>`)}`)) return;
      chart("#db-chart-players", { points: data.points, bucket: 86400, unit: "", series: [{ key: "logins", label: "Входы", type: "bar", digits: 0 }, { key: "newPlayers", label: "Новые игроки", type: "bar", digits: 0 }] });
      body.querySelectorAll("[data-profile]").forEach((node) => (node.onclick = () => window.viewPlayerProfile(node.dataset.profile)));
      wireInspector();
    },
    async performance(token) {
      const [data, load] = await Promise.all([fetchSeries("performance"), fetchSeries("plugins").catch(() => null)]);
      const s = data.summary || {};
      const notice = !s.samples
        ? `<p class="ui-note">Данные собираются${s.collectingSince ? " с " + esc(fmtTime(s.collectingSince)) : ": первый замер появится в течение минуты после запуска сервера"}. Замеры хранятся 30 дней.</p>` : "";
      if (!paint(token, `${notice}
        <div class="cards-grid">${card("TPS, среднее", s.tpsAverage ?? "—", "20 — норма", sparkline(series(data.points, "tps")))}
        ${card("TPS, минимум", s.tpsMin ?? "—", "самый слабый замер")}
        ${card("MSPT, среднее", s.msptAverage != null ? s.msptAverage + " мс" : "—", "время тика, до 50 мс — норма", sparkline(series(data.points, "mspt"), "var(--chart-2)"))}
        ${card("Память, пик", s.memoryPeakMb != null ? formatNumber(s.memoryPeakMb) + " МБ" : "—", "занято JVM")}</div>
        ${panel("Кто занимает тик", "Задачи и обработчики событий плагинов, мс на тик из 50", pluginLoad(load))}
        ${panel("TPS", "Среднее и минимум за интервал", '<div id="db-chart-tps"></div>')}
        ${panel("Время тика (MSPT)", "", '<div id="db-chart-mspt"></div>')}
        ${panel("Память", "Пик занятой памяти за интервал, МБ", '<div id="db-chart-mem"></div>')}`)) return;
      const base = { points: data.points, bucket: data.bucket };
      if (load?.plugins?.length)
        chart("#db-chart-plugins", {
          points: load.points,
          bucket: load.bucket,
          unit: "мс",
          series: [
            ...load.charted.map((name, i) => ({ key: "p" + i, label: name, type: "line", color: `var(--chart-${i + 1})`, digits: 2 })),
            { key: "other", label: "Остальные", type: "line", color: "var(--text-muted)", digits: 2 },
          ],
        });
      chart("#db-chart-tps", { ...base, yMax: 20, series: [{ key: "tps", label: "Среднее", type: "area" }, { key: "tpsMin", label: "Минимум", type: "line" }] });
      chart("#db-chart-mspt", { ...base, unit: "мс", series: [{ key: "mspt", label: "MSPT", type: "area", color: "var(--chart-2)" }] });
      chart("#db-chart-mem", { ...base, unit: "МБ", series: [{ key: "memoryMb", label: "Память", type: "area", color: "var(--chart-3)", digits: 0 }] });
    },
    async moderation(token) {
      const data = await fetchSeries("moderation");
      const s = data.summary || {};
      if (!paint(token, `
        <div class="cards-grid">${card("Наказаний", formatNumber(s.bans || 0), "выдано за период", sparkline(series(data.points, "bans")))}
        ${card("Жалоб", formatNumber(s.reports || 0), "подано за период", sparkline(series(data.points, "reports"), "var(--chart-2)"))}</div>
        ${panel("Наказания и жалобы", "", '<div id="db-chart-mod"></div>')}
        ${panel("Частые причины наказаний", "", topList(data.top))}`)) return;
      chart("#db-chart-mod", { points: data.points, bucket: data.bucket, series: [{ key: "bans", label: "Наказания", type: "bar", digits: 0 }, { key: "reports", label: "Жалобы", type: "bar", digits: 0 }] });
    },
    async chat(token) {
      const data = await fetchSeries("chat");
      const s = data.summary || {};
      if (!paint(token, `
        <div class="cards-grid">${card("Сообщений в чате", formatNumber(s.messages || 0), "за период", sparkline(series(data.points, "messages")))}</div>
        ${panel("Сообщения по времени", "", '<div id="db-chart-chat"></div>')}
        <div class="ui-two-col">${panel("Самые активные в чате", "", topList(data.top))}${panel("Популярные команды", "за всё время", topList(data.commands, { empty: "Команды пока не считались" }))}</div>`)) return;
      chart("#db-chart-chat", { points: data.points, bucket: data.bucket, series: [{ key: "messages", label: "Сообщения", type: "bar", digits: 0 }] });
    },
    async security(token) {
      const data = await fetchSeries("security");
      const s = data.summary || {};
      if (!paint(token, `
        <div class="cards-grid">${card("Действий в панели", formatNumber(s.events || 0), "записей журнала", sparkline(series(data.points, "events")))}
        ${card("Входы и сессии", formatNumber(s.auth || 0), "события входа, выхода и 2FA", sparkline(series(data.points, "auth"), "var(--chart-2)"))}</div>
        ${panel("Активность в панели", "", '<div id="db-chart-sec"></div>')}
        ${panel("Кто чаще всего действует", "", topList(data.top))}`)) return;
      chart("#db-chart-sec", { points: data.points, bucket: data.bucket, series: [{ key: "events", label: "Все действия", type: "area", digits: 0 }, { key: "auth", label: "Входы и сессии", type: "line", digits: 0 }] });
    },
  };

  async function load() {
    const token = ++generation;
    skeleton();
    try {
      await views[tab](token);
    } catch (error) {
      fail(token, error);
    }
  }

  createPeriodPicker({
    host: area.querySelector("#db-periods"),
    value: period,
    onChange: (next) => {
      period = state.databasePeriod = next;
      load();
    },
  });

  let inspectorGeneration = 0;
  function wireInspector() {
  attachPlayerAutocomplete(document.getElementById("inspect-player-name"), () => document.getElementById("btn-inspect-player").click());
  const doInspectPlayer = async () => {
    const request=++inspectorGeneration;
    const name = document.getElementById("inspect-player-name")?.value.trim();
    const resBox = document.getElementById("inspector-card-result");
    if (!name || !resBox) return;
    resBox.innerHTML = `<div style="text-align:center; padding:20px; color:var(--text-muted);">Поиск...</div>`;
    try {
      const p = await api("GET", `/api/players/${encodeURIComponent(name)}`);
      if(!resBox.isConnected||request!==inspectorGeneration)return;
      const hours = Math.round((p.playtimeSeconds || 0) / 3600);
      resBox.innerHTML = `
                    <div style="background:var(--card-inner-bg); padding:14px; border-radius:var(--radius-sm); border:1px solid var(--border-light);">
                        <div style="display:flex; align-items:center; gap:10px; margin-bottom:12px;">
                            <img src="${playerAvatarUrl(p.name)}" class="player-avatar-sm" style="width:36px; height:36px;" alt="">
                            <div>
                                <h4 style="color:var(--text-main); font-size:15px; margin:0;">${esc(p.name)}</h4>
                                <span class="badge ${p.isOnline ? "green" : "gray"}" style="margin-top:2px;">${p.isOnline ? "ОНЛАЙН" : "ОФФЛАЙН"}</span>
                            </div>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:8px; font-size:12.5px;">
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:4px;">
                                <span style="color:var(--text-dim);">Всего в игре:</span>
                                <b style="color:var(--accent-light);">${hours} ч (${fmtDuration(p.playtimeSeconds || 0)})</b>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:4px;">
                                <span style="color:var(--text-dim);">Первый вход:</span>
                                <span class="font-mono">${fmtTime(p.firstJoinedAt)}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:4px;">
                                <span style="color:var(--text-dim);">Последний вход:</span>
                                <span class="font-mono">${fmtTime(p.lastSeenAt)}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:var(--text-dim);">Рейтинг доверия:</span>
                                ${trustScoreCard(p)}
                            </div>
                        </div>

                        <button type="button" class="primary btn-sm" style="width:100%; margin-top:14px;" onclick="window.viewPlayerProfile('${esc(p.name)}')">Открыть полное досье</button>
                    </div>
                `;
    } catch (e) {
      if(!resBox.isConnected||request!==inspectorGeneration)return;
      resBox.innerHTML = `<div style="color:var(--red); padding:16px; text-align:center;">Игрок «${esc(name)}» не найден</div>`;
    }
  };
  document
    .getElementById("btn-inspect-player")
    ?.addEventListener("click", doInspectPlayer);
  document
    .getElementById("inspect-player-name")
    ?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        if (e.isComposing || e.keyCode === 229) return;
        doInspectPlayer();
      }
    });
  }
  await load();
}
