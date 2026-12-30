// Conversation with the person who filed the case, right in the section preview card.
// The bot delivers the text to Discord; internal staff notes are never part of it.

const TEXT_LIMIT = 1800;

/** What the staff member was typing, so a background re-read of the card does not wipe it. */
export function talkDraft(preview, id) {
  const field = preview.querySelector("[data-talk] textarea");
  if (!field || field.closest("[data-talk]").dataset.talk !== String(id)) return null;
  return { value: field.value, focused: field === document.activeElement };
}

async function readMessages(kind, id, details, api) {
  if (kind === "report")
    return (details.discussion || []).map((m) => ({ author: m.author, text: m.body }));
  if (kind === "appeal") {
    const appeal = await api("GET", `/api/appeals/${id}`);
    return (appeal.messages || []).map((m) => ({ author: m.authorName, text: m.message }));
  }
  const archive = await api("GET", `/api/cases/support/${id}/transcript?offset=0`);
  return (archive.messages || []).map((m) => ({ author: m.author, text: m.text }));
}

function send(kind, id, text, api) {
  if (kind === "appeal") return api("POST", `/api/appeals/${id}/reply`, { message: text });
  return api("POST", `/api/cases/${kind}/${id}/${kind === "report" ? "clarify" : "reply"}`, { text });
}

export function mountTalk(preview, { kind, id, details, api, showToast, kept }) {
  const box = document.createElement("section");
  box.className = "case-talk";
  box.dataset.talk = String(id);
  const title = document.createElement("h4");
  title.textContent = "Переписка с подавшим";
  const log = document.createElement("div");
  log.className = "case-talk-log";
  log.setAttribute("aria-live", "polite");
  const form = document.createElement("form");
  const field = document.createElement("textarea");
  field.required = true;
  field.minLength = 5;
  field.maxLength = TEXT_LIMIT;
  field.rows = 3;
  field.placeholder = "Сообщение игроку через бота";
  field.setAttribute("aria-label", "Сообщение игроку через бота");
  const button = document.createElement("button");
  button.type = "submit";
  button.className = "secondary";
  button.textContent = "Отправить";
  form.append(field, button);
  box.append(title, log, form);
  preview.querySelector(".case-facts").after(box);
  if (kept) {
    field.value = kept.value;
    if (kept.focused) field.focus();
  }

  const line = (text, className) => {
    const paragraph = document.createElement("p");
    paragraph.className = className;
    paragraph.textContent = text;
    return paragraph;
  };
  async function draw(source) {
    try {
      const messages = await readMessages(kind, id, source, api);
      log.replaceChildren(
        ...(messages.length
          ? messages.slice(-4).map((m) => line(`${m.author}: ${m.text}`, "case-talk-line"))
          : [line("Сообщений пока нет", "muted")]),
      );
    } catch (error) {
      log.replaceChildren(line(error.message, "reference-error"));
    }
  }
  draw(details);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    try {
      const result = await send(kind, id, field.value.trim(), api);
      field.value = "";
      if (result?.warning) showToast("Не доставлено", result.warning, "error");
      else showToast("Сообщение", "Отправлено игроку", "success");
      await draw(kind === "report" ? await api("GET", `/api/cases/report/${id}`) : details);
    } catch (error) {
      showToast("Не получилось отправить", error.message, "error");
    } finally {
      button.disabled = false;
    }
  });
}
