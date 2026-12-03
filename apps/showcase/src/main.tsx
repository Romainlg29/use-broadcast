import { StrictMode, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { useBroadcast } from "use-broadcast-ts/react";
import "./style.css";

type DemoState = { count: number; unrelated: number; action?: () => void };
const parameters = new URLSearchParams(location.search);
const initializeOnly = parameters.get("initializeOnly") === "true";

const snippets = {
  React: `import { useBroadcast } from "use-broadcast-ts/react";
const [count, setState] = useBroadcast("counter", { count: 0 }, {
  selector: (state) => state.count,
});`,
  Zustand: `import { shared } from "use-broadcast-ts/zustand";
const useStore = create(shared(creator, {
  name: "counter",
  partialize: ({ count }) => ({ count }),
  }));`,
  Vue: `import { useBroadcast } from "use-broadcast-ts/vue";
const state = useBroadcast("counter", { count: 0 });`,
  Angular: `import { broadcastSignal } from "use-broadcast-ts/angular";
readonly state = broadcastSignal("counter", { count: 0 });`,
  Svelte: `import { broadcastStore } from "use-broadcast-ts/svelte";
const state = broadcastStore("counter", { count: 0 });`,
};

function App() {
  const [leader, setLeader] = useState<string | null>(null);
  const [peers, setPeers] = useState<readonly string[]>([]);
  const [count, setCounterState] = useBroadcast<DemoState, Omit<DemoState, "action">, number>(
    "use-broadcast-v3-showcase",
    { count: 0, unrelated: 0 },
    {
      partialize: ({ action: _action, ...state }) => state,
      selector: (state) => state.count,
      onLeaderChange: setLeader,
      onPeersChange: setPeers,
    },
  );
  const [snapshotCount, setSnapshotState] = useBroadcast(
    "use-broadcast-v3-initialize-only",
    { count: 0 },
    { initializeOnly, selector: (state) => state.count },
  );
  const [, setUnsafeState] = useBroadcast("use-broadcast-v3-clone-error", { value: 0 });
  const renders = useRef(0);
  renders.current += 1;
  const otherTab = useMemo(() => new URLSearchParams(location.search).get("tab") ?? "primary", []);
  return (
    <main>
      <p className="eyebrow">use-broadcast-ts v3</p>
      <h1>Native cross-tab state, made visible.</h1>
      <p>
        Open this page in a second tab. Hydration and continuous synchronization use the versioned
        structured-clone protocol.
      </p>
      <section className="card">
        <span className="label">Shared count · {otherTab}</span>
        <strong data-testid="shared-count">{count}</strong>
        <button onClick={() => setCounterState((state) => ({ ...state, count: state.count + 1 }))}>
          Increment
        </button>
        <button
          className="secondary"
          onClick={() => setCounterState((state) => ({ ...state, unrelated: state.unrelated + 1 }))}
        >
          Update unselected state
        </button>
        <small>Selector renders: {renders.current}</small>
      </section>
      <section className="status">
        <span>Leader: {leader ?? "electing…"}</span>
        <span>Peers: {peers.length}</span>
      </section>
      <button
        className="danger"
        onClick={() => {
          try {
            setUnsafeState({ value: () => 1 } as unknown as { value: number });
          } catch (error) {
            alert((error as Error).name + ": remove actions with partialize");
          }
        }}
      >
        Try structured-clone failure
      </button>
      <section className="card">
        <span className="label">
          Initialize-only store · {initializeOnly ? "snapshot tab" : "source tab"}
        </span>
        <strong data-testid="snapshot-count">{snapshotCount}</strong>
        <button onClick={() => setSnapshotState((state) => ({ ...state, count: state.count + 1 }))}>
          Increment snapshot channel
        </button>
        {!initializeOnly && (
          <button
            className="secondary"
            onClick={() => {
              const url = new URL(location.href);
              url.searchParams.set("initializeOnly", "true");
              window.open(url, "_blank", "noopener");
            }}
          >
            Open initialize-only tab
          </button>
        )}
        <small>
          A snapshot tab hydrates once and then intentionally ignores later channel updates.
        </small>
      </section>
      <section className="examples">
        <h2>Framework entry points</h2>
        {Object.entries(snippets).map(([framework, snippet]) => (
          <article className="code" key={framework}>
            <span className="label">{framework}</span>
            <pre>
              <code>{snippet}</code>
            </pre>
          </article>
        ))}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
