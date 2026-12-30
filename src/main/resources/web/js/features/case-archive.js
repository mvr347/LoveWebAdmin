// "Журнал сайта → Архив обращений": every closed case and every case put away by hand.
import { api, esc, fmtTime, hasPerm, showToast } from "./ui.js";
import { state } from "../state.js";

const KINDS = [
  { kind: "report", label: "Жалобы", singular: "Жалоба", perm: "VIEW_REPORTS", path: "/api/reports?", page: 100 },
  { kind: "appeal", label: "Апелляции", singular: "Апелляция", perm: "VIEW_APPEALS", path: "/api/appeals?", page: 100 },
  // The support list has a fixed page size on the server.
  { kind: "support", label: "Поддержка", singular: "Обращение", perm: "VIEW_REPORTS", path: "/api/support?status=all&", page: 20 },
];

const STATUS = {
  ACCEPTED: "Принята",
  REJECTED: "Отклонена",
  APPROVED: "Одобрена",
  CLOSED: "Закрыто",
  PENDING: "Открыто",
  OPEN: "Открыто",
};

export async function renderCaseArchive(area) {
  const kinds = KINDS.filter((item) => hasPerm(item.perm));
  if (!kinds.length) {
    area.textContent = "Нет права просмотра этого раздела.";
    return;
  }
  area.innerHTML = `<div class="view-header"><div class="view-title-block"><h2>Архив обращений</h2><p>Закрытые и убранные в архив жалобы, апелляции и обращения в поддержку</p></div></div>
    <section class="card case-archive">
      <div class="case-archive-tools">
        <select data-archive-kind aria-label="Вид обращения"><option value="">Все виды</option>${kinds.map((item) => `<option value="${item.kind}">${item.label}</option>`).join("")}</select>
        <input type="search" data-archive-search placeholder="Ник или причина" aria-label="Поиск в архиве">
      </div>
      <div data-archive-list aria-live="polite"><p class="muted">Загрузка…</p></div>
      <button type="button" class="secondary" data-archive-more hidden>Показать более ранние</button>
    </section>`;
  const list = area.querySelector("[data-archive-list]"),
    more = area.querySelector("[data-archive-more]"),
    kindFilter = area.querySelector("[data-archive-kind]"),
    search = area.querySelector("[data-archive-search]"),
    generation = state.requestGeneration,
    offsets = new Map(kinds.map((item) => [item.kind, 0])),
    hidden = new Map(),
    rows = [];
  const alive = () => list.isConnected && generation === state.requestGeneration;

  function draw() {
    const query = search.value.trim().toLocaleLowerCase("ru");
    const visible = rows
      .filter((row) => !kindFilter.value || row.kind === kindFilter.value)
      .filter((row) => `${row.name} ${row.reason}`.toLocaleLowerCase("ru").includes(query))
      .sort((a, b) => b.created - a.created);
    list.innerHTML = visible.length
      ? visible
          .map(
            (row) =>
              `<a class="case-archive-row" href="/case.html?kind=${row.kind}&id=${row.id}"><strong>${esc(row.singular)} №${row.id} · ${esc(row.name)}</strong><span>${esc(row.reason)}</span><small>${esc(row.status)} · ${esc(fmtTime(row.created))}</small></a>`,
          )
          .join("")
      : '<p class="muted">В архиве пока пусто</p>';
    more.hidden = !offsets.size;
  }

  async function loadKind(item) {
    const offset = offsets.get(item.kind);
    const data = await api("GET", `${item.path}offset=${offset}&limit=${item.page}`);
    if (!hidden.has(item.kind)) {
      const ids = await api("GET", "/api/archive?kind=" + item.kind);
      hidden.set(item.kind, new Set(Array.isArray(ids) ? ids : []));
    }
    const items = Array.isArray(data) ? data : data.items || data.reports || data.appeals || [];
    for (const row of items) {
      const id = Number(row.id);
      const closed = !["PENDING", "OPEN"].includes(row.status);
      if (!closed && !hidden.get(item.kind).has(id)) continue;
      rows.push({
        kind: item.kind,
        singular: item.singular,
        id,
        name: row.targetName || row.playerName || row.nick || "Игрок",
        reason: Array.isArray(row.reasons)
          ? row.reasons.join(", ")
          : row.topicLabel || row.ruleReason || row.reason || "Пересмотр наказания",
        status: closed ? STATUS[row.status] || row.status : "Убрано в архив",
        created: Number(row.createdAt) || 0,
      });
    }
    if (items.length < item.page) offsets.delete(item.kind);
    else offsets.set(item.kind, offset + items.length);
  }

  async function load() {
    more.disabled = true;
    try {
      await Promise.all(kinds.filter((item) => offsets.has(item.kind)).map(loadKind));
      if (alive()) draw();
    } catch (error) {
      if (!alive()) return;
      showToast("Архив не загружен", error.message, "error");
      list.innerHTML = `<p class="reference-error" role="alert">${esc(error.message)}</p>`;
      more.hidden = false;
    } finally {
      more.disabled = false;
    }
  }

  kindFilter.addEventListener("change", draw);
  search.addEventListener("input", draw);
  more.addEventListener("click", load);
  await load();
}
