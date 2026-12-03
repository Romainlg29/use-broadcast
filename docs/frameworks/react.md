# React

Install React 19 alongside the package and import the adapter explicitly:

```bash
pnpm add use-broadcast-ts react
```

```tsx
import { useBroadcast } from "use-broadcast-ts/react";

export function Counter() {
  const [state, setState] = useBroadcast("counter", { count: 0, label: "Shared" });

  return (
    <button onClick={() => setState((value) => ({ ...value, count: value.count + 1 }))}>
      {state.count}
    </button>
  );
}
```

The hook returns the same tuple shape as `useState` and owns the underlying broadcast store for the component lifecycle.

Without a selector, the first tuple value is the complete state. With a selector, it only rerenders when the selection changes; the setter still updates the complete state.

```tsx
const [point, setState] = useBroadcast("canvas", initialState, {
  selector: (state) => ({ x: state.x, y: state.y }),
  equalityFn: (previous, next) => previous.x === next.x && previous.y === next.y,
});
```

The adapter uses `useSyncExternalStore`, a stable subscription, and cached selector results. It is tested in React Strict Mode and preserves a selected reference when the equality function reports no change.

The channel is started after React commits, so Strict Mode and abandoned renders do not leak channels. Cleanup is automatic when the hook unmounts or its channel name changes.
