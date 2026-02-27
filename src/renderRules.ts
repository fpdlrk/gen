import type { ComponentPreset } from "./presets";

/**
 * 단일 소스: preset -> 렌더 규칙(태그/타입/이벤트 브릿지)을 여기서만 정의
 */

export type ChangeMode = "checked" | "number" | "value";

export function getTag(preset: ComponentPreset) {
  return preset.tag; // "input" | "select" | "textarea" | "button" | ...
}

export function getInputType(preset: ComponentPreset) {
  // input 전용 타입 결정 규칙
  if (preset.tag !== "input") return undefined;

  const metaType = preset.meta?.inputType;
  if (metaType) return metaType;

  // fallback 규칙 (단일 소스)
  if (preset.id.includes("number")) return "number";
  if (preset.id.includes("password")) return "password";
  if (preset.id === "checkbox" || preset.id === "toggle") return "checkbox";

  return "text";
}

export function getChangeMode(preset: ComponentPreset): ChangeMode {
  // onChange가 어떤 값을 내보내야 하는지 단일 소스로 결정
  const inputType = getInputType(preset);

  if (preset.tag === "input") {
    if (inputType === "checkbox" || inputType === "radio") return "checked";
    if (inputType === "number") return "number";
    return "value";
  }

  if (preset.tag === "select" || preset.tag === "textarea") return "value";

  // 그 외는 기본 value
  return "value";
}

/** preset에 특정 prop이 존재하는지(단일 소스) */
export function hasProp(preset: ComponentPreset, name: string) {
  return preset.props.some((p) => p.name === name);
}

/** preset에 특정 event가 존재하는지(단일 소스) */
export function hasEvent(preset: ComponentPreset, name: string) {
  return preset.events.some((e) => e.name === name);
}