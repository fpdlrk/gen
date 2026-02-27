export type PropKind =
  | "string"
  | "number"
  | "boolean"
  | "enum"
  | "union"
  | "function"
  | "ReactNode"
  | "object"
  | "array";

export type PropDef = {
  id: string;
  name: string;
  kind: PropKind;
  optional?: boolean;
  defaultValue?: string; // 코드 문자열 ("false", "'A'", "[]")
  description?: string;
  values?: string[]; // enum/union: ["'sm'","'md'"]
};

export type EventDef = {
  id: string;
  name: string;
  params: Array<{ name: string; type: string }>;
  returnType?: string;
  description?: string;
};

export type ComponentPreset = {
  id: string;
  label: string;
  tag: "input" | "button" | "select" | "textarea" | "custom";
  meta?: {
    inputType?: "text" | "number" | "password" | "email" | "search" | "checkbox" | "radio";
  };
  props: PropDef[];
  events: EventDef[];
};

const p = (name: string, kind: PropKind, opt = true, dv?: string, desc?: string): PropDef => ({
  id: crypto.randomUUID(),
  name,
  kind,
  optional: opt,
  defaultValue: dv,
  description: desc,
});

const e = (name: string, params: EventDef["params"], desc?: string, rt = "void"): EventDef => ({
  id: crypto.randomUUID(),
  name,
  params,
  returnType: rt,
  description: desc,
});

export const PRESETS: ComponentPreset[] = [
  // 1) Checkbox
  {
    id: "checkbox",
    label: "Checkbox",
    tag: "input",
    meta: { inputType: "checkbox" },
    props: [
      p("checked", "boolean", true, "false", "체크 여부"),
      p("disabled", "boolean", true, "false"),
      // 빈 ''이면 미리보기에서 '라벨 없음'만 보여서 디버깅이 불편 -> 기본 라벨 제공
      p("label", "string", true, "'Checkbox'", "라벨 텍스트"),
      // name은 화면에 안 보이는 속성이지만 폼용으로 중요 -> 기본값 제공
      p("name", "string", true, "'checkbox1'", "폼 name"),
    ],
    events: [e("onChange", [{ name: "checked", type: "boolean" }], "체크 변경")],
  },

  // 2) Radio
  {
    id: "radio",
    label: "Radio",
    tag: "input",
    meta: { inputType: "radio" },
    props: [
      // radio는 보통 checked를 직접 쓰기보다 value/name 그룹이 핵심이라 optional로 두는 게 자연스러움
      p("checked", "boolean", true, "false"),
      p("disabled", "boolean", true, "false"),
      p("value", "string", true, "'a'"),
      p("name", "string", true, "'radio1'"),
      p("label", "string", true, "'Radio'", "라벨 텍스트"),
    ],
    events: [e("onChange", [{ name: "value", type: "string" }], "선택 변경")],
  },

  // 3) Text Input
  {
    id: "text-input",
    label: "Text Input",
    tag: "input",
    meta: { inputType: "text" },
    props: [
      p("value", "string", true, "''"),
      p("defaultValue", "string", true, "'Hello'"),
      p("placeholder", "string", true, "'Type here...'", "플레이스홀더"),
      p("disabled", "boolean", true, "false"),
      p("name", "string", true, "'text1'", "폼 name"),
    ],
    events: [e("onChange", [{ name: "value", type: "string" }], "값 변경")],
  },

  // 4) Number Input
  {
    id: "number-input",
    label: "Number Input",
    tag: "input",
    meta: { inputType: "number" },
    props: [
      p("value", "number", true, "0"),
      p("defaultValue", "number", true, "0"),
      p("min", "number", true, "0"),
      p("max", "number", true, "100"),
      p("step", "number", true, "1"),
      p("disabled", "boolean", true, "false"),
      p("name", "string", true, "'number1'", "폼 name"),
    ],
    events: [e("onChange", [{ name: "value", type: "number" }], "값 변경")],
  },

  // 5) Password Input
  {
    id: "password-input",
    label: "Password Input",
    tag: "input",
    meta: { inputType: "password" },
    props: [
      p("value", "string", true, "''"),
      p("placeholder", "string", true, "'Password...'", "플레이스홀더"),
      p("disabled", "boolean", true, "false"),
      p("name", "string", true, "'password1'", "폼 name"),
    ],
    events: [e("onChange", [{ name: "value", type: "string" }], "값 변경")],
  },

  // 6) Textarea
  {
    id: "textarea",
    label: "Textarea",
    tag: "textarea",
    props: [
      p("value", "string", true, "''"),
      p("defaultValue", "string", true, "'Long text...'", "기본값"),
      p("placeholder", "string", true, "'Write...'", "플레이스홀더"),
      p("rows", "number", true, "3"),
      p("disabled", "boolean", true, "false"),
      p("name", "string", true, "'textarea1'", "폼 name"),
    ],
    events: [e("onChange", [{ name: "value", type: "string" }], "값 변경")],
  },

  // 7) Select
  {
    id: "select",
    label: "Select",
    tag: "select",
    props: [
      p("value", "string", true, "'a'"),
      p("disabled", "boolean", true, "false"),
      p("name", "string", true, "'select1'", "폼 name"),
      p("placeholder", "string", true, "'선택하세요'", "플레이스홀더"),
      {
        id: crypto.randomUUID(),
        name: "options",
        kind: "array",
        optional: true,
        defaultValue: `[
  { label: "Option A", value: "a" },
  { label: "Option B", value: "b" }
]`,
        description: "옵션 리스트(미리보기에서는 label/value로 해석)",
      },
    ],
    events: [e("onChange", [{ name: "value", type: "string" }], "선택 변경")],
  },

  // 8) Button
  {
    id: "button",
    label: "Button",
    tag: "button",
    props: [
      p("children", "ReactNode", true, "'Button'"),
      p("disabled", "boolean", true, "false"),
      {
        id: crypto.randomUUID(),
        name: "variant",
        kind: "union",
        optional: true,
        defaultValue: "'primary'",
        values: ["'primary'", "'secondary'", "'ghost'"],
        description: "스타일 변형",
      },
      // union인데 values가 없으니 values를 명시해서 추천/자동완성에 쓰기 좋게
      {
        id: crypto.randomUUID(),
        name: "type",
        kind: "union",
        optional: true,
        defaultValue: "'button'",
        values: ["'button'", "'submit'", "'reset'"],
        description: "button | submit | reset",
      },
    ],
    events: [e("onClick", [], "클릭")],
  },

  // 9) Toggle Switch
  // ✅ 단일 소스 목적: custom 제거, input checkbox로 통일
  {
    id: "toggle",
    label: "Toggle Switch",
    tag: "input",
    meta: { inputType: "checkbox" },
    props: [
      p("checked", "boolean", true, "false", "토글 상태"),
      p("disabled", "boolean", true, "false"),
      p("label", "string", true, "'Toggle'", "라벨 텍스트"),
      p("name", "string", true, "'toggle1'", "폼 name"),
    ],
    events: [e("onChange", [{ name: "checked", type: "boolean" }], "토글 변경")],
  },

  // 10) Badge (display)
  {
    id: "badge",
    label: "Badge",
    tag: "custom",
    props: [
      p("text", "string", true, "'Badge'"),
      {
        id: crypto.randomUUID(),
        name: "tone",
        kind: "union",
        optional: true,
        defaultValue: "'neutral'",
        values: ["'neutral'", "'success'", "'warning'", "'danger'"],
        description: "톤",
      },
    ],
    events: [],
  },

  // 11) Card (layout)
  {
    id: "card",
    label: "Card",
    tag: "custom",
    props: [p("title", "string", true, "'Card Title'"), p("children", "ReactNode", true, "'Card Content'")],
    events: [],
  },

  // 12) Divider (display)
  {
    id: "divider",
    label: "Divider",
    tag: "custom",
    props: [p("label", "string", true, "''")],
    events: [],
  },
];