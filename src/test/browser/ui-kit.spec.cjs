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
  await page.evaluate(() => window.navigateTo("chat-filter"));
  const tabs = page.locator("#cf-tabs .ui-tab");
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "false");
  const underline = await tabs.first().evaluate((el) => getComputedStyle(el, "::after").borderBottomWidth);
  expect(parseFloat(underline)).toBeGreaterThanOrEqual(3);
  const wrap = await page.locator("#cf-tabs").evaluate((el) => getComputedStyle(el).flexWrap);
  expect(wrap).toBe("nowrap");
  await tabs.nth(1).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(2)).toBeFocused();
});

test("journal filters live in a native drawer with a counter and removable chips", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.navigateTo("web-journal"));
  const trigger = page.locator(".ui-filter-trigger");
  await expect(trigger).toBeVisible();
  await expect(page.locator("dialog")).toHaveCount(0);
  await trigger.click();
  const drawer = page.locator("dialog.ui-drawer");
  await expect(drawer).toBeVisible();
  await drawer.locator('[data-sub="AUTH"]').click();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(trigger.locator(".ui-filter-count")).toHaveText("1");
  const chip = page.locator("#journal-filter-chips .ui-filter-chip");
  await expect(chip).toContainText("Входы и выходы");
  await chip.click();
  await expect(chip).toHaveCount(0);
  await expect(trigger.locator(".ui-filter-count")).toBeHidden();
});

test("modal buttons share one height", async ({ page }) => {
  await open(page);
  await page.locator("#topbar-search-trigger").click();
  await expect(page.locator(".global-search-drawer")).toBeVisible();
  const rows = page.locator(".search-result-section");
  expect(await rows.count()).toBeGreaterThan(0);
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
