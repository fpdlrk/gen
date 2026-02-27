import React from "react";
import { WebContainer } from "@webcontainer/api";

/**
 * WebContainer에서 Vite+React를 실제로 띄워서 실행
 * - 최초 1회: boot -> npm i -> dev server 실행
 * - 이후: Generated.tsx 파일만 덮어쓰기 => Vite HMR 반영(대부분 자동)
 */
export function WebContainerPreview(props: {
  componentName: string;
  generatedTsx: string;
  previewValues: Record<string, any>;
}) {
  const { componentName, generatedTsx, previewValues } = props;

  const wcRef = React.useRef<WebContainer | null>(null);
  const [url, setUrl] = React.useState<string>("");
  const [status, setStatus] = React.useState<string>("대기");
  const [logs, setLogs] = React.useState<string[]>([]);
  const [ready, setReady] = React.useState<boolean>(false);

  const pushLog = (line: string) => setLogs((p) => [line, ...p].slice(0, 200));

  const mountIfNeeded = React.useCallback(async () => {
    if (wcRef.current) return wcRef.current;

    setStatus("WebContainer boot...");
    const wc = await WebContainer.boot();
    wcRef.current = wc;

    // Vite+React 최소 프로젝트 파일 마운트
    setStatus("파일 마운트...");
    await wc.mount(makeProjectFiles(componentName, generatedTsx, previewValues));

    // 의존성 설치
    setStatus("npm install...");
    const install = await wc.spawn("npm", ["install"]);
    install.output.pipeTo(
      new WritableStream({
        write(data) {
          pushLog(String(data).trimEnd());
        },
      })
    );
    const installExit = await install.exit;
    if (installExit !== 0) {
      setStatus("npm install 실패");
      throw new Error("npm install failed");
    }

    // dev server 실행
    setStatus("dev server 실행...");
    const dev = await wc.spawn("npm", ["run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]);
    dev.output.pipeTo(
      new WritableStream({
        write(data) {
          pushLog(String(data).trimEnd());
        },
      })
    );

    // server-ready 이벤트로 URL 받기
    wc.on("server-ready", (port, url) => {
      setUrl(url);
      setStatus(`실행 중 (port=${port})`);
      setReady(true);
    });

    return wc;
  }, [componentName, generatedTsx, previewValues]);

  const run = React.useCallback(async () => {
    try {
      setLogs([]);
      setReady(false);
      setUrl("");
      await mountIfNeeded();
    } catch (err: any) {
      setStatus(`에러: ${err?.message ?? String(err)}`);
      pushLog(String(err));
    }
  }, [mountIfNeeded]);

  const hotUpdate = React.useCallback(async () => {
    // 실행 중이면 Generated.tsx만 업데이트해서 HMR 유도
    const wc = wcRef.current;
    if (!wc) return;

    setStatus("코드 업데이트 중...");
    // await wc.fs.writeFile("/src/Generated.tsx", generatedTsx);
    await wc.fs.writeFile("/src/Generated.tsx", generatedTsx);
    await wc.fs.writeFile("/src/previewProps.ts", makePreviewPropsFileContents(previewValues));
    // Vite는 파일 변경을 감지하고 HMR 갱신(대부분 자동)
    setStatus("실행 중 (업데이트 반영)");
  }, [generatedTsx, previewValues]);

  // generatedTsx 변경 시, 실행 중이면 hot update
  React.useEffect(() => {
    if (!wcRef.current) return;
    hotUpdate();
  }, [generatedTsx, hotUpdate]);
  

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button style={btnStyle} onClick={run}>
          WebContainer 실행(진짜 실행)
        </button>
        <div style={{ fontSize: 12, opacity: 0.8 }}>상태: {status}</div>
      </div>

      {url ? (
        <iframe
          title="webcontainer-preview"
          src={url}
          style={{
            width: "100%",
            height: 420,
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "rgba(0,0,0,0.2)",
          }}
        />
      ) : (
        <div style={{ fontSize: 12, opacity: 0.7 }}>
          아직 실행 전이야. 버튼을 누르면 브라우저 안에서 Vite 서버가 뜨고 iframe에 렌더링돼.
        </div>
      )}

      <details open>
        <summary style={{ cursor: "pointer", fontSize: 12, opacity: 0.85 }}>로그</summary>
        <div
          style={{
            marginTop: 8,
            maxHeight: 220,
            overflow: "auto",
            padding: 10,
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "rgba(0,0,0,0.25)",
            fontFamily: "ui-monospace, SFMono-Regular",
            fontSize: 12,
            whiteSpace: "pre-wrap",
          }}
        >
          {logs.length ? logs.join("\n") : "(로그 없음)"}
        </div>
      </details>

      {ready ? (
        <div style={{ fontSize: 12, opacity: 0.75 }}>
          ✅ 실행됨. 이제 생성 코드가 바뀌면 <code>/src/Generated.tsx</code>가 덮어써지면서 HMR로 반영돼.
        </div>
      ) : null}
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(255,255,255,0.06)",
  color: "inherit",
  cursor: "pointer",
};

function makeProjectFiles(componentName: string, generatedTsx: string, previewValues: Record<string, any>) {
  // WebContainer 내부 파일 시스템 구조
  // - React/Vite 프로젝트를 최소로 구성해서 iframe에서 렌더
  const pkg = {
    name: "wc-preview",
    private: true,
    type: "module",
    scripts: {
      dev: "vite",
    },
    dependencies: {
      react: "^18.3.1",
      "react-dom": "^18.3.1",
    },
    devDependencies: {
      vite: "^5.4.0",
      "@vitejs/plugin-react": "^4.3.0",
      typescript: "^5.5.0",
    },
  };

  

  const viteConfig = `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});`;

  const tsconfig = `{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "skipLibCheck": true,
    "types": ["vite/client"]
  }
}`;

  const indexHtml = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Preview</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>`;

  const mainTsx = `import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);`;

  // Generated.tsx는 바깥 앱에서 생성한 컴포넌트 코드 그대로 사용
  // (단, export function 이름은 componentName이어야 함)
  const generatedFile = generatedTsx;

  // App.tsx: 생성 컴포넌트를 실제로 렌더하고 이벤트 로그도 화면에 출력
  const appTsx = `import React from "react";
import { ${componentName} } from "./Generated";
import { previewProps } from "./previewProps";

export default function App() {
  const [log, setLog] = React.useState<string[]>([]);
  const push = (x: string) => setLog((p) => [x, ...p].slice(0, 20));

  const [checked, setChecked] = React.useState<boolean>(Boolean((previewProps as any).checked));
  const [value, setValue] = React.useState<any>((previewProps as any).value ?? "");

  // previewProps가 업데이트될 때 UI 상태도 동기화
  React.useEffect(() => {
    setChecked(Boolean((previewProps as any).checked));
    setValue((previewProps as any).value ?? "");
  }, [(previewProps as any).checked, (previewProps as any).value]);

  const props: any = {
    ...previewProps,
    checked,
    value,
    onChange: (v: any) => {
      push("onChange: " + JSON.stringify(v));
      if (typeof v === "boolean") setChecked(v);
      else setValue(v);
    },
    onClick: () => push("onClick"),
  };

  return (
    <div style={{ padding: 16, fontFamily: "system-ui", display: "grid", gap: 12 }}>
      <div style={{ fontSize: 14, opacity: 0.8 }}>WebContainer 실제 실행 미리보기</div>

      <div style={{ padding: 12, border: "1px solid rgba(0,0,0,0.2)", borderRadius: 12 }}>
        <${componentName} {...props} />
      </div>

      <div style={{ fontFamily: "ui-monospace, SFMono-Regular", fontSize: 12, opacity: 0.85 }}>
        <div style={{ opacity: 0.7 }}>state: checked={String(checked)}, value={JSON.stringify(value)}</div>
        {log.length ? log.map((x, i) => <div key={i}>- {x}</div>) : <div style={{ opacity: 0.6 }}>(로그 없음)</div>}
      </div>
    </div>
  );
}
`;


  return {
    "package.json": { file: { contents: JSON.stringify(pkg, null, 2) } },
    "vite.config.ts": { file: { contents: viteConfig } },
    "tsconfig.json": { file: { contents: tsconfig } },
    "index.html": { file: { contents: indexHtml } },
    src: {
      directory: {
        "main.tsx": { file: { contents: mainTsx } },
        "App.tsx": { file: { contents: appTsx } },
        "Generated.tsx": { file: { contents: generatedFile } },
        "previewProps.ts": {
        file: { contents: makePreviewPropsFileContents(previewValues) },
      },
      },
    },
  } as any;
}

function makePreviewPropsFileContents(previewValues: Record<string, any>) {
  // JSON으로 안전하게 직렬화
  const safe = JSON.stringify(previewValues, null, 2);

  return `
export const previewProps = ${safe};
`;
}