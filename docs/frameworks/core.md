# Core API

The package root and `use-broadcast-ts/core` expose the same framework-free API. The root contains no React, Vue, Angular, Svelte, or Zustand code.

## Create a store

```ts
import { createBroadcastStore } from "use-broadcast-ts";

const store = createBroadcastStore("settings", { theme: "dark", visits: 0 });
```

The channel name is required and should be stable across every page that shares the state.

```ts
interface BroadcastStore<T> {
  getState(): T;
  setState(next: T | ((current: T) => T)): void;
  subscribe(listener: () => void): () => void;
  destroy(): void;
}
```

Call `destroy()` when the owner of a long-lived store is permanently disposed. Closed or unloading channels stop broadcasting safely while local state continues to work.

## Data handling

```ts
const store = createBroadcastStore<AppState, Pick<AppState, "count">>("counter", initialState, {
  partialize: ({ count }) => ({ count }),
  merge: (received, current) => ({ ...current, ...received }),
});
```

`partialize` defaults to identity. Plain objects use a shallow merge by default. A custom `merge` receives the remote value first and current state second, matching Zustand persist.

There is no JSON codec. Native structured cloning preserves supported platform values and throws `DataCloneError` for unsupported values such as functions.

## Synchronization options

- `electionTimeout`: time in milliseconds before a new channel elects its leader; defaults to `100`.
- `initializeOnly`: hydrate once, then ignore later remote state changes; defaults to `false`.
- `onLeaderChange`: receives the elected peer UUID or `null` during teardown.
- `onPeersChange`: receives the sorted UUIDs of other known peers.

Automatic initial hydration and continuous synchronization are the baseline behavior. V3 messages use an isolated versioned protocol and ignore unversioned v2 messages.

On a server or in a runtime without `BroadcastChannel`, the store quietly retains local `getState`, `setState`, and subscription behavior. Node, Deno and Bun implement `BroadcastChannel`, so the store also requires a client global (`window`, or a worker scope) before joining a channel: per-request stores rendered on a server stay isolated from each other.
