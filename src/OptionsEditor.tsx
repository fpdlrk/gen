import React from "react";
import { inputStyle, btnStyle, miniBtnStyle } from "./uiStyles";

export type OptionRow = { id: string; label: string; value: string };

function toTsOptionsLiteral(rows: OptionRow[]) {
  // TS 객체 리터럴 문자열로 변환 (generate.ts에서 그대로 사용 가능)
  // 예: [{ label: 'A', value: 'a' }]
  const safe = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  return `[{ ${rows
    .map((r) => `label: '${safe(r.label)}', value: '${safe(r.value)}'`)
    .join(" }, { ")} }]`;
}

export function OptionsEditor(props: {
  rows: OptionRow[];
  onChange: (rows: OptionRow[]) => void;
}) {
  const { rows, onChange } = props;

  const addRow = () => {
    onChange([
      ...rows,
      { id: crypto.randomUUID(), label: `Option ${rows.length + 1}`, value: `v${rows.length + 1}` },
    ]);
  };

  const removeRow = (id: string) => onChange(rows.filter((r) => r.id !== id));

  const update = (id: string, key: "label" | "value", v: string) => {
    onChange(rows.map((r) => (r.id === id ? { ...r, [key]: v } : r)));
  };

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ fontSize: 12, opacity: 0.8 }}>
        options 편집(행 추가/삭제) → 내부적으로 <code>options</code> prop의 defaultValue를 TS 리터럴로 자동 생성
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        {rows.map((r) => (
          <div key={r.id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 80px", gap: 8 }}>
            <input
              value={r.label}
              onChange={(e) => update(r.id, "label", e.target.value)}
              placeholder="label"
              style={inputStyle}
            />
            <input
              value={r.value}
              onChange={(e) => update(r.id, "value", e.target.value)}
              placeholder="value"
              style={inputStyle}
            />
            <button style={miniBtnStyle} onClick={() => removeRow(r.id)}>
              삭제
            </button>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <button style={btnStyle} onClick={addRow}>
          + 옵션 추가
        </button>
      </div>

      <textarea
        readOnly
        value={toTsOptionsLiteral(rows)}
        style={{
          width: "100%",
          height: 90,
          borderRadius: 10,
          padding: 10,
          border: "1px solid rgba(255,255,255,0.12)",
          background: "rgba(0,0,0,0.25)",
          color: "inherit",
          fontFamily: "ui-monospace, SFMono-Regular",
          fontSize: 12,
        }}
      />
    </div>
  );
}

