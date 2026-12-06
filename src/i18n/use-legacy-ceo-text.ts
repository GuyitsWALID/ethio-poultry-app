"use client";

import {useLocale} from "next-intl";
import {useCallback} from "react";
import am from "./ceo-legacy-am.json";

export function useLegacyCeoText() {
  const locale = useLocale();
  return useCallback((message: string) => locale === "am" && Object.prototype.hasOwnProperty.call(am, message)
    ? am[message as keyof typeof am]
    : message, [locale]);
}
