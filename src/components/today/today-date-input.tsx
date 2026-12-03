"use client";

import {useLocale} from "next-intl";
import {EthiopianDatePicker} from "ethiopian-date-picker-react";
import "ethiopian-date-picker-react/styles.css";
import {OperationDateInput} from "@/components/operation-date-input";

type Props = {
  label: string;
  className: string;
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  today?: string;
  required?: boolean;
};

export function TodayDateInput({label, className, onChange, today, ...date}: Props) {
  const locale = useLocale();
  if (locale === "am") return (
    <div className="today-ethiopian-picker">
      <EthiopianDatePicker {...date} label={label} today={today} onChange={onChange}/>
    </div>
  );
  return <OperationDateInput {...date} aria-label={label} className={className} onChange={(event) => onChange(event.target.value)}/>;
}
