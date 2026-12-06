import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {formatOperationDate} from "../src/i18n/formats.ts";

const source = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const screens = [
  "app/app/ceo/setup/page.tsx",
  "app/app/flocks/page.tsx",
  "app/app/operating-days/page.tsx",
  "app/app/users/page.tsx",
  "components/analytics/operations-analytics-control-room.tsx",
  "components/app-sidebar.tsx",
  "components/ceo/executive-control-tower.tsx",
  "components/farm-monitoring/farm-monitoring-control-room.tsx",
  "components/farm-scope-filters.tsx",
  "components/operations/operations-detail-workspace.tsx",
];

test("legacy CEO screen copy has Amharic translations for every literal lookup", async () => {
  const raw = await source("src/i18n/ceo-legacy-am.json");
  const catalog = JSON.parse(raw);
  assert.equal([...raw.matchAll(/^  "/gm)].length, Object.keys(catalog).length, "duplicate keys");
  for (const file of screens) {
    const screen = await source(`src/${file}`);
    for (const [, key] of screen.matchAll(/legacyText\("([^"]+)"\)/g)) {
      assert.match(catalog[key] ?? "", /[\u1200-\u137f]/u, `${file}: ${key}`);
    }
  }
});

test("operating dates display in Ethiopian calendar without changing the original date", () => {
  const date = "2026-12-05";
  assert.match(formatOperationDate(date, "am"), /2019/);
  assert.match(formatOperationDate(date, "en"), /2026/);
});
