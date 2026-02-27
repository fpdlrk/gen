import React from "react";
import type { ComponentPreset } from "./presets";
import { getInputType, getChangeMode, hasProp as hasPropRule } from "./renderRules";

/**
 * ⚠️ 안전한 실행:
 * - 생성된 TSX 문자열을 eval로 실행하지 않음
 * - 동일 스키마(preset/values)로 실제 동작하는 UI를 렌더링
 */
export function SchemaPreview(props: {
  preset: ComponentPreset;
  values: Record<string, any>;
  onLog: (msg: string) => void;
}) {
  const { preset, values, onLog } = props;

  const disabled = Boolean(values.disabled);
  const name = String(values.name ?? "");


  // 공통 상태들
  const [checked, setChecked] = React.useState<boolean>(Boolean(values.checked));
  const [text, setText] = React.useState<string>(String(values.value ?? values.defaultValue ?? ""));
  const [num, setNum] = React.useState<number>(Number(values.value ?? values.defaultValue ?? 0));
  const [selectValue, setSelectValue] = React.useState<string>(String(values.value ?? ""));
  const label = String(values.label ?? "");
  const placeholder = String(values.placeholder ?? "");

  React.useEffect(() => {
    if ("checked" in values) setChecked(Boolean(values.checked));
  }, [values.checked]);

  React.useEffect(() => {
    // text 기반 컴포넌트 동기화
    if (typeof values.value !== "undefined" || typeof values.defaultValue !== "undefined") {
      setText(String(values.value ?? values.defaultValue ?? ""));
    }
  }, [values.value, values.defaultValue]);

  const mode = getChangeMode(preset);

React.useEffect(() => {
  if ("checked" in values) setChecked(Boolean(values.checked));
}, [values.checked]);

React.useEffect(() => {
  if (mode === "number") setNum(Number(values.value ?? values.defaultValue ?? 0));
  if (mode === "value") setText(String(values.value ?? values.defaultValue ?? ""));
}, [mode, values.value, values.defaultValue]);

React.useEffect(() => {
  if (preset.tag === "select" || (preset.tag === "input" && (getInputType(preset) === "radio"))) {
    setSelectValue(String(values.value ?? ""));
  }
}, [preset.tag, preset.id, values.value]);

  // select options 파싱: MVP에서는 options를 아래 형태 중 하나로 넣어도 동작하도록 처리
  // 1) options = [{label:'A', value:'a'}]
  // 2) options = ['a','b']
  const options = React.useMemo(() => {
    const raw = values.options;
    if (!raw) return [{ label: "Option A", value: "a" }, { label: "Option B", value: "b" }];

    if (Array.isArray(raw)) {
      if (raw.length === 0) return [{ label: "Option A", value: "a" }];
      const first = raw[0];
      if (typeof first === "string") {
        return raw.map((x) => ({ label: x, value: x }));
      }
      if (typeof first === "object" && first) {
        return raw.map((x: any) => ({ label: String(x.label ?? x.value), value: String(x.value ?? x.label) }));
      }
    }
    return [{ label: "Option A", value: "a" }];
  }, [values.options]);


  const wrapWithLabel = (child: React.ReactNode) => {
    if (!hasPropRule(preset, "label")) return <>{child}</>;
    return (
      <label style={row()}>
        {child}
        {label ? <span>{label}</span> : <span style={hint()}>(label 없음)</span>}
      </label>
    );
  };

  // ✅ 1) input 계열: checkbox/toggle/text/password/number/radio 등 "type"으로 통일
  if (preset.tag === "input") {
    const type = getInputType(preset) ?? "text";
    const mode = getChangeMode(preset);

    const inputEl = (
      <input
        type={type}
        disabled={disabled}
        // name은 화면에 안 보이는 속성임. 빈 값이면 undefined 처리(원하면 제거 가능)
        name={name || undefined}
        // value / checked / placeholder는 mode에 따라 다르게 설정
        checked={mode === "checked" ? checked : undefined}
        value={mode === "value" || mode === "number" ? (mode === "number" ? String(num) : text) : undefined}
        placeholder={mode === "value" ? placeholder : undefined}
        onChange={(e) => {
          if (mode === "checked") {
            const v = e.currentTarget.checked;
            setChecked(v);
            onLog(`onChange(checked=${v})`);
            return;
          }

          if (mode === "number") {
            const v = Number(e.currentTarget.value);
            setNum(v);
            onLog(`onChange(value=${v})`);
            return;
          }

          const v = e.currentTarget.value;
          setText(v);
          onLog(`onChange(value=${v})`);
        }}
        style={ctrl()}
      />
    );

    // radio 그룹은 options가 필요하니, preset이 radio라면 options 기반 렌더
    if (type === "radio") {
      return (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={hint()}>options 기반 radio</div>
          {options.map((o) => (
            <label key={o.value} style={row()}>
              <input
                type="radio"
                disabled={disabled}
                name={name || "radio-group"}
                value={o.value}
                checked={selectValue === o.value}
                onChange={(e) => {
                  setSelectValue(e.currentTarget.value);
                  onLog(`onChange(value=${e.currentTarget.value})`);
                }}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      );
    }

    // checkbox/toggle도 결국 type="checkbox"로 동일하게 처리됨
    // (toggle을 “스위치 UI”로 보여주고 싶으면 preset.tag를 custom으로 두고 별도 렌더러를 둬야 함)
    return <div>{wrapWithLabel(inputEl)}</div>;
  }

  // ✅ 2) textarea 계열
  if (preset.tag === "textarea") {
    const rows = Number(values.rows ?? 3);

    const el = (
      <textarea
        disabled={disabled}
        name={name || undefined}
        value={text}
        rows={Number.isFinite(rows) ? rows : 3}
        placeholder={placeholder}
        onChange={(e) => {
          const v = e.currentTarget.value;
          setText(v);
          onLog(`onChange(value=${v})`);
        }}
        style={{ ...ctrl(), resize: "vertical" }}
      />
    );

    return <div>{wrapWithLabel(el)}</div>;
  }

  // ✅ 3) select 계열
  if (preset.tag === "select") {
    const el = (
      <select
        value={selectValue}
        disabled={disabled}
        name={name || undefined}
        onChange={(e) => {
          setSelectValue(e.currentTarget.value);
          onLog(`onChange(value=${e.currentTarget.value})`);
        }}
        style={ctrl()}
      >
        <option value="" disabled>
          {placeholder || "선택하세요"}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );

    return <div>{wrapWithLabel(el)}</div>;
  }

  // ✅ 4) button 계열
  if (preset.tag === "button") {
    const children = values.children ?? "Button";
    const variant = String(values.variant ?? "primary");
    const type = String(values.type ?? "button");

    return (
      <div style={{ display: "grid", gap: 10 }}>
        <div style={hint()}>{preset.label}</div>
        <button
          type={type === "submit" || type === "reset" ? (type as any) : "button"}
          disabled={disabled}
          onClick={() => onLog("onClick()")}
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.18)",
            cursor: "pointer",
            background:
              variant === "primary"
                ? "rgba(120,170,255,0.20)"
                : variant === "secondary"
                ? "rgba(255,255,255,0.08)"
                : "transparent",
            color: "inherit",
          }}
        >
          {children}
        </button>
        <div style={hint()}>
          variant={variant}, type={type}
        </div>
      </div>
    );
  }

  // ✅ 5) 그 외 tag는 미지원
  return <div style={hint()}>미리보기 미지원 프리셋(tag={String(preset.tag)})</div>;
}

// --- styles ---
const row = (): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", gap: 8 });
const hint = (): React.CSSProperties => ({ fontSize: 12, opacity: 0.75 });
const ctrl = (): React.CSSProperties => ({
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(0,0,0,0.25)",
  color: "inherit",
  outline: "none",
});