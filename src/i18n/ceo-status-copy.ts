const en = {
  title: "Today’s status", help: "Check each farm’s required work. Recording stays with the Farm Manager.",
  refresh: "Refresh status", retry: "Retry", loading: "Checking today’s evidence…", empty: "No farms in this scope.",
  branch: "Branch", farm: "Farm", all: "All authorized", exact: "An exact house, flock or batch scope is active.", clear: "Show all farms",
  operating: "Operating farms", complete: "Required work complete", unfinished: "Farms with unfinished work", blocked: "Setup or evidence blockers",
  noFlocks: "Farms without an active flock", closed: "Days closed", locked: "Days locked", decisions: "Pending decisions", overdue: "Overdue actions",
  manager: "Manager", unassigned: "Not assigned", birds: "Live birds", flocks: "Applicable / active flocks", work: "Required tasks complete",
  feed: "Feeding days closed", updated: "Evidence updated", unavailable: "Unavailable", noWork: "No required work",
  view: "View farm details", hide: "Hide farm details", next: "Next farms", first: "First farms", shown: "Farms shown / total",
  history: "Inspect farm records", performance: "Review farm performance", attention: "Review farm actions", approvals: "Review approvals",
  flock: "Inspect flock", opening: "Opening birds", feedKg: "Recorded feed (kg)", eggs: "Recorded eggs", water: "Recorded water (litres)",
  tasks: "Required work", finish: "Farm day review", actions: "Farm follow-up", moreActions: "More actions are available in Needs attention.",
  noActions: "No active follow-up in this farm scope.", due: "Due", past: "This page shows today only. Historical filters are available in History and Farm performance.",
  day: "Operating day", open: "Open", closedDay: "Closed", lockedDay: "Locked", evidence: "Status captured", current: "Refresh uses the current Addis Ababa day.",
  dependencies: "Finish the required flock tasks before the day can close.",
  cycles: "Inspect flocks and cycles", commercial: "Open customer pipeline",
  historyFarm: "Choose a farm to inspect its records in History.",
  addis: "Addis Ababa time", status: "Status", overdueAction: "Overdue",
  detailReady: "Farm details loaded", overviewLinks: "History and performance",
  managerTodayOff: "Managers use the separate entry pages. Completion here covers bird counts, feeding, and eggs and water. It does not certify health, supplies, or day closure.",
};
const am: typeof en = {
  title: "የዛሬ ሁኔታ", help: "የእያንዳንዱን እርሻ አስፈላጊ ሥራ ይከታተሉ። መመዝገብ የእርሻ አስተዳዳሪው ሥራ ነው።",
  refresh: "ሁኔታውን አድስ", retry: "እንደገና ሞክር", loading: "የዛሬ ማስረጃ በማረጋገጥ ላይ…", empty: "በዚህ ወሰን እርሻ የለም።",
  branch: "ቅርንጫፍ", farm: "እርሻ", all: "ሁሉም የተፈቀዱ", exact: "የተወሰነ ቤት፣ መንጋ ወይም ባች ተመርጧል።", clear: "ሁሉንም እርሻዎች አሳይ",
  operating: "እየሠሩ ያሉ እርሻዎች", complete: "አስፈላጊ ሥራቸውን ያጠናቀቁ", unfinished: "ያልተጠናቀቀ ሥራ ያላቸው", blocked: "የዝግጅት ወይም ማስረጃ እንቅፋቶች",
  noFlocks: "ንቁ መንጋ የሌላቸው እርሻዎች", closed: "የተዘጉ ቀናት", locked: "የተቆለፉ ቀናት", decisions: "ውሳኔ የሚጠብቁ", overdue: "ጊዜያቸው ያለፈ እርምጃዎች",
  manager: "አስተዳዳሪ", unassigned: "አልተመደበም", birds: "ሕያው ዶሮዎች", flocks: "ተፈጻሚ / ንቁ መንጋዎች", work: "የተጠናቀቁ አስፈላጊ ሥራዎች",
  feed: "የተዘጉ የመኖ ቀናት", updated: "ማስረጃ የታደሰበት", unavailable: "አይገኝም", noWork: "አስፈላጊ ሥራ የለም",
  view: "የእርሻ ዝርዝር አሳይ", hide: "የእርሻ ዝርዝር ደብቅ", next: "ቀጣይ እርሻዎች", first: "የመጀመሪያ እርሻዎች", shown: "የታዩ / ጠቅላላ እርሻዎች",
  history: "የእርሻ መዝገቦችን መርምር", performance: "የእርሻ አፈጻጸም ገምግም", attention: "የእርሻ እርምጃዎችን ገምግም", approvals: "ፈቃዶችን ገምግም",
  flock: "መንጋውን መርምር", opening: "የመነሻ ዶሮዎች", feedKg: "የተመዘገበ መኖ (ኪ.ግ)", eggs: "የተመዘገቡ እንቁላሎች", water: "የተመዘገበ ውሃ (ሊትር)",
  tasks: "አስፈላጊ ሥራ", finish: "የእርሻ ቀን ግምገማ", actions: "የእርሻ ቀጣይ እርምጃዎች", moreActions: "ተጨማሪ እርምጃዎች በትኩረት የሚሹ ገጽ ይገኛሉ።",
  noActions: "በዚህ እርሻ ንቁ ቀጣይ እርምጃ የለም።", due: "የመጨረሻ ጊዜ", past: "ይህ ገጽ የዛሬን ብቻ ያሳያል። ያለፉ ቀናት ማጣሪያ በታሪክ እና በእርሻ አፈጻጸም ይገኛል።",
  day: "የሥራ ቀን", open: "ክፍት", closedDay: "ዝግ", lockedDay: "የተቆለፈ", evidence: "ሁኔታው የተመዘገበበት", current: "ማደስ የአዲስ አበባን የዛሬ ቀን ይጠቀማል።",
  dependencies: "ቀኑን ከመዝጋት በፊት የመንጋውን አስፈላጊ ሥራ ያጠናቅቁ።",
  cycles: "መንጋዎችን እና ዑደቶችን መርምር", commercial: "የደንበኛ ሂደትን ክፈት",
  historyFarm: "መዝገቦቹን በታሪክ ለማየት እርሻ ይምረጡ።",
  addis: "የአዲስ አበባ ሰዓት", status: "ሁኔታ", overdueAction: "ጊዜው ያለፈ",
  detailReady: "የእርሻ ዝርዝር ታይቷል", overviewLinks: "ታሪክ እና አፈጻጸም",
  managerTodayOff: "አስተዳዳሪዎች በተለያዩ ገጾች ይመዘግባሉ። እዚህ የሚታየው ማጠናቀቂያ የዶሮ ቆጠራን፣ መኖን፣ እንቁላልን እና ውሃን ብቻ ይሸፍናል። ጤና፣ አቅርቦቶች ወይም የቀን መዘጋት አያረጋግጥም።",
};
export const ceoStatusCopy = {en, am};
export const ceoStatusTerms: Record<"en" | "am", Record<string, string>> = {
  en: {setup_needed: "Setup needed", no_active_flock: "No active flock", blocked: "Blocked", not_started: "Not started", in_progress: "In progress", complete: "Complete", needs_attention: "Needs attention", draft_on_tablet: "Draft on tablet", waiting_to_sync: "Waiting to sync", birds: "Check birds", feeding: "Record feeding", eggs_water: "Eggs and water", health_deaths: "Health and deaths", routine_supplies: "Supplies used", scheduled_work: "Scheduled checks", review_finish: "Review and finish day", NO_HOUSE: "No house configured", NO_ASSIGNED_MANAGER: "Assign a Farm Manager", ASSIGNMENT_CONFLICT: "Resolve conflicting manager assignments", OPENING_COUNT_UNAVAILABLE: "Opening count needs verification", BIRD_COUNT_REVIEW: "Bird count needs review", DAY_NOT_OPEN: "Operating day is not open"},
  am: {setup_needed: "ዝግጅት ያስፈልጋል", no_active_flock: "ንቁ መንጋ የለም", blocked: "የታገደ", not_started: "አልተጀመረም", in_progress: "በሂደት ላይ", complete: "ተጠናቋል", needs_attention: "ትኩረት ይፈልጋል", draft_on_tablet: "በታብሌት የተቀመጠ ረቂቅ", waiting_to_sync: "ማመሳሰል ይጠብቃል", birds: "ዶሮዎችን ፈትሽ", feeding: "መኖ መዝግብ", eggs_water: "እንቁላል እና ውሃ", health_deaths: "ጤና እና ሞት", routine_supplies: "የተጠቀሙት አቅርቦቶች", scheduled_work: "የታቀዱ ምርመራዎች", review_finish: "ቀኑን ገምግምና ጨርስ", NO_HOUSE: "ቤት አልተዋቀረም", NO_ASSIGNED_MANAGER: "የእርሻ አስተዳዳሪ መድብ", ASSIGNMENT_CONFLICT: "የአስተዳዳሪ ምደባ ግጭትን ፍታ", OPENING_COUNT_UNAVAILABLE: "የመነሻ ብዛት ማረጋገጥ ያስፈልጋል", BIRD_COUNT_REVIEW: "የዶሮ ብዛት ግምገማ ያስፈልጋል", DAY_NOT_OPEN: "የሥራ ቀኑ አልተከፈተም"},
};
export function ceoStatusError(code: string, am: boolean) {
  if (code === "AUTH_REQUIRED") return am ? "ክፍለ ጊዜው አልቋል። እንደገና ይግቡ።" : "Your session expired. Sign in again.";
  if (code === "ACCESS_UNAVAILABLE") return am ? "መዳረሻዎን ማረጋገጥ አልተቻለም። እንደገና ይሞክሩ።" : "Your access could not be checked. Retry.";
  if (["ACCESS_DENIED", "SCOPE_UNAVAILABLE", "ROLE_NOT_ALLOWED"].includes(code)) return am ? "ለዚህ ወሰን መዳረሻ አይገኝም።" : "Access to this scope is unavailable.";
  if (code === "FEATURE_DISABLED") return am ? "ይህ የሥራ ቦታ ጠፍቷል። ገጹን እንደገና ይክፈቱ።" : "This workspace has been disabled. Reload the page.";
  if (code === "DETAIL_UNAVAILABLE") return am ? "የተመረጠው እርሻ በዚህ ወሰን አይገኝም። ሌላ እርሻ ይምረጡ።" : "The selected farm is unavailable in this scope. Choose another farm.";
  if (code === "OPERATING_DAY_CHANGED") return am ? "በአዲስ አበባ አዲስ የሥራ ቀን ጀምሯል። የዛሬን ሁኔታ ለማየት ያድሱ።" : "A new operating day started in Addis Ababa. Refresh for today’s status.";
  if (code === "NARROW_SCOPE_REQUIRED") return am ? "አነስተኛ ቅርንጫፍ ወይም እርሻ ይምረጡ።" : "Choose a smaller branch or farm scope.";
  if (/CURSOR|CHANGED|CONFLICT/.test(code)) return am ? "ማስረጃው ተቀይሯል። ወደ መጀመሪያው እርሻ ይመለሱና ያድሱ።" : "Evidence changed. Return to the first farms and refresh.";
  if (/INVALID|SCOPE_REQUIRED/.test(code)) return am ? "ማጣሪያው ልክ አይደለም። ማጣሪያዎችን ያጽዱ።" : "These filters are invalid. Clear the filters.";
  return am ? "ሁኔታው ሊጫን አልቻለም። ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።" : "Status could not be loaded. Check your connection and retry.";
}
