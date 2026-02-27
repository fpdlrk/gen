import type { ComponentPreset, PropDef } from "./presets";
import { getInputType, getChangeMode, hasEvent, hasProp } from "./renderRules";

function normalizeDefaultValue(p: PropDef): string | undefined {
  const dv = p.defaultValue?.trim();
  if (!dv) return undefined;

  // 이미 따옴표로 감싸져 있으면 그대로 사용
  const isQuoted =
    (dv.startsWith("'") && dv.endsWith("'")) ||
    (dv.startsWith('"') && dv.endsWith('"')) ||
    (dv.startsWith("`") && dv.endsWith("`"));

  // string이면 따옴표 없을 때 자동으로 문자열 리터럴로 변환
  if (p.kind === "string") {
    if (isQuoted) return dv;
    return JSON.stringify(dv); // => "12a" 처럼 안전한 TS 문자열 리터럴 생성
  }

  // union/enum도 보통 문자열 리터럴을 기대하니, 따옴표 없으면 문자열로 감싸주기(선택)
  if ((p.kind === "union" || p.kind === "enum") && p.values?.length) {
    if (isQuoted) return dv;
    // union이 숫자 union이면 이게 방해될 수 있는데, MVP에선 문자열 union 기준으로 처리
    return JSON.stringify(dv);
  }

  // boolean/number는 그대로 (사용자가 true/1.2 등 입력)
  // 나머지도 그대로
  return dv;
}

function toTsType(p: PropDef): string {
  switch (p.kind) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "ReactNode":
      return "React.ReactNode";
    case "function":
      return "(...args: any[]) => any";
    case "enum":
    case "union":
      return p.values?.length ? p.values.join(" | ") : "string";
    case "array":
      return "any[]";
    case "object":
      return "Record<string, any>";
    default:
      return "any";
  }
}

// function hasProp(preset: ComponentPreset, name: string) {
//   return preset.props.some((p) => p.name === name);
// }
// function hasEvent(preset: ComponentPreset, name: string) {
//   return preset.events.some((e) => e.name === name);
// }

export function generateComponentTsx(componentName: string, preset: ComponentPreset): string {
  const propsLines: string[] = [];

  for (const p of preset.props) {
    const opt = p.optional ? "?" : "";
    propsLines.push(`  /** ${p.description ?? ""} */\n  ${p.name}${opt}: ${toTsType(p)};`.trimEnd());
  }

  for (const ev of preset.events) {
    const params = ev.params.map((x) => `${x.name}: ${x.type}`).join(", ");
    // 이벤트는 optional 권장
    propsLines.push(
      `  /** ${ev.description ?? ""} */\n  ${ev.name}?: (${params}) => ${ev.returnType ?? "void"};`.trimEnd()
    );
  }

  const destructureParts: string[] = [];
  for (const p of preset.props) {
    if (!p.name.trim()) continue;
    const key = p.name;
    const dv = normalizeDefaultValue(p); // 네가 이미 만든 normalizeDefaultValue 사용한다고 가정

    if (key === "name") {
      destructureParts.push(dv ? `name: inputName = ${dv}` : `name: inputName`);
    } else {
      destructureParts.push(dv ? `${key} = ${dv}` : key);
    }
  }
  for (const ev of preset.events) {
    if (!ev.name.trim()) continue;
    destructureParts.push(ev.name);
  }

  const tag = preset.tag;

  // const changeBridge = (() => {
  //   if (!hasEvent(preset, "onChange")) return "";
  //   if (preset.id === "checkbox" || preset.id === "toggle") return `onChange={(e) => onChange?.(e.currentTarget.checked)}`;
  //   if (preset.id === "number-input") return `onChange={(e) => onChange?.(Number(e.currentTarget.value))}`;
  //   return `onChange={(e) => onChange?.(e.currentTarget.value)}`;
  // })();

  const changeBridge = (() => {
    if (!hasEvent(preset, "onChange")) return "";

    const mode = getChangeMode(preset);

    if (mode === "checked") return `onChange={(e) => onChange?.(e.currentTarget.checked)}`;
    if (mode === "number") return `onChange={(e) => onChange?.(Number(e.currentTarget.value))}`;
    return `onChange={(e) => onChange?.(e.currentTarget.value)}`;
  })();

  const clickBridge = hasEvent(preset, "onClick") ? `onClick={() => onClick?.()}` : "";

  const commonAttrs = [
    hasProp(preset, "disabled") ? "disabled={disabled}" : "",
    hasProp(preset, "name") ? "name={inputName}" : "",
  ]
    .filter(Boolean)
    .join("\n        ");

  const jsx = (() => {
    if (tag === "input") {
      // const inputType =
      //   preset.meta?.inputType ??
      //   (preset.id.includes("number") ? "number" : preset.id.includes("password") ? "password" : "text");
      const inputType = getInputType(preset) ?? "text";

      const controlled =
        hasProp(preset, "value") && inputType !== "checkbox" && inputType !== "radio" ? "value={value}" : "";
      const defaultV = hasProp(preset, "defaultValue") ? "defaultValue={defaultValue}" : "";
      const placeholder = hasProp(preset, "placeholder") ? "placeholder={placeholder}" : "";

      const checked = hasProp(preset, "checked") ? "checked={checked}" : "";
      const valueForRadio = hasProp(preset, "value") && (inputType === "radio" || inputType === "checkbox") ? "value={value}" : "";

      const min = hasProp(preset, "min") ? "min={min}" : "";
      const max = hasProp(preset, "max") ? "max={max}" : "";
      const step = hasProp(preset, "step") ? "step={step}" : "";

      return `<input
        type="${inputType}"
        ${[commonAttrs, checked, controlled, defaultV, placeholder, valueForRadio, min, max, step, changeBridge]
          .filter(Boolean)
          .join("\n        ")}
      />`;
    }

    if (tag === "textarea") {
      const controlled = hasProp(preset, "value") ? "value={value}" : "";
      const defaultV = hasProp(preset, "defaultValue") ? "defaultValue={defaultValue}" : "";
      const placeholder = hasProp(preset, "placeholder") ? "placeholder={placeholder}" : "";
      const rows = hasProp(preset, "rows") ? "rows={rows}" : "";

      return `<textarea
        ${[commonAttrs, controlled, defaultV, placeholder, rows, changeBridge].filter(Boolean).join("\n        ")}
      />`;
    }

    if (tag === "select") {
      const controlled = hasProp(preset, "value") ? "value={value}" : "";

      const optMap = hasProp(preset, "options")
        ? `{(options ?? []).map((o: any, i: number) => {
          const value = String(o?.value ?? o);
          const label = String(o?.label ?? o?.value ?? o);
          return <option key={value + i} value={value}>{label}</option>;
        })}`
        : `{[]}`;

      return `<select
        ${[commonAttrs, controlled, changeBridge].filter(Boolean).join("\n        ")}
      >
        {${hasProp(preset, "placeholder") ? "placeholder" : "false"} ? <option value="" disabled>{placeholder}</option> : null}
        ${optMap}
      </select>`;
    }

    if (tag === "button") {
      const disabled = hasProp(preset, "disabled") ? "disabled={disabled}" : "";
      const type = hasProp(preset, "type") ? `type={type as any}` : `type="button"`;

      return `<button ${[type, disabled, clickBridge].filter(Boolean).join(" ")}>{children}</button>`;
    }

    // custom 최소 스켈레톤
    return `<div />`;
  })();

  // label이 있으면 감싸기
  const wrapLabel = hasProp(preset, "label");
  const labelOpen = wrapLabel ? `<label style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>` : "";
  const labelClose = wrapLabel ? `\n      {label ? <span>{label}</span> : null}\n    </label>` : "";

  const body = wrapLabel ? `${labelOpen}\n      ${jsx}${labelClose}` : jsx;

  return `import React from "react";

export type ${componentName}Props = {
${propsLines.map((x) => "  " + x.replace(/\n/g, "\n  ")).join("\n\n")}
};

export function ${componentName}({ ${destructureParts.join(", ")} }: ${componentName}Props) {
  return (
    <div>
      ${body}
    </div>
  );
}
`;
}