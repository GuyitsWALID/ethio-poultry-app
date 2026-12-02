import {summarizePeriod} from "./operational-analytics.ts";
import {reportTimestampBounds, reportOperatingDate, reportConsumptionCost} from "./report-safety.ts";
import type {AnalyticsDailyRow} from "./operational-analytics.ts";

export type Confidence = "actual" | "estimate" | "unavailable";

export type ExecutiveDailyRow = {
  record_date: string;
  flock_id: string;
  opening_birds: number | null;
  closing_birds: number | null;
  deaths: number | null;
  culls?: number | null;
  total_eggs: number | null;
  normal_eggs: number | null;
  broken_eggs: number | null;
  dirty_eggs: number | null;
  feed_intake_grams: number | null;
  feed_leftover_grams: number | null;
  average_egg_weight_g: number | null;
  water_consumed_liters: number | null;
  updated_at: string;
};

export function round(value: number, places = 2) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function percent(numerator: number, denominator: number) {
  return denominator > 0 ? round((numerator / denominator) * 100) : null;
}

export function previousPeriod(dateFrom: string, dateTo: string) {
  reportTimestampBounds(dateFrom, dateTo);
  const start = new Date(`${dateFrom}T00:00:00Z`);
  const end = new Date(`${dateTo}T00:00:00Z`);
  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
  const previousEnd = new Date(start);
  previousEnd.setUTCDate(previousEnd.getUTCDate() - 1);
  const previousStart = new Date(previousEnd);
  previousStart.setUTCDate(previousStart.getUTCDate() - days + 1);
  return { dateFrom: previousStart.toISOString().slice(0, 10), dateTo: previousEnd.toISOString().slice(0, 10) };
}

export function calculateProduction(rows: ExecutiveDailyRow[], layerIds: ReadonlySet<string> = new Set(rows.map(row=>row.flock_id)), expected = rows.length) {
  const evidence=rows.map(row=>({...row,culls:row.culls??null})) as AnalyticsDailyRow[];
  const summary = summarizePeriod(evidence, layerIds, expected);
  const total = (key: "normal_eggs"|"broken_eggs"|"dirty_eggs"|"water_consumed_liters", eligible = rows) => eligible.length && eligible.every(row=>row[key] != null) ? round(eligible.reduce((sum,row)=>sum+row[key]!,0)) : null;
  const layers = rows.filter(row=>layerIds.has(row.flock_id));
  const complete = rows.filter(row=>(row.opening_birds ?? row.closing_birds)!==null && row.deaths!==null && row.culls!=null && row.feed_intake_grams!==null && row.water_consumed_liters!==null && (!layerIds.has(row.flock_id) || [row.total_eggs,row.normal_eggs,row.broken_eggs,row.dirty_eggs].every(value=>value!==null))).length;
  return {...summary, mortality:summary.cumulativeMortalityPct, normalEggs:total("normal_eggs",layers), brokenEggs:total("broken_eggs",layers), dirtyEggs:total("dirty_eggs",layers), waterLiters:total("water_consumed_liters"), completeness:rows.length ? round(complete/rows.length*100) : 0,
    latestAt:rows.reduce<string|null>((latest,row)=>!latest||row.updated_at>latest?row.updated_at:latest,null),
    trends:[...new Set(rows.map(row=>row.record_date))].sort().map(date=>{const day=summarizePeriod(evidence.filter(row=>row.record_date===date),layerIds);return {date,eggs:day.eggs,hdep:day.hdep,mortality:day.cumulativeMortalityPct,feedPerBirdGrams:day.feedPerBirdGrams};}),
  };
}

export function executiveCosts(stock: Record<string,unknown>[], costs: Record<string,unknown>[], from: string, to: string) {
  reportTimestampBounds(from,to);
  const during=stock.filter(row=>{const date=reportOperatingDate(String(row.transaction_date));return date!==null&&date>=from&&date<=to;});
  const consumption=during.filter(row=>["issue","return"].includes(String(row.transaction_type)));
  const inventory=consumption.length ? reportConsumptionCost(consumption) : null;
  if(consumption.length&&inventory===null)return null;
  const categoryKey=(row:Record<string,unknown>)=>JSON.stringify([row.farm_id??null,row.category]);
  const coveredCategories=new Set(consumption.filter(row=>["feed","medicine","vaccine","vitamin","supplement","packaging"].includes(String(row.category))).map(categoryKey));
  for(const key of coveredCategories)if((reportConsumptionCost(consumption.filter(row=>categoryKey(row)===key))??0)<=0)coveredCategories.delete(key);
  // Positive net stock consumption replaces manual estimates for the same farm/category.
  const manualRows=costs.filter(row=>!coveredCategories.has(categoryKey(row)));
  const manual=manualRows.every(row=>row.amount!==null&&row.amount!==undefined&&Number.isFinite(Number(row.amount))) ? manualRows.reduce((sum,row)=>sum+Number(row.amount),0) : null;
  // No observed cost is not proof that the farm operated for free.
  if(manual===null||!consumption.length&&!costs.length)return null;
  return round((inventory??0)+manual);
}

export function summarizeSales(rows: Array<{ gross_amount: number; paid_amount: number; balance_due: number; product_category: string; farm_id: string | null }>) {
  const revenue = rows.reduce((sum, row) => sum + Number(row.gross_amount ?? 0), 0);
  const paid = rows.reduce((sum, row) => sum + Number(row.paid_amount ?? 0), 0);
  const receivables = rows.reduce((sum, row) => sum + Number(row.balance_due ?? 0), 0);
  const mix = Array.from(rows.reduce((map, row) => map.set(row.product_category, (map.get(row.product_category) ?? 0) + Number(row.gross_amount ?? 0)), new Map<string, number>()))
    .map(([label, value]) => ({ label, value: round(value) })).sort((a, b) => b.value - a.value);
  return { revenue: round(revenue), paid: round(paid), receivables: round(receivables), collectionRate: percent(paid, revenue), mix };
}
