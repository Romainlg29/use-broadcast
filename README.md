# use-broadcast-ts

[![Version](https://img.shields.io/npm/v/use-broadcast-ts?style=flat&colorA=000000&colorB=000000)](https://npmjs.com/package/use-broadcast-ts)
[![Bundle size](https://img.shields.io/bundlephobia/minzip/use-broadcast-ts?label=bundle%20size&style=flat&colorA=000000&colorB=000000)](https://bundlephobia.com/package/use-broadcast-ts)
[![CI](https://img.shields.io/github/actions/workflow/status/Romainlg29/use-broadcast/ci.yml?branch=main&label=CI&colorA=000000&colorB=000000)](https://github.com/Romainlg29/use-broadcast/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/Romainlg29/use-broadcast?colorA=000000&colorB=000000)](./LICENSE)

Share typed state between tabs and windows with the native Broadcast Channel API. Use the framework-free store directly or add the React, Zustand, Vue, Angular, or Svelte adapter you need.

```bash
pnpm add use-broadcast-ts
```

Check out the [live demo](https://romainlg29.github.io/use-broadcast/).

## Why use-broadcast-ts?

- Small, ESM-only, and tree-shakable
- One framework-free core with isolated adapter entry points
- Native structured cloning—no implicit JSON serialization
- Initial hydration, continuous synchronization, and deterministic leader handoff
- Selector-aware adapters that avoid unrelated updates
- Quiet local-store behavior during SSR or without `BroadcastChannel`
- No runtime dependency in the core package

## Quick start

```ts
import { createBroadcastStore } from "use-broadcast-ts";

const counter = createBroadcastStore("counter", { count: 0 });

counter.subscribe(() => console.log(counter.getState()));
counter.setState((state) => ({ count: state.count + 1 }));
```

Open the same application in another tab with the same channel name and both stores will synchronize.

## React

```tsx
import { useBroadcast } from "use-broadcast-ts/react";

export function Counter() {
  const [count, setCount] = useBroadcast("counter", 0);

  return <button onClick={() => setCount((value) => value + 1)}>Count: {count}</button>;
}
```

The hook owns its broadcast store and cleans it up automatically. It uses `useSyncExternalStore`, stable subscriptions, memoized selections, and an optional equality function.

## Zustand

```ts
import { create } from "zustand";
import { shared } from "use-broadcast-ts/zustand";

type CounterState = {
  count: number;
  increment(): void;
};

export const useCounter = create<CounterState>()(
  shared(
    (set) => ({
      count: 0,
      increment: () => set((state) => ({ count: state.count + 1 })),
    }),
    {
      name: "counter",
      // Functions cannot be structured-cloned, so actions are explicitly excluded.
      partialize: ({ count }) => ({ count }),
    },
  ),
);
```

## Vue

```vue
<script setup lang="ts">
import { useBroadcast } from "use-broadcast-ts/vue";

const state = useBroadcast("counter", { count: 0 });
</script>

<template>
  <button @click="state = { count: state.count + 1 }">Count: {{ state.count }}</button>
</template>
```

## Angular

```ts
import { Component } from "@angular/core";
import { broadcastSignal } from "use-broadcast-ts/angular";

@Component({
  selector: "app-counter",
  standalone: true,
  template: `<button (click)="increment()">Count: {{ state().count }}</button>`,
})
export class CounterComponent {
  readonly state = broadcastSignal("counter", { count: 0 });

  increment() {
    this.state.update((state) => ({ count: state.count + 1 }));
  }
}
```

## Svelte

```svelte
<script lang="ts">
  import { broadcastStore } from "use-broadcast-ts/svelte";

  const state = broadcastStore("counter", { count: 0 });
</script>

<button onclick={() => state.update((value) => ({ count: value.count + 1 }))}>
  Count: {$state.count}
</button>
```

## Framework entry points

| Integration | Import                        | Returned value           | Guide                                         |
| ----------- | ----------------------------- | ------------------------ | --------------------------------------------- |
| Core        | `use-broadcast-ts` or `/core` | `BroadcastStore<T>`      | [Core API](./docs/frameworks/core.md)         |
| React 19    | `use-broadcast-ts/react`      | `[state, setState]`      | [React guide](./docs/frameworks/react.md)     |
| Zustand 5   | `use-broadcast-ts/zustand`    | State creator middleware | [Zustand guide](./docs/frameworks/zustand.md) |
| Vue 3       | `use-broadcast-ts/vue`        | Writable shallow ref     | [Vue guide](./docs/frameworks/vue.md)         |
| Angular 22  | `use-broadcast-ts/angular`    | Writable signal          | [Angular guide](./docs/frameworks/angular.md) |
| Svelte 5    | `use-broadcast-ts/svelte`     | Writable store           | [Svelte guide](./docs/frameworks/svelte.md)   |

Only the imported entry point and its own peer dependency are included by the consumer's bundler. The package root exports core only.

Framework adapters create and dispose their core stores automatically. `createBroadcastStore` remains available for framework-free and advanced integrations.

## Options

```ts
interface BroadcastOptions<T, P = T> {
  partialize?: (state: T) => P;
  merge?: (receivedState: P, currentState: T) => T;
  electionTimeout?: number;
  initializeOnly?: boolean;
  onLeaderChange?: (leaderId: string | null) => void;
  onPeersChange?: (peerIds: readonly string[]) => void;
}
```

All transformations and callbacks are opt-in. `partialize` defaults to identity. Received plain objects shallow-merge by default, while custom `merge` functions use Zustand persist's `(receivedState, currentState)` argument order.

Set `initializeOnly: true` to hydrate from an existing peer once and ignore later remote updates.

## What data can I send?

Values are passed directly to `BroadcastChannel.postMessage`, so anything supported by the [structured clone algorithm](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm) can be sent—including `Date`, `Map`, `Set`, typed arrays, and `BigInt`.

Functions and DOM nodes are not cloneable. A failed update surfaces `DataCloneError`; nothing is silently stringified or discarded. Zustand stores containing actions should remove them with `partialize`.

## Documentation

- [Core API and synchronization](./docs/frameworks/core.md)
- [React](./docs/frameworks/react.md)
- [Zustand](./docs/frameworks/zustand.md)
- [Vue](./docs/frameworks/vue.md)
- [Angular](./docs/frameworks/angular.md)
- [Svelte](./docs/frameworks/svelte.md)
- [Migrating from v2](./MIGRATION.md)
- [Security policy](./SECURITY.md)
- [Release process](./docs/RELEASE.md)

## Package and test guarantees

The npm tarball is guarded by an explicit allowlist and size budget. It contains only the seven ESM entries, declarations and maps, `package.json`, this README, and the license—never tests, sources, fixtures, or showcase applications.

Vitest covers the core protocol and every adapter. Playwright runs real two-page applications for React, Vue, Angular, Svelte, and Zustand. Rolldown fixture builds verify that unused adapters and peers are removed.

## License

MIT
