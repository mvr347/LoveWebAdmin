// Графики на чистом SVG без библиотек. Цвета — из проверенной палитры (синий, оранжевый, бирюзовый),
// текст всегда в цветах текста; идентичность серий дублируется легендой и таблицей данных.
const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);

export const SERIES_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"];
const NS = "http://www.w3.org/2000/svg";

export function niceMax(value) {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((m) => value <= m * power) * power;
  return step;
}

export function formatNumber(value, digits = 0) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return Number(value).toLocaleString("ru-RU", { maximumFractionDigits: digits });
}

export function formatTick(t, bucket) {
  const d = new Date(t * 1000);
  if (bucket >= 86400) return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  if (bucket >= 3600 * 6) return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

function el(name, attrs = {}) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

/** Мини-график для карточки: только линия, без осей. Пустой ряд — пустая строка. */
export function sparkline(values, color = SERIES_COLORS[0]) {
  const data = values.filter((v) => Number.isFinite(v));
  if (data.length < 2) return "";
  const max = Math.max(...data), min = Math.min(...data), span = max - min || 1;
  const w = 120, h = 32;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(1)}`);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${pts.join(" ")}"/></svg>`;
}

/**
 * Основной график. series: [{key,label,type:'area'|'line'|'bar', color?, digits?}].
 * points: [{t, <key>: number}]. Возвращает {destroy}.
 */
export function drawChart(host, { points, series, bucket = 3600, unit = "", height = 240, yMax, yMin = 0, empty = "Нет данных за выбранный период" }) {
  host.replaceChildren();
  host.classList.add("ui-chart");
  const usable = (points || []).filter((p) => series.some((s) => Number.isFinite(p[s.key])));
  if (!usable.length) {
    host.innerHTML = `<div class="ui-chart-empty">${esc(empty)}</div>`;
    return { destroy() {} };
  }
  const legend = series.length > 1
    ? `<ul class="ui-chart-legend">${series.map((s, i) => `<li><i style="background:${s.color || SERIES_COLORS[i]}"></i>${esc(s.label)}</li>`).join("")}</ul>`
    : "";
  const wrap = document.createElement("div");
  wrap.className = "ui-chart-plot";
  host.append(wrap);
  const tip = document.createElement("div");
  tip.className = "ui-chart-tip";
  tip.hidden = true;
  wrap.append(tip);
  if (legend) host.insertAdjacentHTML("afterbegin", legend);

  const margin = { top: 10, right: 12, bottom: 24, left: 40 };
  let width = 0;
  const svg = el("svg", { role: "img", "aria-label": series.map((s) => s.label).join(", ") });
  wrap.prepend(svg);

  const t0 = usable[0].t, t1 = usable[usable.length - 1].t;
  const hasBars = series.some((s) => s.type === "bar");
  const max = yMax ?? niceMax(Math.max(...usable.flatMap((p) => series.map((s) => (Number.isFinite(p[s.key]) ? p[s.key] : 0))), 0.0001));
  const colorOf = (s) => s.color || SERIES_COLORS[series.indexOf(s)] || SERIES_COLORS[0];

  function render() {
    width = Math.max(240, wrap.clientWidth || host.clientWidth || 600);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    svg.replaceChildren();
    const iw = width - margin.left - margin.right, ih = height - margin.top - margin.bottom;
    const half = hasBars ? (iw / Math.max(usable.length, 1)) / 2 : 0;
    const x = (t) => margin.left + half + (t1 === t0 ? iw / 2 : ((t - t0) / (t1 - t0)) * (iw - 2 * half));
    const y = (v) => margin.top + ih - ((v - yMin) / (max - yMin || 1)) * ih;
    for (let i = 0; i <= 4; i++) {
      const v = yMin + ((max - yMin) * i) / 4, py = y(v);
      svg.append(el("line", { x1: margin.left, x2: width - margin.right, y1: py, y2: py, class: "ui-chart-grid" }));
      const label = el("text", { x: margin.left - 6, y: py + 3, "text-anchor": "end", class: "ui-chart-tick" });
      label.textContent = formatNumber(v, max < 10 ? 1 : 0);
      svg.append(label);
    }
    const ticks = Math.max(2, Math.min(6, Math.floor(iw / 90)));
    for (let i = 0; i < ticks; i++) {
      const t = t0 + ((t1 - t0) * i) / (ticks - 1);
      const label = el("text", { x: x(t), y: height - 6, "text-anchor": i === 0 ? "start" : i === ticks - 1 ? "end" : "middle", class: "ui-chart-tick" });
      label.textContent = formatTick(t, bucket);
      svg.append(label);
    }
    const barSeries = series.filter((s) => s.type === "bar");
    const slot = Math.max(2, (iw / Math.max(usable.length, 1)) * 0.7);
    const barW = Math.max(2, slot / Math.max(barSeries.length, 1) - 2);
    for (const s of series) {
      const color = colorOf(s);
      if (s.type === "bar") {
        const offset = barSeries.indexOf(s) - (barSeries.length - 1) / 2;
        for (const p of usable) {
          const v = p[s.key];
          if (!Number.isFinite(v) || v <= 0) continue;
          const top = y(v), base = y(yMin);
          svg.append(el("rect", { x: x(p.t) + offset * (barW + 2) - barW / 2, y: top, width: barW, height: Math.max(1, base - top), rx: Math.min(4, barW / 2), fill: color }));
        }
        continue;
      }
      const run = usable.filter((p) => Number.isFinite(p[s.key]));
      const path = run.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p[s.key]).toFixed(1)}`).join("");
      if (s.type !== "line" && run.length > 1)
        svg.append(el("path", { d: `${path}L${x(run[run.length - 1].t).toFixed(1)},${y(yMin)}L${x(run[0].t).toFixed(1)},${y(yMin)}Z`, fill: color, "fill-opacity": 0.16 }));
      svg.append(el("path", { d: run.length === 1 ? `M${x(run[0].t) - 3},${y(run[0][s.key])}h6` : path, fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    }
    const cross = el("line", { y1: margin.top, y2: margin.top + ih, class: "ui-chart-cross", visibility: "hidden" });
    svg.append(cross);
    const dots = series.map((s) => svg.appendChild(el("circle", { r: 4, fill: colorOf(s), stroke: "var(--chart-surface)", "stroke-width": 2, visibility: "hidden" })));
    svg.__state = { x, y, cross, dots };
  }

  function show(clientX) {
    const state = svg.__state;
    if (!state) return;
    const rect = svg.getBoundingClientRect();
    const px = clientX - rect.left;
    let best = usable[0], bestD = Infinity;
    for (const p of usable) {
      const d = Math.abs(state.x(p.t) - px);
      if (d < bestD) { best = p; bestD = d; }
    }
    const cx = state.x(best.t);
    state.cross.setAttribute("x1", cx);
    state.cross.setAttribute("x2", cx);
    state.cross.setAttribute("visibility", "visible");
    series.forEach((s, i) => {
      const dot = state.dots[i];
      if (Number.isFinite(best[s.key]) && s.type !== "bar") {
        dot.setAttribute("cx", cx);
        dot.setAttribute("cy", state.y(best[s.key]));
        dot.setAttribute("visibility", "visible");
      } else dot.setAttribute("visibility", "hidden");
    });
    tip.innerHTML = `<b>${esc(formatTick(best.t, bucket === 86400 ? 86400 : bucket))}</b>${series
      .map((s) => `<div><i style="background:${colorOf(s)}"></i>${esc(s.label)}<span>${formatNumber(best[s.key], s.digits ?? 1)}${unit ? " " + esc(unit) : ""}</span></div>`)
      .join("")}`;
    tip.hidden = false;
    const left = Math.min(Math.max(cx + 12, 0), width - tip.offsetWidth - 4);
    tip.style.left = (cx + 12 + tip.offsetWidth > width ? Math.max(0, cx - tip.offsetWidth - 12) : left) + "px";
  }
  function hide() {
    tip.hidden = true;
    const state = svg.__state;
    if (!state) return;
    state.cross.setAttribute("visibility", "hidden");
    state.dots.forEach((d) => d.setAttribute("visibility", "hidden"));
  }
  svg.addEventListener("pointermove", (e) => show(e.clientX));
  svg.addEventListener("pointerleave", hide);
  render();
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => { if (host.isConnected) render(); }) : null;
  observer?.observe(wrap);

  const table = document.createElement("details");
  table.className = "ui-chart-table";
  table.innerHTML = `<summary>Таблица данных</summary><div class="table-wrap"><table><thead><tr><th>Время</th>${series.map((s) => `<th>${esc(s.label)}</th>`).join("")}</tr></thead><tbody>${usable
    .map((p) => `<tr><td>${esc(formatTick(p.t, bucket))}</td>${series.map((s) => `<td>${formatNumber(p[s.key], s.digits ?? 1)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table></div>`;
  host.append(table);
  return { destroy: () => observer?.disconnect() };
}

/** Список «Топ …» с полосой доли. items: [{label,count}] */
export function topList(items, { empty = "Нет данных" } = {}) {
  if (!items?.length) return `<p class="muted ui-chart-empty">${esc(empty)}</p>`;
  const max = Math.max(...items.map((i) => i.count), 1);
  return `<ol class="ui-toplist">${items
    .map((i) => `<li><span class="ui-toplist-label" title="${esc(i.label)}">${esc(i.label)}</span><span class="ui-toplist-bar"><i style="width:${Math.max(2, (i.count / max) * 100).toFixed(1)}%"></i></span><b>${formatNumber(i.count)}</b></li>`)
    .join("")}</ol>`;
}

/** Тепловая карта день недели × час (UTC). Пустая ячейка = нет измерений. */
export function heatmap(grid) {
  const flat = grid.flat().filter((v) => Number.isFinite(v));
  if (!flat.length) return `<p class="muted ui-chart-empty">Нет измерений</p>`;
  const max = Math.max(...flat, 1);
  const days = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  return `<div class="ui-heatmap" role="table" aria-label="Средний онлайн по дням недели и часам (UTC)">${grid
    .map((row, d) => `<div class="ui-heat-row" role="row"><span class="ui-heat-day">${days[d]}</span>${row
      .map((v, h) => `<i role="cell" title="${days[d]} ${String(h).padStart(2, "0")}:00 — ${Number.isFinite(v) ? formatNumber(v, 1) : "нет данных"}" style="--heat:${Number.isFinite(v) ? (v / max).toFixed(2) : 0}" data-empty="${Number.isFinite(v) ? "0" : "1"}"></i>`)
      .join("")}</div>`)
    .join("")}<div class="ui-heat-row ui-heat-hours"><span></span>${Array.from({ length: 24 }, (_, h) => `<em>${h % 6 === 0 ? String(h).padStart(2, "0") : ""}</em>`).join("")}</div></div>`;
}
