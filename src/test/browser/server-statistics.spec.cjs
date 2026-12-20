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
test("the whole database switches tabs, keeps the period and the inspector", async ({
  page,
}) => {
  await ready(page);
  await database(page);
  await page.locator(".ui-period-trigger").click();
  await page.locator('[data-period-preset="7d"]').click();
  await expect(page.locator("[data-period-label]")).toContainText("7 дней");
  await page.locator('[data-db-tab="server"]').click();
  await expect(page.locator("#db-general-content")).toContainText(
    "Аккаунты и активность",
  );
  await expect(page.locator("#db-periods")).toBeHidden();
  for (const id of ["activity", "clans", "duels", "moderation", "reports"])
    await expect(
      page.locator('[data-stat-section="' + id + '"]').first(),
    ).toBeVisible();
  await page.locator('[data-db-tab="players"]').click();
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
    await page.locator('[data-db-tab="' + tab + '"]').click();
    await expect(page.locator("#db-tab-" + tab)).toHaveAttribute("aria-selected", "true");
    const svg = page.locator(".ui-chart svg").first();
    await expect(svg).toBeVisible();
    const box = await svg.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator(".ui-chart-tip").first()).toBeVisible();
    await expect(page.locator(".ui-chart-table").first()).toBeAttached();
  }
});
test("general statistics stay usable on mobile and escape provider labels and values", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await database(page);
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = (path, options) =>
      String(path) === "/api/analytics/general"
        ? Promise.resolve(
            new Response(
              JSON.stringify({
                success: true,
                data: {
                  scope: "server",
                  sections: [
                    {
                      id: "test",
                      title: "<img src=x onerror=alert(1)>",
                      source: "Тест",
                      available: true,
                      stale: true,
                      observedAt: 100,
                      fields: { "Длинный показатель": "A".repeat(150) },
                    },
                  ],
                },
              }),
              { headers: { "Content-Type": "application/json" } },
            ),
          )
        : original(path, options);
  });
  await page.locator('[data-db-tab="server"]').click();
  await expect(page.locator("#db-general-content")).toContainText("<img src=x");
  await expect(page.locator("#db-general-content img")).toHaveCount(0);
  await expect(page.locator("#db-general-content")).toContainText(
    "Сохранённый снимок",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("a late statistics response cannot replace a newer visit to the database", async ({
  page,
}) => {
  await ready(page);
  await database(page);
  await page.evaluate(() => {
    const original = window.fetch;
    let first = true;
    window.fetch = (path, options) =>
      String(path) === "/api/analytics/general" && first
        ? ((first = false),
          new Promise(
            (resolve) =>
              (window.finishOldStats = () =>
                resolve(
                  new Response(
                    '{"success":true,"data":{"sections":[{"id":"old","title":"СТАРЫЙ ОТВЕТ","fields":{}}]}}',
                    { headers: { "Content-Type": "application/json" } },
                  ),
                )),
          ))
        : original(path, options);
  });
  await page.locator('[data-db-tab="server"]').click();
  await expect
    .poll(() => page.evaluate(() => typeof window.finishOldStats))
    .toBe("function");
  await page.locator('[data-nav="dashboard"]').click();
  await database(page);
  await page.locator('[data-db-tab="server"]').click();
  await expect(page.locator("#db-general-content")).toContainText(
    "Аккаунты и активность",
  );
  await page.evaluate(() => window.finishOldStats());
  await expect(page.locator("#db-general-content")).not.toContainText(
    "СТАРЫЙ ОТВЕТ",
  );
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
