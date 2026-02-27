import type { OptionRow } from "./OptionsEditor";

const safe = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

export function optionsRowsToTsLiteral(rows: OptionRow[]) {
  return `[{ ${rows
    .map((r) => `label: '${safe(r.label)}', value: '${safe(r.value)}'`)
    .join(" }, { ")} }]`;
}