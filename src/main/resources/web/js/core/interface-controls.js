import { enhancePermissionEditors } from "./permission-editor.js";
import { enhanceSelects, installSelectControls } from "./select-controls.js";
import { installFormValidation } from "./form-validation.js";
import { enhanceTabs, installTabs } from "./tabs.js";
let installed = false;
export function enhanceButtons(root = document) {
  enhancePermissionEditors();
  enhanceTabs(root);
  for (const field of root.querySelectorAll(
    ".settings-section input[type=checkbox],.modal-settings input[type=checkbox]",
  ))
    field.setAttribute("role", "switch");
  for (const pager of root.querySelectorAll(
    ".pagination,.pagination-controls,.reference-case-pager,.restriction-pagination,.punishment-pagination",
  )) {
    const controls = [...pager.querySelectorAll("button")].filter(
      (button) =>
        button.hasAttribute("data-batch") ||
        button.hasAttribute("data-page") ||
        button.hasAttribute("data-prev") ||
        button.hasAttribute("data-next") ||
        /^(предыдущая|следующая|назад|впер[её]д)$/i.test(
          button.textContent.trim(),
        ),
    );
    if (controls.length >= 2)
      pager.hidden = controls.every((button) => button.disabled);
  }
  for (const link of root.querySelectorAll('a[href*="case.html"]'))
    link.classList.add("secondary");
  for (const button of root.querySelectorAll("button,a.secondary,a.primary")) {
    if (button.matches(".reference-list-item,.settings-home-card")) continue;
    button.classList.add("ui-button");
    if (
      button.classList.contains("close-btn") ||
      button.textContent.trim() === "×"
    ) {
      button.classList.add("ui-icon-button");
      button.setAttribute(
        "aria-label",
        button.getAttribute("aria-label") || "Закрыть",
      );
      continue;
    }
    if (
      !button.matches(
        ".primary,.secondary,.danger,.filter-tag-btn,.segmented-nav-tab,.settings-tab-btn,[role=tab]",
      )
    ) {
      const label = button.textContent.trim();
      if (/^(удалить|отклонить)/i.test(label)) button.classList.add("danger");
      else if (
        (button.closest("form") && button.type === "submit") ||
        /^(сохранить|добавить|подтвердить|применить|взять)/i.test(label)
      )
        button.classList.add("primary");
    }
  }
}
export function installInterfaceControls() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  installFormValidation();
  installSelectControls();
  installTabs();
  enhanceButtons();
  let scheduled = false;
  new MutationObserver((records) => {
    if (
      !records.some(
        (record) =>
          record.type === "childList" ||
          record.target.matches?.("select,option"),
      )
    )
      return;
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      enhanceButtons();
      enhanceSelects();
    });
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "disabled",
      "selected",
      "aria-invalid",
      "aria-describedby",
    ],
  });
}
