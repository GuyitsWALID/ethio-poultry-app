import {expect,test} from "@playwright/test";
import {build} from "esbuild";
import {readFile} from "node:fs/promises";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import {historyPeriod} from "../../src/lib/history/contracts";
import {ceoStatusCopy} from "../../src/i18n/ceo-status-copy";

test.use({channel:process.platform==="win32"?"chrome":undefined,video:"off",trace:"off",hasTouch:true});
const farmName="Long farm name / የእርሻ ስም / "+"Cooperative".repeat(8);
const farm={id:"farm-a",name:farmName,branch:"Addis",manager:{name:"Manager A"},state:"blocked",blockers:["OPENING_COUNT_UNAVAILABLE"],operatingDay:"open",activeFlocks:1,applicableFlocks:1,liveBirds:120,work:{required:5,complete:2,percent:40},feed:{closed:0,expected:1},latestEvidenceAt:null};
const other={...farm,id:"farm-b",name:"Other farm"};
const today=historyPeriod(1).to, capturedAt=today+"T10:00:00Z";
const fixture={schemaVersion:1,meta:{workDate:today,generatedAt:capturedAt,managerTodayEnabled:false},farms:[farm,other],page:{total:2,nextCursor:null},
  queues:{actions:{state:"available",overdue:1},approvals:{state:"failed"}},
  summary:{operatingFarms:2,requiredWorkCompleteFarms:0,unfinishedFarms:2,setupBlockedFarms:2,noActiveFlockFarms:0,closedFarms:0,lockedFarms:0}};
const detail={farm,flocks:[{id:"flock-a",code:"Layer A",houseLabel:"House A",batchLabel:"Batch A",openingBirds:null,feedActualKg:null,eggsWaterSummary:{totalEggs:18,waterLiters:23},tasks:[{code:"birds",required:true,applicable:true,state:"needs_attention"}]}],
  farmTasks:[],dependencies:[],actions:{items:[{id:"action-a",title:"Review opening count",status:"assigned",dueAt:today+"T09:00:00Z"}],total:1,hasMore:false}};
let script:string,css:string;

test.beforeAll(async()=>{
  const result=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import {NextIntlClientProvider} from 'next-intl';
    import {CeoStatusWorkspace} from './src/components/ceo/ceo-status-workspace';
    import en from './messages/en.json';import am from './messages/am.json';
    const locale=document.documentElement.lang;
    createRoot(document.getElementById('root')).render(<NextIntlClientProvider locale={locale} messages={locale==='am'?am:en} timeZone="Africa/Addis_Ababa"><CeoStatusWorkspace/></NextIntlClientProvider>);
  `},bundle:true,write:false,jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:"ceo-fixture-boundaries",setup(b){
    b.onResolve({filter:/^(next\/link|next\/navigation)$|farm-scope-context$/},args=>({path:args.path,namespace:"fixture"}));
    b.onLoad({filter:/.*/,namespace:"fixture"},args=>({resolveDir:process.cwd(),loader:"js",contents:args.path==="next/link"
      ? "import React from 'react';export default function Link(props){return React.createElement('a',props)}"
      : args.path==="next/navigation" ? `
        import {useSyncExternalStore} from 'react';
        const subscribe=notify=>{window.addEventListener('popstate',notify);return()=>window.removeEventListener('popstate',notify)};
        export const useSearchParams=()=>new URLSearchParams(useSyncExternalStore(subscribe,()=>window.location.search));
        export const useRouter=()=>({push(href){history.pushState(null,'',href);window.dispatchEvent(new PopStateEvent('popstate'))}});
      ` : "export const useFarmScope=()=>({branches:[],farms:[]});"}));
  }}]});
  script=result.outputFiles[0].text;
  css=(await postcss([tailwindcss()]).process(await readFile("src/app/globals.css","utf8"),{from:"src/app/globals.css"})).css;
});

for(const locale of ["en","am"] as const)test(`CEO status: ${locale} keyboard, accessible details and tablet targets`,async({page},info)=>{
  const c=ceoStatusCopy[locale];
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.route("http://ceo-fixture.test/**",async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==="/bundle.js")return route.fulfill({contentType:"text/javascript",body:script});
    if(url.pathname==="/api/ceo/workspace"){
      const selected=url.searchParams.get("detail_farm_id");
      return route.fulfill({json:{...fixture,detail:selected?{...detail,farm:selected===farm.id?farm:other}:null}});
    }
    return route.fulfill({contentType:"text/html",body:`<!doctype html><html lang="${locale}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><main id="root" class="p-4 sm:p-6"></main><script src="/bundle.js"></script></html>`});
  });
  await page.goto("http://ceo-fixture.test/app/ceo");
  const row=page.locator("article").first(), toggle=row.getByRole("button",{name:c.view});
  await expect(toggle).toHaveAttribute("aria-expanded","false");
  await expect(page.getByText(c.managerTodayOff,{exact:true})).toBeVisible();
  const controlled=await toggle.getAttribute("aria-controls");
  expect(controlled).toBeTruthy();
  await expect(page.locator(`#${controlled}`)).toBeHidden();
  await toggle.focus();await page.keyboard.press("Enter");
  const opened=row.getByRole("button",{name:c.hide});
  const region=page.getByRole("region",{name:farmName,exact:true});
  await expect(opened).toHaveAttribute("aria-expanded","true");
  await expect(opened).toBeFocused();
  await expect(region).toContainText("Layer A");
  await expect(region.getByRole("heading",{name:c.finish})).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(c.detailReady);
  const tree=await region.ariaSnapshot();
  expect(tree).toContain(c.opening);
  expect(tree).toContain(c.unavailable);
  expect(tree).toContain(c.eggs);
  expect(tree).toContain("18");
  await page.keyboard.press("Tab");
  await expect(region.getByRole("link",{name:c.history}).first()).toBeFocused();
  expect(await page.evaluate(()=>getComputedStyle(document.activeElement!).outlineStyle)).not.toBe("none");
  expect(await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  expect(await region.evaluate(node=>getComputedStyle(node).animationName)).toBe("none");
  for(const [width,height] of [[320,640],[768,1024],[1024,768]]){
    await page.setViewportSize({width,height});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for(const target of await page.locator("main :is(button,select,a):visible").all()){
      const box=await target.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(48);
      expect(box?.width).toBeGreaterThanOrEqual(48);
    }
    if(width!==320)await page.screenshot({path:info.outputPath(`ceo-${locale}-${width}x${height}.png`),fullPage:true});
  }
  await page.locator("article").nth(1).getByRole("button",{name:c.view}).tap();
  await expect(region).toHaveCount(0);
  await expect(page.getByRole("region",{name:other.name,exact:true})).toBeVisible();
  await page.goBack();
  await expect(region).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("region",{name:other.name,exact:true})).toBeVisible();
  await page.locator("article").nth(1).getByRole("button",{name:c.hide}).press("Space");
  await expect(page.locator("article").nth(1).getByRole("button",{name:c.view})).toHaveAttribute("aria-expanded","false");
});
