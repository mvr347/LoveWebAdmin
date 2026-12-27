const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

test("a second navigation before the transition starts replaces the first", async () => {
  const frames = [];
  global.document = {
    startViewTransition(callback) {
      const done = new Promise((resolve) => frames.push(() => resolve(callback())));
      return { ready: Promise.resolve(), finished: done, updateCallbackDone: done };
    },
  };
  const { swapContent } = await import(path.resolve("src/main/resources/web/js/core/transition.js"));
  const drawn = [];
  const first = swapContent(async () => drawn.push("older"));
  const second = swapContent(async () => drawn.push("newer"));
  frames.forEach((frame) => frame());
  await Promise.all([first, second]);
  assert.deepStrictEqual(drawn, ["newer"]);
  delete global.document;
});
