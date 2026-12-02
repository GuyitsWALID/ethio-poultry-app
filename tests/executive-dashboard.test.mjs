import assert from "node:assert/strict";
import test from "node:test";

import { calculateProduction, executiveCosts, previousPeriod, summarizeSales } from "../src/lib/executive-dashboard.ts";

const daily = (overrides = {}) => ({
  record_date: "2026-08-03",
  flock_id: "flock-a",
  opening_birds: 1000,
  closing_birds: 998,
  deaths: 2,
  total_eggs: 900,
  normal_eggs: 875,
  broken_eggs: 15,
  dirty_eggs: 10,
  feed_intake_grams: 110000,
  feed_leftover_grams: 2000,
  average_egg_weight_g: 60,
  water_consumed_liters: 220,
  updated_at: "2026-08-03T15:00:00Z",
  ...overrides,
});

test("executive production uses summed eligible bird-days for HDEP and feed", () => {
  const result = calculateProduction([
    daily(),
    daily({ record_date: "2026-08-04", opening_birds: 800, closing_birds: 799, deaths: 1, total_eggs: 640, feed_intake_grams: 80000 }),
  ]);

  assert.equal(result.hdep, 85.56);
  assert.equal(result.feedPerBirdGrams, 105.56);
  assert.equal(result.trends.length, 2);
});

test("executive metrics preserve unavailable values when denominators are missing", () => {
  const result = calculateProduction([
    daily({ opening_birds: null, closing_birds: null, total_eggs: null, deaths: null, feed_intake_grams: null, average_egg_weight_g: null }),
  ]);

  assert.equal(result.hdep, null);
  assert.equal(result.mortality, null);
  assert.equal(result.feedPerBirdGrams, null);
  assert.equal(result.layerFcr, null);
  assert.equal(result.completeness, 0);
});

test("executive previous period is equal length and non-overlapping", () => {
  assert.deepEqual(previousPeriod("2026-07-01", "2026-07-31"), { dateFrom: "2026-05-31", dateTo: "2026-06-30" });
});

test("sales summary reconciles revenue, cash, receivables, and product mix", () => {
  const result = summarizeSales([
    { gross_amount: 1000, paid_amount: 700, balance_due: 300, product_category: "eggs", farm_id: "farm-a" },
    { gross_amount: 500, paid_amount: 500, balance_due: 0, product_category: "birds", farm_id: "farm-b" },
    { gross_amount: 250, paid_amount: 0, balance_due: 250, product_category: "eggs", farm_id: "farm-a" },
  ]);

  assert.equal(result.revenue, 1750);
  assert.equal(result.paid, 1200);
  assert.equal(result.receivables, 550);
  assert.equal(result.collectionRate, 68.57);
  assert.deepEqual(result.mix, [{ label: "eggs", value: 1250 }, { label: "birds", value: 500 }]);
});

test("known birds do not turn missing losses or egg grades into healthy results",()=>{
  const result=calculateProduction([daily({deaths:null,normal_eggs:null,broken_eggs:null,dirty_eggs:null})]);
  assert.equal(result.mortality,null);assert.equal(result.normalEggs,null);assert.equal(result.marketableRate,null);assert.equal(result.culls,null);
});

test("mixed production uses only layers for egg metrics and separates culls from deaths",()=>{
  const result=calculateProduction([daily({culls:3}),daily({flock_id:'broiler',culls:1,total_eggs:null,normal_eggs:null,broken_eggs:null,dirty_eggs:null,average_egg_weight_g:null,feed_intake_grams:50000})],new Set(['flock-a']));
  assert.equal(result.hdep,90);assert.equal(result.culls,4);assert.equal(result.deaths,4);assert.equal(result.birdLosses,8);assert.equal(result.layerFcr,2.04);
});

test("manual costs are not doubled or suppressed across different farms",()=>{
  const stock=[{transaction_date:'2026-08-03T20:59:00Z',transaction_type:'issue',quantity:10,unit_cost:5,category:'feed',farm_id:'a'}];
  const manual=[{category:'feed',farm_id:'a',amount:100},{category:'feed',farm_id:'b',amount:30},{category:'rent',farm_id:'a',amount:20}];
  assert.equal(executiveCosts(stock,manual,'2026-08-03','2026-08-03'),100);
  assert.equal(executiveCosts([],[],'2026-08-03','2026-08-03'),null);
  assert.equal(executiveCosts([{...stock[0],unit_cost:null}],manual,'2026-08-03','2026-08-03'),null);
  assert.equal(executiveCosts([...stock,{...stock[0],transaction_type:'return'}],manual,'2026-08-03','2026-08-03'),150);
});
