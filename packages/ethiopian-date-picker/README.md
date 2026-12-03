# Ethiopian Date Picker

A React date field with an Amharic Ethiopian calendar. It renders all 13 months, including the sixth day of Pagume in leap years, and emits Gregorian date-only strings for storage and APIs.

## Use in your app

Copy this folder into a React and TypeScript project with CSS imports enabled. React 18 or later is required. The picker uses the browser's native dialog and `Intl` Ethiopian calendar support.

```tsx
import {useState} from "react";
import {EthiopianDatePicker} from "./ethiopian-date-picker/EthiopianDatePicker";

export function WorkDate() {
  const [date, setDate] = useState("2026-12-03");
  return (
    <EthiopianDatePicker
      label="የሥራ ቀን"
      value={date}
      min="2026-11-27"
      max="2026-12-03"
      onChange={setDate}
    />
  );
}
```

Use `value=""` for an empty field. Dates and the optional inclusive bounds `min` and `max` use Gregorian `YYYY-MM-DD` in Ethiopian calendar years 1 through 9990. The optional `today` prop overrides the current date in Addis Ababa. Pass `required` to have native form validation open the picker when submission needs a date. Read the selected date from controlled state when submitting.

The month buttons step across Ethiopian months. Arrow keys move by day or week within the visible month, Home and End move to the edges of the week, and Escape closes the dialog.

Override `--ethiopian-picker-ink`, `--ethiopian-picker-border`, `--ethiopian-picker-surface`, `--ethiopian-picker-tint`, `--ethiopian-picker-accent`, `--ethiopian-picker-selected-text`, or `--ethiopian-picker-focus` on an ancestor to match your app.

[MIT License](./LICENSE)
