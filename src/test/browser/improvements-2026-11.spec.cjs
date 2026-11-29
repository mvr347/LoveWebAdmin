const { test, expect } = require("@playwright/test");

async function gotoPreview(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/preview/");
  await expect(page.locator("#app")).toContainText("PreviewOwner");
  return errors;
}

async function installChatFilterMock(page) {
  await page.evaluate(() => {
    const original = window.fetch;
    window.__cfMockWords = {
      bad: [{ word: "запрещённое", source: "config" }],
      safe: [{ word: "привет", source: "bundled" }],
      ad: [{ word: "ads.example", source: "game", addedBy: "Admin", addedAt: 1700000000 }],
    };
    window.fetch = async (input, options = {}) => {
      const url = new URL(String(input), location.href);
      if (!url.pathname.includes("/api/chatfilter/")) return original(input, options);
      let data = {};
      if (url.pathname.endsWith("/status")) {
        data = { available: true };
      } else if (url.pathname.endsWith("/words") && (!options.method || options.method === "GET")) {
        const kind = url.searchParams.get("kind") || "bad";
        data = window.__cfMockWords[kind] || [];
      } else if (url.pathname.endsWith("/words")) {
        const { kind = "bad", word } = JSON.parse(options.body || "{}");
        window.__cfMockWords[kind] ||= [];
        window.__cfMockWords[kind].push({
          word,
          source: "game",
          addedBy: "PreviewOwner",
          addedAt: 1700000000,
        });
        data = { word };
      } else if (url.pathname.endsWith("/words/remove")) {
        const { kind = "bad", word } = JSON.parse(options.body || "{}");
        window.__cfMockWords[kind] = (window.__cfMockWords[kind] || []).filter((r) => r.word !== word);
        data = { removed: true };
      }
      return new Response(JSON.stringify({ success: true, data }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
  });
}

async function nav(page, id) {
  const desktop = page.locator(`[data-nav="${id}"]`);
  await ((await desktop.isVisible())
    ? desktop
    : page.locator(`[data-compact-nav="${id}"]`)
  ).click();
}

test("chatfilter words tab renders controls cleanly without null addEventListener errors", async ({
  page,
}) => {
  const errors = await gotoPreview(page);
  await installChatFilterMock(page);
  await nav(page, "chat-filter");
  await expect(page.locator("#cf-refresh")).toBeVisible();
  await expect(page.locator("#cf-list-status")).toBeVisible();
  await expect(page.locator("#cf-filter")).toBeVisible();
  await expect(page.locator("#cf-prev")).toBeVisible();
  await expect(page.locator("#cf-next")).toBeVisible();

  await page.locator('#cf-add input[name="word"]').fill("тестслово99");
  await page.locator('#cf-add button[type="submit"]').click();
  await expect(page.locator("#cf-rows")).toContainText("тестслово99");
  expect(errors).toEqual([]);
});

test("content editor omits green connected banner and workflow stepper, keeps toolbar and single-row tablist", async ({
  page,
}) => {
  const errors = await gotoPreview(page);
  await nav(page, "content");
  await expect(page.locator("#content-kinds")).toBeVisible();
  await expect(page.locator(".content-workflow")).toHaveCount(0);
  await expect(page.locator(".content-availability")).toHaveCount(0);
  await expect(page.locator('[role="toolbar"]')).toBeVisible();

  const tabTops = await page.locator('#content-kinds [role="tab"]').evaluateAll((els) =>
    els.filter((el) => el.offsetParent !== null).map((el) => Math.round(el.getBoundingClientRect().top)),
  );
  expect(tabTops.length).toBeGreaterThan(1);
  expect(Math.max(...tabTops) - Math.min(...tabTops)).toBeLessThanOrEqual(4);

  await page.locator('#content-kinds [role="tab"]').nth(1).click();
  await expect(page.locator("#content-list")).toBeVisible();
  expect(errors).toEqual([]);
});

test("server access whitelist and operators cards render and update players cleanly", async ({
  page,
}) => {
  const errors = await gotoPreview(page);
  await nav(page, "server");
  await page.locator('#server-sub-tabs [data-sub="whitelist"]').click();

  const whitelistCard = page.locator('.server-access-card[data-access="whitelist"]');
  const opsCard = page.locator('.server-access-card[data-access="ops"]');
  await expect(whitelistCard).toBeVisible();
  await expect(opsCard).toBeVisible();
  await expect(whitelistCard.locator(".server-access-empty")).toBeVisible();

  await whitelistCard.locator(".server-access-add input").fill("Alex77");
  await whitelistCard.locator('.server-access-add button[type="submit"]').click();
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(whitelistCard.locator(".server-access-list")).toContainText("Alex77");

  await whitelistCard.locator(".server-access-list [data-remove]").first().click();
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(whitelistCard.locator(".server-access-empty")).toBeVisible();
  expect(errors).toEqual([]);
});

test("work summary has no horizontal overflow and ui-select hides native select visually", async ({
  page,
}) => {
  const errors = await gotoPreview(page);
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(vp);
    const ws = page.locator("#dashboard-work-summary");
    await expect(ws).toBeVisible();
    const metrics = await ws.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  const clip = await page
    .locator(".ui-select-native")
    .first()
    .evaluate((el) => getComputedStyle(el).clipPath);
  expect(clip).toContain("inset(50%)");
  expect(errors).toEqual([]);
});

test("dashboard quick actions exclude vanish and clear_chat and allow adding chat filter word", async ({
  page,
}) => {
  const errors = await gotoPreview(page);
  await installChatFilterMock(page);
  const quick = page.locator(".quick-actions-grid");
  await expect(quick).toBeVisible();
  await expect(quick).not.toContainText("Режим невидимки");
  await expect(quick).not.toContainText("Очистить чат");

  await page.getByRole("button", { name: /Слово в фильтр/i }).click();
  await expect(page.locator("#quick-cf-word-form")).toBeVisible();
  await page.locator('#quick-cf-word-form input[name="word"]').fill("спамтест");
  await page.locator('#quick-cf-word-form button[type="submit"]').click();
  await expect(page.locator("#quick-cf-word-status")).toContainText("спамтест");
  await page.locator("#quick-cf-open-section").click();

  await expect(page.locator("#cf-rows")).toContainText("спамтест");
  expect(errors).toEqual([]);
});

test("journal hides action filter in server mode and provides routine command toggle on COMMANDS tab", async ({
  page,
}) => {
  const errors = await gotoPreview(page);
  await nav(page, "journal");
  await expect(page.locator("#journal-filter-action")).toBeHidden();

  await page.locator('[data-sub="COMMANDS"]').click();
  const routineToggle = page.locator("#journal-show-routine");
  await expect(routineToggle).toBeVisible();
  await routineToggle.check();
  await expect(routineToggle).toBeChecked();
  expect(errors).toEqual([]);
});

test("player dossier behavior tab displays scales, adjusts points, unmutes, and records history", async ({
  page,
}) => {
  const errors = await gotoPreview(page);
  await nav(page, "server");
  await page.locator('button:has-text("ДОСЬЕ")').first().click();

  await expect(page.locator('[data-tab="behavior"]')).toBeVisible();
  await page.locator('[data-tab="behavior"]').click();
  await expect(page.locator(".behavior-cards-grid")).toBeVisible();
  await expect(page.locator("#behavior-manage-form")).toBeVisible();

  const beforeText = await page.locator(".behavior-scale-points").first().innerText();
  await page.locator("#behavior-amount").fill("250");
  await page.locator("#behavior-reason").fill("Проверка поведения");
  await page.locator("#behavior-apply-btn").click();
  await expect(page.locator(".behavior-scale-points").first()).not.toHaveText(beforeText);

  await page.locator("#behavior-unmute-btn").click();
  await page.locator("#modal-confirm-btn").last().click();
  await expect(page.locator(".modal").first()).toContainText("Снятие авто-мута");
  expect(errors).toEqual([]);
});

test("personal security settings manage trusted 2fa ip addresses", async ({ page }) => {
  const errors = await gotoPreview(page);
  await page.getByText("PreviewOwner").first().click();
  await page.locator('.settings-tab-btn[data-tab="security"]').click();

  await expect(page.locator("#sec-trusted-ips-card")).toBeVisible();
  await page.locator("#trusted-ip-input").fill("203.0.113.88");
  await page.locator("#trusted-ip-label").fill("Дом тест");
  await page.locator('#trusted-ip-add-form button[type="submit"]').click();

  await expect(page.locator("#trusted-ips-list")).toContainText("203.0.113.88");
  await expect(page.locator("#trusted-ips-list")).toContainText("Дом тест");

  await page.locator("#trusted-ips-list [data-remove-trusted-ip]").first().click();
  await expect(page.locator("#trusted-ips-list")).not.toContainText("203.0.113.88");
  expect(errors).toEqual([]);
});

test("topbar icons are wider and clearly sized, notifications modal exposes prominent create announcement button", async ({
  page,
}) => {
  const errors = await gotoPreview(page);
  for (const id of ["#topbar-notif-btn", "#topbar-theme-btn", "#topbar-settings-btn"]) {
    const box = await page.locator(id).boundingBox();
    expect(box).not.toBeNull();
    expect(box.width).toBeGreaterThanOrEqual(40);
    expect(box.height).toBeGreaterThanOrEqual(38);
  }

  await page.locator("#topbar-notif-btn").click();
  await expect(page.locator(".notif-modal-toolbar")).toBeVisible();
  const createBtn = page.locator("#btn-create-notif");
  await expect(createBtn).toBeVisible();
  await expect(createBtn).toContainText("Создать объявление");
  expect(errors).toEqual([]);
});

test("standardized settings, anticheat toolbar, and chatfilter long regex cells avoid overflow", async ({
  page,
}) => {
  const errors = await gotoPreview(page);

  await nav(page, "settings");
  await expect(page.locator(".settings-page-wrap .view-header h2")).toBeVisible();
  await expect(page.locator(".settings-page-layout .settings-nav-sidebar")).toBeVisible();

  await nav(page, "anticheat");
  const tools = page.locator(".anticheat-stream-tools");
  await expect(tools).toBeVisible();
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await installChatFilterMock(page);
  await page.evaluate(() => {
    window.__cfMockWords.bad.unshift({
      word: "(?i)(?:super_very_long_regex_pattern_without_spaces_that_used_to_stretch_columns_excessively_1234567890)",
      source: "config",
    });
  });
  await nav(page, "chat-filter");
  await expect(page.locator("#cf-tabs.workspace-primary-tabs")).toBeVisible();
  await expect(page.locator(".cf-word-cell").first()).toBeVisible();
  const cfOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(cfOverflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test("primary workspace tabs match segmented-nav tray grammar and content status omits Версия сервера", async ({
  page,
}) => {
  const errors = await gotoPreview(page);
  await installChatFilterMock(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  for (const id of ["punishments", "anticheat", "server", "chat-filter", "database", "staff"]) {
    await page.evaluate((section) => window.navigateTo(section), id);
    const bar = page.locator(".workspace-primary-tabs").first();
    await expect(bar).toBeVisible();
    const styles = await bar.evaluate((el) => {
      const barCs = getComputedStyle(el);
      const activeBtn = el.querySelector("button.active");
      const activeCs = activeBtn ? getComputedStyle(activeBtn) : null;
      return {
        borderTopWidth: barCs.borderTopWidth,
        barBg: barCs.backgroundColor,
        barWidth: el.getBoundingClientRect().width,
        parentWidth: el.parentElement.getBoundingClientRect().width,
        activeBg: activeCs?.backgroundColor || "",
      };
    });
    expect(styles.borderTopWidth).not.toBe("0px");
    expect(styles.barBg).not.toBe("rgba(0, 0, 0, 0)");
    expect(styles.barWidth).toBeLessThan(styles.parentWidth);
    expect(["rgb(196, 49, 72)", "rgb(255, 255, 255)"]).toContain(styles.activeBg);
  }

  await page.evaluate(() => window.navigateTo("content"));
  await expect(page.locator("#content-status")).toBeHidden();
  await expect(page.locator("#app")).not.toContainText("Версия сервера");
  const contentBar = page.locator("#content-kinds.content-kinds-bar");
  await expect(contentBar).toBeVisible();
  const contentStyles = await contentBar.evaluate((el) => {
    const barCs = getComputedStyle(el);
    const activeCs = getComputedStyle(el.querySelector('[aria-selected="true"]'));
    return {
      borderTopWidth: barCs.borderTopWidth,
      barWidth: el.getBoundingClientRect().width,
      parentWidth: el.parentElement.getBoundingClientRect().width,
      activeBg: activeCs.backgroundColor,
    };
  });
  expect(contentStyles.borderTopWidth).not.toBe("0px");
  expect(contentStyles.barWidth).toBeLessThan(contentStyles.parentWidth);
  expect(["rgb(196, 49, 72)", "rgb(255, 255, 255)"]).toContain(contentStyles.activeBg);

  await page.evaluate(() => window.navigateTo("anticheat"));
  await expect(page.locator("#anticheat-tabs")).toBeVisible();
  await expect(page.locator(".anticheat-stream-tools.reference-panel")).toBeVisible();
  expect(errors).toEqual([]);
});
