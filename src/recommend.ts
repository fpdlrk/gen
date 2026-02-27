import type { ComponentPreset, EventDef, PropKind } from "./presets";

/**
 * prop 이름 기반 추천 (실무에서 많이 쓰는 규칙 우선)
 */
export function recommendPropKind(propName: string): PropKind {
  const n = propName.trim().toLowerCase();
  if (!n) return "string";

  if (n === "children") return "ReactNode";
  if (["disabled", "checked", "open", "loading", "readonly", "required"].includes(n)) return "boolean";

  if (["min", "max", "step", "rows", "cols", "count", "size", "length", "index"].includes(n)) return "number";

  if (["options"].includes(n)) return "array";

  if (["className", "id", "name", "placeholder", "label", "text"].includes(n)) return "string";

  if (n === "value" || n === "defaultvalue") return "string";

  // onXxx 같은 이름은 function 가능성이 높음
  if (/^on[A-Z]/.test(propName)) return "function";

  return "string";
}

/**
 * 이벤트 시그니처 추천/보완
 * - preset 성격에 따라 onChange param이 달라야 함
 */
export function recommendEvent(preset: ComponentPreset, eventName: string): EventDef | null {
  const e = eventName.trim();
  if (!e) return null;

  const lower = e.toLowerCase();

  if (lower === "onchange") {
    // 체크/토글 계열
    if (preset.id === "checkbox" || preset.id === "toggle") {
      return {
        id: crypto.randomUUID(),
        name: "onChange",
        params: [{ name: "checked", type: "boolean" }],
        returnType: "void",
        description: "상태 변경",
      };
    }
    // number input
    if (preset.id === "number-input") {
      return {
        id: crypto.randomUUID(),
        name: "onChange",
        params: [{ name: "value", type: "number" }],
        returnType: "void",
        description: "값 변경",
      };
    }
    // select/radio/text/textarea/password
    return {
      id: crypto.randomUUID(),
      name: "onChange",
      params: [{ name: "value", type: "string" }],
      returnType: "void",
      description: "값 변경",
    };
  }

  if (lower === "onclick") {
    return {
      id: crypto.randomUUID(),
      name: "onClick",
      params: [],
      returnType: "void",
      description: "클릭",
    };
  }

  if (lower === "onsubmit") {
    return {
      id: crypto.randomUUID(),
      name: "onSubmit",
      params: [{ name: "data", type: "unknown" }],
      returnType: "void",
      description: "제출",
    };
  }

  return null;
}