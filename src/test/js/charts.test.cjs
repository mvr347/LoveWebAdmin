const test = require("node:test"),
  assert = require("node:assert/strict"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
const load = () => import(pathToFileURL(path.resolve(__dirname, "../../main/resources/web/js/core/charts.js")));

test("niceMax rounds up to a readable axis ceiling and survives empty data", async () => {
  const { niceMax } = await load();
  assert.equal(niceMax(0), 1);
  assert.equal(niceMax(NaN), 1);
  assert.equal(niceMax(7), 10);
  assert.equal(niceMax(18), 20);
  assert.equal(niceMax(230), 250);
});

test("sparkline needs two real values and never draws NaN", async () => {
  const { sparkline } = await load();
  assert.equal(sparkline([]), "");
  assert.equal(sparkline([5]), "");
  assert.equal(sparkline([NaN, null, 3]), "");
  const svg = sparkline([1, 2, 3]);
  assert.match(svg, /<polyline/);
  assert.doesNotMatch(svg, /NaN/);
  assert.doesNotThrow(() => sparkline([4, 4, 4]));
});

test("topList escapes labels and keeps a visible bar for small shares", async () => {
  const { topList } = await load();
  const html = topList([{ label: "<img src=x onerror=1>", count: 1000 }, { label: "b", count: 1 }]);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
  assert.match(html, /width:100\.0%/);
  assert.match(html, /width:2\.0%|width:2%/);
  assert.match(topList([]), /Нет данных/);
});

test("heatmap marks missing hours as empty instead of zero", async () => {
  const { heatmap } = await load();
  assert.match(heatmap([]), /Нет измерений/);
  const grid = Array.from({ length: 7 }, () => Array(24).fill(null));
  grid[0][5] = 4;
  const html = heatmap(grid);
  assert.match(html, /data-empty="0"/);
  assert.match(html, /data-empty="1"/);
});

test("formatNumber returns a dash for non-numbers", async () => {
  const { formatNumber } = await load();
  assert.equal(formatNumber(null), "—");
  assert.equal(formatNumber(undefined), "—");
  assert.equal(formatNumber(NaN), "—");
});
