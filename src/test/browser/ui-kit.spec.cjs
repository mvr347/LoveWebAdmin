const { test, expect } = require("@playwright/test");

async function open(page, width = 1440) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/preview/");
  await expect(page.locator("#app")).toContainText("PreviewOwner");
}

test("breadcrumb category is a real button and returns to the start of its category", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.navigateTo("web-journal"));
  await expect(page.locator("#topbar-page-title")).toHaveText("Веб-журнал");
  const crumb = page.locator("#breadcrumb-category");
  await expect(crumb).toHaveText("Журнал");
  expect(await crumb.evaluate((el) => el.tagName)).toBe("BUTTON");
  await crumb.click();
  await expect(page.locator("#topbar-page-title")).toHaveText("Игровой журнал");
});

test("opening a page reveals its group even after the user collapsed it", async ({ page }) => {
  await open(page);
  const trigger = page.locator('[data-kumo-accordion="dash"]').first();
  await expect(page.locator('#sidebar-nav [data-nav="database"]').first()).toBeVisible();
  await trigger.click();
  await expect(page.locator(".kumo-collapsible").first()).toHaveAttribute("data-open", "false");
  await page.evaluate(() => window.navigateTo("database"));
  await expect(page.locator("#topbar-page-title")).toHaveText("Информация");
  await expect(page.locator(".kumo-collapsible").first()).toHaveAttribute("data-open", "true");
  await expect(page.locator('#sidebar-nav [data-nav="database"]').first()).toBeVisible();
});

test("text buttons carry only their label and there are no refresh buttons", async ({ page }) => {
  await open(page);
  for (const section of ["dashboard", "staff", "chat-filter", "database", "journal"]) {
    await page.evaluate((id) => window.navigateTo(id), section);
    await page.waitForTimeout(300);
    const bad = await page.evaluate(() =>
      [...document.querySelectorAll("#content-area button, #content-area a.secondary, #content-area a.primary")]
        .filter((el) => /^(сохранить|закрыть|создать|добавить|отмена|применить)/i.test(el.textContent.trim()))
        .filter((el) => el.querySelector("svg,.ui-button__icon") || /^[+×✕✓]/.test(el.textContent.trim()))
        .map((el) => el.textContent.trim()),
    );
    expect(bad, section).toEqual([]);
    await expect(page.getByRole("button", { name: /обновить/i })).toHaveCount(0);
  }
});

test("selected tab and selected chip are clearly distinguishable", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const bar = document.createElement("div");
    bar.id = "tab-sample";
    bar.className = "panel-tabs";
    bar.innerHTML = '<button type="button" class="active">Первая</button><button type="button">Вторая</button><button type="button">Третья</button>';
    document.querySelector("#content-area").prepend(bar);
  });
  const tabs = page.locator("#tab-sample .ui-tab");
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "false");
  const fill = (tab) => tab.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await fill(tabs.first())).not.toBe(await fill(tabs.nth(1)));
  const wrap = await page.locator("#tab-sample").evaluate((el) => getComputedStyle(el).flexWrap);
  expect(wrap).toBe("nowrap");
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
});

test("journal filters live in a funnel menu with removable chips", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.navigateTo("web-journal"));
  const trigger = page.locator(".ui-filter-trigger");
  await expect(trigger).toBeVisible();
  await expect(page.locator("dialog")).toHaveCount(0);
  await trigger.click();
  const menu = page.locator("dialog.ui-filter-menu");
  await expect(menu).toBeVisible();
  await menu.locator('[data-sub="AUTH"]').click();
  await expect(menu).toHaveCount(0);
  await expect(trigger).toHaveClass(/has-filters/);
  const chip = page.locator(".ui-filter-chip");
  await expect(chip).toContainText("Входы и выходы");
  await chip.click();
  await expect(chip).toHaveCount(0);
  await expect(trigger).not.toHaveClass(/has-filters/);
});

test("modal buttons share one height", async ({ page }) => {
  await open(page);
  await page.locator("#topbar-search-trigger").click();
  await expect(page.locator(".global-search-drawer")).toBeVisible();
  await expect(page.locator(".search-results-empty")).toHaveText("Ничего не введено");
  await page.locator('.global-search-drawer input[type="search"]').fill("жал");
  await expect(page.locator(".search-result-section").first()).toBeVisible();
  const heights = await page.locator(".modal-footer button.ui-button").evaluateAll((items) => items.map((i) => i.getBoundingClientRect().height));
  expect(new Set(heights.map(Math.round)).size).toBeLessThanOrEqual(1);
});

test("settings: navigation lives only in the sidebar, each setting is a card with its config path", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.navigateTo("settings:discord"));
  await expect(page.locator("#topbar-page-title")).toHaveText("Настройки панели");
  await expect(page.locator(".settings-nav-sidebar")).toHaveCount(0);
  await expect(page.locator("#content-area h2").first()).toHaveText("Бот и обращения");
  for (const group of ["Веб-панель", "Безопасность", "Discord"])
    await expect(page.locator(`.kumo-collapsible-trigger:has-text("${group}")`)).toBeVisible();
  const row = page.locator(".settings-row", { has: page.locator("#setting-discordPanelChannelId") });
  await expect(row.locator(".settings-meta code")).toContainText("discord.tickets.panel-channel-id");
  await expect(row.locator(".settings-restart")).toBeVisible();
  await expect(page.locator(".settings-savebar")).toBeHidden();
  await page.locator("#setting-discordPanelChannelId").fill("123456789012345678");
  await expect(page.locator(".settings-savebar")).toBeVisible();
  await expect(page.locator(".settings-savebar .primary")).toHaveText("Сохранить настройки");
  await page.locator(".settings-savebar .secondary").click();
  await expect(page.locator(".settings-savebar")).toBeHidden();
  await expect(page.locator("#setting-discordPanelChannelId")).toHaveValue("");
});
