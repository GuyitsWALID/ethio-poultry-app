"use client";

import {useEffect, useRef, useState} from "react";
import {useLocale} from "next-intl";
import {passwordPolicyError} from "@/lib/password-policy";

type Manager = {id: string; full_name: string; phone: string | null; role: "farm_manager"; is_active: true};

const en = {
  create: "Create Farm Manager", name: "Full name", email: "Work email", phone: "Phone (optional)",
  password: "Initial password", show: "Show password", hide: "Hide password", cancel: "Cancel", saving: "Creating account…",
  empty: "No active Farm Manager in this organization.",
  help: "Choose a unique password and keep it for handover. After assigning the farm, share the sign-in email and password privately. No email is sent and the password cannot be shown again.",
  created: "Account created and selected. Save the assignment below to grant farm access.",
  INVALID: "Check the name, email and phone number.",
  PASSWORD: "Use at least 12 characters with uppercase and lowercase letters, a number and a symbol.",
  EMAIL_UNAVAILABLE: "This email cannot be used. Select the existing manager if listed, or use another email.",
  FORBIDDEN: "Only the organization’s CEO can create a Farm Manager. Check your sign-in.",
  FAILED: "Account creation failed. Check the details and try again.",
  CHECK_ACCOUNT: "Creation could not be confirmed. Check Access & Users before trying again. If the manager is missing, contact your administrator.",
};
const am: typeof en = {
  create: "የእርሻ ኃላፊ መለያ ይፍጠሩ", name: "ሙሉ ስም", email: "የሥራ ኢሜይል", phone: "ስልክ (አማራጭ)",
  password: "የመጀመሪያ የይለፍ ቃል", show: "የይለፍ ቃል አሳይ", hide: "የይለፍ ቃል ደብቅ", cancel: "ይቅር", saving: "መለያ በመፍጠር ላይ…",
  empty: "በዚህ ድርጅት ውስጥ ንቁ የእርሻ ኃላፊ የለም።",
  help: "ለዚህ መለያ ብቻ የሚሆን የይለፍ ቃል ይምረጡና ለማስረከብ ይያዙት። እርሻውን ከመደቡ በኋላ ኢሜይሉንና የይለፍ ቃሉን በግል ያስረክቡ። ኢሜይል አይላክም፤ የይለፍ ቃሉም ዳግም አይታይም።",
  created: "መለያው ተፈጥሮ ተመርጧል። የእርሻ መዳረሻ ለመስጠት ከታች ያለውን ምደባ ያስቀምጡ።",
  INVALID: "ስም፣ ኢሜይልና ስልክ ቁጥር ያረጋግጡ።",
  PASSWORD: "ትልቅና ትንሽ የላቲን ፊደል፣ ቁጥርና ምልክት የያዙ ቢያንስ 12 ቁምፊዎችን ይጠቀሙ።",
  EMAIL_UNAVAILABLE: "ይህን ኢሜይል መጠቀም አይቻልም። ኃላፊው በዝርዝሩ ውስጥ ካለ ይምረጡት፤ ካልሆነ ሌላ ኢሜይል ይጠቀሙ።",
  FORBIDDEN: "መለያ መፍጠር የሚችለው የድርጅቱ ዋና ሥራ አስፈጻሚ ብቻ ነው። የገቡበትን መለያ ያረጋግጡ።",
  FAILED: "መለያውን መፍጠር አልተቻለም። መረጃውን አረጋግጠው ዳግም ይሞክሩ።",
  CHECK_ACCOUNT: "መለያው መፈጠሩን ማረጋገጥ አልተቻለም። ዳግም ከመሞከርዎ በፊት መዳረሻ እና ተጠቃሚዎችን ይመልከቱ። ኃላፊው ከሌለ አስተዳዳሪውን ያነጋግሩ።",
};

export function useManagerCopy() {
  return useLocale() === "am" ? am : en;
}

export function CreateFarmManager({onCreated, onCancel}: {onCreated: (manager: Manager) => void; onCancel: () => void}) {
  const t = useManagerCopy();
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { dialog.current?.showModal(); }, []);
  const field = "min-h-12 w-full rounded-xl border border-sand-300 bg-white px-3 text-base";
  return <dialog ref={dialog} aria-labelledby="create-manager-title" onCancel={event => {
    if (saving) event.preventDefault(); else onCancel();
  }} className="m-auto max-h-[90dvh] w-[min(94vw,32rem)] overflow-auto rounded-2xl bg-white p-6 text-forest-900 shadow-xl backdrop:bg-forest-900/60">
    <form className="grid gap-4" onSubmit={async event => {
      event.preventDefault();
      if (saving) return;
      const form = event.currentTarget;
      const fields = new FormData(form);
      if (passwordPolicyError(String(fields.get("password")))) return setError(t.PASSWORD);
      setSaving(true);
      setError("");
      setVisible(false);
      try {
        const response = await fetch("/api/governance/users", {
          method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(Object.fromEntries(fields)),
        });
        const body = await response.json();
        if (response.status === 201 && body.profile?.id) {
          form.reset();
          dialog.current?.close();
          onCreated(body.profile);
          return;
        }
        const code = response.status === 401 || response.status === 403 ? "FORBIDDEN" : body.code;
        setError(Object.hasOwn(t, code) ? t[code as keyof typeof t] : t.CHECK_ACCOUNT);
      } catch {
        setError(t.CHECK_ACCOUNT);
      } finally { setSaving(false); }
    }}>
      <h2 id="create-manager-title" className="font-display text-2xl font-semibold">{t.create}</h2>
      <fieldset disabled={saving} className="grid gap-3 text-sm">
        <label>{t.name}<input name="full_name" required maxLength={120} autoComplete="off" className={field}/></label>
        <label>{t.email}<input name="email" type="email" required maxLength={254} autoComplete="off" className={field}/></label>
        <label>{t.phone}<input name="phone" type="tel" maxLength={40} autoComplete="off" className={field}/></label>
        <label>{t.password}<input name="password" type={visible ? "text" : "password"} required minLength={12} maxLength={128} autoComplete="new-password" aria-describedby="manager-policy" className={field}/></label>
        <p id="manager-policy">{t.PASSWORD}</p>
        <button type="button" className="min-h-12 justify-self-start underline" onClick={() => setVisible(!visible)}>{visible ? t.hide : t.show}</button>
        <p className="rounded-xl bg-sand-50 p-3">{t.help}</p>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onCancel} className="min-h-12 px-3">{t.cancel}</button>
          <button type="submit" className="min-h-12 rounded-xl bg-forest-900 px-4 font-semibold text-white disabled:opacity-60">{saving ? t.saving : t.create}</button>
        </div>
      </fieldset>
    </form>
  </dialog>;
}
