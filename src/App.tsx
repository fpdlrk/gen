import React from "react";
import Editor from "@monaco-editor/react";
import "./index.css";
import { PRESETS, type ComponentPreset, type PropDef, type EventDef, type PropKind } from "./presets";
import { recommendEvent, recommendPropKind } from "./recommend";
import { generateComponentTsx } from "./generate";
import { SchemaPreview } from "./SchemaPreview";
import { OptionsEditor, type OptionRow } from "./OptionsEditor";
import { optionsRowsToTsLiteral } from "./optionsUtils";
import { btnStyle, inputStyle, miniBtnStyle } from "./uiStyles";
import { WebContainerPreview } from "./WebContainerPreview";

type Tab = "code" | "preview" | "webcontainer";

function clonePreset(p: ComponentPreset): ComponentPreset {
  return {
    ...p,
    props: p.props.map((x) => ({ ...x, values: x.values ? [...x.values] : undefined })),
    events: p.events.map((x) => ({ ...x, params: x.params.map((pp) => ({ ...pp })) })),
  };
}

function makeSafeComponentName(input: string) {
  const raw = input.trim();

  // 1) 영문/숫자/_ 외 문자는 "_"로 치환
  let s = raw.replace(/[^a-zA-Z0-9_]/g, "");
  
  s = raw.replace(/[^a-zA-Z0-9_]/g, "");

  // 2) 연속 "_" 정리
  s = s.replace(/_+/g, "_");

  // 3) 비어있으면 fallback
  if (!s) return "MyComponent";

  // 4) 첫 글자가 숫자면 prefix
  if (/^[0-9]/.test(s)) s = `C_${s}`;

  // 5) 컴포넌트 관례: 대문자로 시작
  s = s[0].toUpperCase() + s.slice(1);

  return s;
}



export default function App() {
  const [selectedId, setSelectedId] = React.useState(PRESETS[0]!.id);
  const [preset, setPreset] = React.useState<ComponentPreset>(() => clonePreset(PRESETS[0]!));
  const [componentName, setComponentName] = React.useState("MyComponent");
  const [log, setLog] = React.useState<string[]>([]);
  const [tab, setTab] = React.useState<Tab>("code");

  console.log(PRESETS)

  // options UI 전용 상태(Select에서만 보여줌)
  const [optionRows, setOptionRows] = React.useState<OptionRow[]>([
    { id: crypto.randomUUID(), label: "Option A", value: "a" },
    { id: crypto.randomUUID(), label: "Option B", value: "b" },
  ]);

  React.useEffect(() => {
    const p = PRESETS.find((x) => x.id === selectedId)!;
    const cloned = clonePreset(p);
    setPreset(cloned);
    setLog([]);

    // 프리셋이 select면 options defaultValue도 rows로 초기화
    if (cloned.id === "select") {
      const literal = optionsRowsToTsLiteral(optionRows);
      setPreset((prev) => {
        const next = clonePreset(prev);
        const optProp = next.props.find((pp) => pp.name === "options");
        if (optProp) optProp.defaultValue = literal;
        return next;
      });
    }
  }, [selectedId]);

  const pushLog = (msg: string) => setLog((prev) => [msg, ...prev].slice(0, 50));



  const previewValues = React.useMemo(() => {
  const out: Record<string, any> = {};

  for (const p of preset.props) {
    if (!p.name.trim()) continue;

    if (p.kind === "boolean") {
      out[p.name] = p.defaultValue === "true";
      continue;
    }

    if (p.kind === "number") {
      out[p.name] = Number(p.defaultValue ?? 0);
      continue;
    }

    if (p.kind === "string") {
      const raw = p.defaultValue ?? "";
      // 따옴표 제거
      if (
        (raw.startsWith("'") && raw.endsWith("'")) ||
        (raw.startsWith('"') && raw.endsWith('"'))
      ) {
        out[p.name] = raw.slice(1, -1);
      } else {
        out[p.name] = raw;
      }
      continue;
    }

    if (p.kind === "array") {
      try {
        out[p.name] = JSON.parse(p.defaultValue ?? "[]");
      } catch {
        out[p.name] = [];
      }
      continue;
    }

    out[p.name] = p.defaultValue;
  }

  return out;
}, [preset.props]);

  // const code = React.useMemo(() => generateComponentTsx(componentName, preset), [componentName, preset]);

  

  // 1️⃣ 안전한 컴포넌트 이름 만들기
  const safeComponentName = React.useMemo(
  () => makeSafeComponentName(componentName),
  [componentName]
);

  // 2️⃣ generate에 safe 이름 전달
  const code = React.useMemo(
    () => generateComponentTsx(safeComponentName, preset),
    [safeComponentName, preset]
);
  const onCopy = async () => {
    await navigator.clipboard.writeText(code);
    pushLog("✅ 코드 복사 완료");
  };

  const onLoadDefault = () => {
    const p = PRESETS.find((x) => x.id === selectedId)!;
    setPreset(clonePreset(p));
    pushLog("↩️ 기본값(프리셋) 로드");
  };

  const addProp = () => {
    const next: PropDef = {
      id: crypto.randomUUID(),
      name: "",
      kind: "string",
      optional: true,
      defaultValue: "''",
      description: "",
    };
    setPreset((prev) => ({ ...prev, props: [...prev.props, next] }));
  };

  const addEvent = () => {
    const next: EventDef = {
      id: crypto.randomUUID(),
      name: "onChange",
      params: [{ name: "value", type: "string" }],
      returnType: "void",
      description: "",
    };
    setPreset((prev) => ({ ...prev, events: [...prev.events, next] }));
  };

  // ✅ options rows 변경 시 options prop defaultValue를 TS literal로 동기화(코드 생성용)
  React.useEffect(() => {
    if (preset.id !== "select") return;
    const literal = optionsRowsToTsLiteral(optionRows);

    setPreset((prev) => {
      const next = clonePreset(prev);
      const optProp = next.props.find((pp) => pp.name === "options");
      if (optProp) optProp.defaultValue = literal;
      return next;
    });
  }, [optionRows, preset.id]);

  return (
    <div style={{ padding: 16, display: "grid", gridTemplateColumns: "280px 1fr 1fr", gap: 12 }}>
      {/* 좌측 */}
      <section style={panelStyle}>
        <h3 style={hStyle}>기본 컴포넌트</h3>

        <div style={{ display: "grid", gap: 8 }}>
          <label style={labelStyle}>Preset</label>
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} style={inputStyle}>
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <label style={labelStyle}>Component Name</label>
          <input value={componentName} onChange={(e) => setComponentName(e.target.value)} style={inputStyle} />

          <div style={{ fontSize: 12, opacity: 0.8 }}>
  raw: {componentName} / safe: {safeComponentName}
</div>

          <div style={{ display: "flex", gap: 8 }}>
            <button style={btnStyle} onClick={onLoadDefault}>
              기본값 로드
            </button>
            <button style={btnStyle} onClick={onCopy}>
              코드 복사
            </button>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button style={btnStyle} onClick={addProp}>
              + prop
            </button>
            <button style={btnStyle} onClick={addEvent}>
              + event
            </button>
          </div>
        </div>

        <hr style={hrStyle} />

        <h3 style={hStyle}>로그</h3>
        <div style={logStyle}>
          {log.length === 0 ? <div style={{ opacity: 0.6 }}>아직 없음</div> : null}
          {log.map((x, i) => (
            <div key={i}>- {x}</div>
          ))}
        </div>
      </section>

      {/* 중앙: props/events + options UI */}
      <section style={panelStyle}>
        <h3 style={hStyle}>Props / Events 입력 + 추천/보완</h3>

        {/* B: select일 때 options 편집 UI 노출 */}
        {preset.id === "select" ? (
          <div style={{ marginBottom: 14 }}>
            <OptionsEditor rows={optionRows} onChange={setOptionRows} />
            <hr style={hrStyle} />
          </div>
        ) : null}

        <div style={{ display: "grid", gap: 14 }}>
          <div>
            <h4 style={h4Style}>Props</h4>
            <div style={{ display: "grid", gap: 10 }}>
              {preset.props.map((p, idx) => {
                console.log(p)
                return <div key={p.id} style={rowStyle}>
                  <div style={{ display: "grid", gridTemplateColumns: "140px 120px 90px 1fr", gap: 8, alignItems: "center" }}>
                    <input
                      placeholder="name"
                      value={p.name}
                      onChange={(e) => {
                        const name = e.target.value;
                        setPreset((prev) => {
                          const next = clonePreset(prev);
                          next.props[idx]!.name = name;
                          return next;
                        });
                      }}
                      onBlur={() => {
                        if (!p.name.trim()) return;
                        const kind = recommendPropKind(p.name);
                        setPreset((prev) => {
                          const next = clonePreset(prev);
                          next.props[idx]!.kind = kind;
                          if (kind === "boolean" && !next.props[idx]!.defaultValue) next.props[idx]!.defaultValue = "false";
                          if (kind === "number" && !next.props[idx]!.defaultValue) next.props[idx]!.defaultValue = "0";
                          return next;
                        });
                        pushLog(`🧠 prop kind 추천: ${p.name} -> ${kind}`);
                      }}
                      style={inputStyle}
                    />

                    <select
                      value={p.kind}
                      onChange={(e) => {
                        const kind = e.target.value as PropKind;
                        setPreset((prev) => {
                          const next = clonePreset(prev);
                          next.props[idx]!.kind = kind;
                          return next;
                        });
                      }}
                      style={inputStyle}
                    >
                      {["string", "number", "boolean", "ReactNode", "union", "enum", "function", "object", "array"].map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>

                    <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(p.optional)}
                        onChange={(e) => {
                          const v = e.target.checked;
                          setPreset((prev) => {
                            const next = clonePreset(prev);
                            next.props[idx]!.optional = v;
                            return next;
                          });
                        }}
                      />
                      optional
                    </label>

                    <input
                      placeholder="defaultValue"
                      value={p.defaultValue ?? ""}
                      onChange={(e) => {
                        const dv = e.target.value;
                        setPreset((prev) => {
                          const next = clonePreset(prev);
                          next.props[idx]!.defaultValue = dv;
                          return next;
                        });
                      }}
                      style={inputStyle}
                    />
                  </div>

                  <div style={{ marginTop: 6, display: "flex", gap: 8, alignItems: "center" }}>
                    <input
                      placeholder="description"
                      value={p.description ?? ""}
                      onChange={(e) => {
                        const d = e.target.value;
                        setPreset((prev) => {
                          const next = clonePreset(prev);
                          next.props[idx]!.description = d;
                          return next;
                        });
                      }}
                      style={{ ...inputStyle, flex: 1 }}
                    />
                    <button
                      style={miniBtnStyle}
                      onClick={() => setPreset((prev) => ({ ...prev, props: prev.props.filter((x) => x.id !== p.id) }))}
                    >
                      삭제
                    </button>
                  </div>

                  {(p.kind === "union" || p.kind === "enum") ? (
                    <div style={{ marginTop: 6, display: "grid", gap: 6 }}>
                      <div style={{ fontSize: 12, opacity: 0.8 }}>
                        values (예: <code>'sm'</code>, <code>'md'</code>)
                      </div>
                      <input
                        value={(p.values ?? []).join(",")}
                        onChange={(e) => {
                          const arr = e.target.value
                            .split(",")
                            .map((x) => x.trim())
                            .filter(Boolean);
                          setPreset((prev) => {
                            const next = clonePreset(prev);
                            next.props[idx]!.values = arr;
                            return next;
                          });
                        }}
                        style={inputStyle}
                      />
                    </div>
                  ) : null}
                </div>
              })}
            </div>
          </div>

          <div>
            <h4 style={h4Style}>Events</h4>
            <div style={{ display: "grid", gap: 10 }}>
              {preset.events.map((ev, idx) => (
                <div key={ev.id} style={rowStyle}>
                  <div style={{ display: "grid", gridTemplateColumns: "180px 1fr 100px", gap: 8, alignItems: "center" }}>
                    <input
                      placeholder="event name (예: onChange)"
                      value={ev.name}
                      onChange={(e) => {
                        const name = e.target.value;
                        setPreset((prev) => {
                          const next = clonePreset(prev);
                          next.events[idx]!.name = name;
                          return next;
                        });
                      }}
                      onBlur={() => {
                        const rec = recommendEvent(preset, ev.name);
                        if (!rec) return;
                        setPreset((prev) => {
                          const next = clonePreset(prev);
                          next.events[idx]!.params = rec.params;
                          next.events[idx]!.returnType = rec.returnType;
                          next.events[idx]!.description = rec.description ?? next.events[idx]!.description;
                          return next;
                        });
                        pushLog(`🧠 event 추천/보완: ${ev.name}`);
                      }}
                      style={inputStyle}
                    />

                    <input
                      placeholder="params (예: value:string) — MVP는 1개"
                      value={ev.params[0] ? `${ev.params[0].name}:${ev.params[0].type}` : ""}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        const [left, right] = raw.split(":");
                        const name = (left ?? "").trim();
                        const type = (right ?? "").trim() || "any";
                        setPreset((prev) => {
                          const next = clonePreset(prev);
                          next.events[idx]!.params = name ? [{ name, type }] : [];
                          return next;
                        });
                      }}
                      style={inputStyle}
                    />

                    <button
                      style={miniBtnStyle}
                      onClick={() => setPreset((prev) => ({ ...prev, events: prev.events.filter((x) => x.id !== ev.id) }))}
                    >
                      삭제
                    </button>
                  </div>

                  <div style={{ marginTop: 6 }}>
                    <input
                      placeholder="description"
                      value={ev.description ?? ""}
                      onChange={(e) => {
                        const d = e.target.value;
                        setPreset((prev) => {
                          const next = clonePreset(prev);
                          next.events[idx]!.description = d;
                          return next;
                        });
                      }}
                      style={{ ...inputStyle, width: "100%" }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 우측: A(탭 + Monaco) + 실행 */}
      <section style={panelStyle}>
        <h3 style={hStyle}>결과</h3>

        {/* 탭 */}
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <button style={tab === "code" ? tabActiveStyle : tabStyle} onClick={() => setTab("code")}>
            Code(Monaco)
          </button>
          <button style={tab === "preview" ? tabActiveStyle : tabStyle} onClick={() => setTab("preview")}>
            Preview(안전 실행)
          </button>
          <button style={tab === "webcontainer" ? tabActiveStyle : tabStyle} onClick={() => setTab("webcontainer")}>
            WebContainer(진짜 실행)
          </button>
        </div>

        {tab === "code" ? (
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={btnStyle} onClick={onCopy}>
                코드 복사
              </button>
            </div>

            <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid rgba(255,255,255,0.12)" }}>
              <Editor
                height="520px"
                defaultLanguage="typescript"
                value={code}
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontSize: 12,
                  wordWrap: "on",
                }}
              />
            </div>
          </div>
        ) : null}

        {tab === "preview" ? (
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ fontSize: 12, opacity: 0.8 }}>스키마 기반 안전 실행(코드 eval 안함)</div>
            <div style={{ padding: 12, border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12 }}>
              <SchemaPreview preset={preset} values={previewValues} onLog={pushLog} />
            </div>
          </div>
        ) : null}

        {tab === "webcontainer" ? (
          // <WebContainerPreview componentName={componentName} generatedTsx={code} />
          <WebContainerPreview
            componentName={safeComponentName}
            generatedTsx={code}
            previewValues={previewValues}
          />
        ) : null}
      </section>
    </div>
  );
}

const panelStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 12,
  padding: 12,
  background: "rgba(255,255,255,0.03)",
};

const hStyle: React.CSSProperties = { margin: "0 0 12px", fontSize: 16 };
const h4Style: React.CSSProperties = { margin: "8px 0", fontSize: 14, opacity: 0.9 };

const labelStyle: React.CSSProperties = { fontSize: 12, opacity: 0.8 };

const hrStyle: React.CSSProperties = {
  border: "none",
  borderTop: "1px solid rgba(255,255,255,0.12)",
  margin: "14px 0",
};

const logStyle: React.CSSProperties = {
  fontFamily: "ui-monospace, SFMono-Regular",
  fontSize: 12,
  opacity: 0.85,
  display: "grid",
  gap: 6,
};

const tabStyle: React.CSSProperties = {
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(255,255,255,0.05)",
  color: "inherit",
  cursor: "pointer",
};

const tabActiveStyle: React.CSSProperties = {
  ...tabStyle,
  background: "rgba(120,170,255,0.18)",
  border: "1px solid rgba(120,170,255,0.35)",
};

const rowStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.10)",
  borderRadius: 12,
  padding: 10,
  background: "rgba(0,0,0,0.18)",
};

