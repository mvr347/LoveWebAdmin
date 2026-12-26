const { test, expect } = require("@playwright/test");
async function ready(page) {
  await page.goto("/preview/");
  await expect(page.locator("#app")).toContainText("PreviewOwner");
}
async function database(page) {
  const desktop = page.locator('[data-nav="database"]').first();
  await (
    (await desktop.isVisible())
      ? desktop
      : page.locator('[data-compact-nav="database"]')
  ).click();
  await expect(page.locator(".ui-kpi").first()).toContainText("Пиковый онлайн");
}
test("statistics keep the period and the inspector, keeps the period and the inspector", async ({
  page,
}) => {
  await ready(page);
  await database(page);
  await page.locator(".ui-period-trigger").click();
  await page.locator('[data-period-preset="7d"]').click();
  await expect(page.locator("[data-period-label]")).toContainText("7 дней");
  await page.locator('#sidebar-nav [data-nav="database:players"]').click();
  await expect(page.locator("[data-period-label]")).toContainText("7 дней");
  await page.locator("#inspect-player-name").fill("Ada123");
  await page.locator("#btn-inspect-player").click();
  await expect(page.locator("#inspector-card-result")).toContainText("Ada123");
});
test("every statistics tab draws a chart with a tooltip and a data table", async ({
  page,
}) => {
  await ready(page);
  await database(page);
  for (const tab of ["online", "players", "performance", "moderation", "chat", "security"]) {
    await page.locator('#sidebar-nav [data-nav="database:' + tab + '"]').click();
    await expect(page.locator('#sidebar-nav [data-nav="database:' + tab + '"]')).toHaveAttribute("aria-current", "page");
    const svg = page.locator(".ui-chart svg").first();
    await expect(svg).toBeVisible();
    await expect(page.locator("#db-body")).not.toHaveAttribute("aria-busy");
    await svg.hover();
    await expect(page.locator(".ui-chart-tip").first()).toBeVisible();
    await expect(page.locator(".ui-chart-table").first()).toBeAttached();
  }
});
test("dashboard summary opens a filtered queue and case returns to that queue", async ({
  page,
}) => {
  await ready(page);
  const id = await page.evaluate(() => {
    LovePreview.model.scenario("report");
    return LovePreview.model.snapshot().reports.at(-1).id;
  });
  await page.evaluate(() => window.navigateTo("dashboard"));
  await expect(page.locator("#work-summary-cards")).toContainText(
    "Взять обращения",
  );
  await page.locator('[data-work-bucket="unassigned"]').click();
  const link = page
    .locator('#modal-overlay a[href*="kind=report"]')
    .filter({ hasText: "№" + id });
  await expect(link).toBeVisible();
  await link.click();
  await expect(
    page.locator("#modal-overlay .case-dialog-content"),
  ).toContainText("Ada123");
  await page.getByRole("button", { name: "Закрыть дело" }).click();
  await expect(page.locator("#modal-overlay .work-queue")).toBeVisible();
  await expect(
    page.locator('#modal-overlay a[href*="kind=report"]'),
  ).toHaveCount(1);
});
test("dashboard summary exposes provisional bans and leaves no polling in another section", async ({
  page,
}) => {
  await ready(page);
  await page.evaluate(() => {
    LovePreview.model.request("POST", "/api/moderation", {
      action: "ban",
      player: "Ada123",
    });
    return window.navigateTo("dashboard");
  });
  await expect(page.locator('[data-work-bucket="pending"]')).toBeVisible();
  await page.locator('[data-work-bucket="pending"]').click();
  await expect(page.locator("#modal-overlay .work-queue")).toContainText(
    "Ada123",
  );
  await page.getByRole("button", { name: "Закрыть очередь" }).click();
  await page.locator('[data-nav="journal"]').click();
  expect(
    await page.evaluate(async () => {
      const { state } = await import("/preview/js/state.js");
      return state.pollers.work_summary;
    }),
  ).toBeUndefined();
});
test("an absolute period is applied and an inverted one is refused", async ({ page }) => {
  await ready(page);
  await database(page);
  await page.locator(".ui-period-trigger").click();
  const from = page.locator('.ui-period-range [name="from"]');
  const to = page.locator('.ui-period-range [name="to"]');
  await from.fill("2026-12-10T10:00");
  await to.fill("2026-12-09T10:00");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.locator(".ui-period-error")).toContainText("позже начала");
  await to.fill("2026-12-12T10:00");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.locator("[data-period-label]")).toContainText("дек");
  await expect(page.locator(".ui-chart svg").first()).toBeVisible();
});
