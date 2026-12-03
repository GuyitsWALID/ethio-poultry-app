import {expect, test} from "@playwright/test";
import {build} from "esbuild";

test.use({channel: process.platform === "win32" ? "chrome" : undefined, video: "off", trace: "off"});

test("Today picks bounded Ethiopian dates across leap-year Pagume and preserves the English input", async ({page}, testInfo) => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import {useState} from "react";
        import {createRoot} from "react-dom/client";
        import {NextIntlClientProvider} from "next-intl";
        import {TodayDateInput} from "./src/components/today/today-date-input";
        import en from "./messages/en.json";
        function Demo() {
          const [workDate, setWorkDate] = useState("2023-09-12");
          const [count, setCount] = useState(0);
          const [later, setLater] = useState("");
          return <>
            <NextIntlClientProvider locale="am" messages={{}} timeZone="Africa/Addis_Ababa">
              <div style={{width: 180, overflow: "hidden"}}>
                <TodayDateInput label="የሥራ ቀን" className="" value={workDate}
                  min="2023-09-06" today="2023-09-12" max="2023-09-12"
                  onChange={(value) => {setWorkDate(value); setCount(count + 1);}} />
              </div>
              <form onSubmit={event => {event.preventDefault(); event.currentTarget.dataset.saved = later;}}>
                <TodayDateInput label="አዲስ ቀን" className="" value={later} today="2023-09-12" required onChange={setLater} />
                <button type="submit">Save</button>
              </form>
            </NextIntlClientProvider>
            <output>{workDate}/{count}</output>
            <NextIntlClientProvider locale="en" messages={en} timeZone="Africa/Addis_Ababa">
              <TodayDateInput label="Work date" className="" value={workDate} onChange={setWorkDate} />
            </NextIntlClientProvider>
          </>;
        }
        createRoot(document.getElementById("root")).render(<Demo />);
      `,
    },
    bundle: true, write: false, jsx: "automatic", outdir: "test-results",
    define: {"process.env.NODE_ENV": '"production"'},
  });
  await page.setViewportSize({width: 320, height: 560});
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width"><div id="root"></div>');
  await page.addStyleTag({content: bundle.outputFiles.find((file) => file.path.endsWith(".css"))!.text});
  await page.addScriptTag({content: bundle.outputFiles.find((file) => file.path.endsWith(".js"))!.text});

  const trigger = page.getByRole("button", {name: /^የሥራ ቀን/});
  const dialog = page.getByRole("dialog");
  await trigger.click();
  await expect(dialog.locator("th")).toHaveText(["ሰ", "ማ", "ረ", "ሐ", "ዓ", "ቅ", "እ"]);
  await expect(dialog.getByRole("button", {name: "ዝጋ"})).toHaveText("×");
  await expect(dialog.locator('[aria-current="date"]')).toBeFocused();
  await expect(dialog.locator('[data-day="2023-09-13"]')).toBeDisabled();
  await expect(dialog.getByRole("button", {name: "ቀጣዩ ወር"})).toBeDisabled();
  await dialog.locator('[aria-current="date"]').press("Enter");
  await expect(page.locator("output")).toHaveText("2023-09-12/0");
  await expect(trigger).toBeFocused();

  await trigger.click();
  await dialog.getByRole("button", {name: "ያለፈው ወር"}).click();
  await expect(dialog.getByRole("heading")).toContainText("ጳጉሜ");
  await expect(dialog.locator("[data-day]")).toHaveCount(6);
  await expect(dialog.locator("tbody tr").last().locator("td").first()).toHaveText("6");
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(box.width).toBeLessThanOrEqual(296);
  await page.screenshot({path: testInfo.outputPath("amharic-pagume-picker.png")});
  await dialog.locator('[data-day="2023-09-10"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.locator('[data-day="2023-09-11"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.locator("output")).toHaveText("2023-09-11/1");
  await expect(page.getByLabel("Work date", {exact: true})).toHaveValue("2023-09-11");

  await page.getByRole("button", {name: "Save"}).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", {name: "ዝጋ"}).click();
  await expect(dialog).toBeHidden();
  const laterTrigger = page.getByRole("button", {name: /^አዲስ ቀን/});
  await expect(laterTrigger).toBeFocused();
  await laterTrigger.click();
  await dialog.getByRole("button", {name: "ዛሬ"}).click();
  await page.getByRole("button", {name: "Save"}).click();
  await expect(page.locator("form")).toHaveAttribute("data-saved", "2023-09-12");

  await laterTrigger.click();
  const names = new Set<string>();
  for (let month = 13; month >= 1; month--) {
    await dialog.getByRole("button", {name: "ያለፈው ወር"}).click();
    const first = new Date(Date.UTC(2022, 8, 11 + (month - 1) * 30)).toISOString().slice(0, 10);
    await expect(dialog.locator("[data-day]").first()).toHaveAttribute("data-day", first);
    await expect(dialog.locator("[data-day]")).toHaveCount(month === 13 ? 6 : 30);
    names.add(await dialog.getByRole("heading").innerText());
  }
  expect(names.size).toBe(13);
  await page.keyboard.press("Escape");
  await expect(laterTrigger).toBeFocused();
});
