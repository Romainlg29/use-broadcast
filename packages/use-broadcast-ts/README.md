# use-broadcast-ts

[![Version](https://img.shields.io/npm/v/use-broadcast-ts?style=flat&colorA=000000&colorB=000000)](https://npmjs.com/package/use-broadcast-ts)
[![Bundle size](https://img.shields.io/bundlephobia/minzip/use-broadcast-ts?label=bundle%20size&style=flat&colorA=000000&colorB=000000)](https://bundlephobia.com/package/use-broadcast-ts)
[![CI](https://img.shields.io/github/actions/workflow/status/Romainlg29/use-broadcast/ci.yml?branch=main&label=CI&colorA=000000&colorB=000000)](https://github.com/Romainlg29/use-broadcast/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/Romainlg29/use-broadcast?colorA=000000&colorB=000000)](https://github.com/Romainlg29/use-broadcast/blob/main/LICENSE)

Share typed state between tabs and windows with the native Broadcast Channel API. Use the framework-free store directly or import only the React, Zustand, Vue, Angular, or Svelte adapter you need.

```bash
pnpm add use-broadcast-ts
```

Check out the [live demo](https://romainlg29.github.io/use-broadcast/).

## Quick start

```ts
import { createBroadcastStore } from "use-broadcast-ts";

const store = createBroadcastStore("counter", { count: 0 });
store.subscribe(() => console.log(store.getState()));
store.setState((state) => ({ count: state.count + 1 }));
```

## React

```tsx
import { useBroadcast } from "use-broadcast-ts/react";

const [count, setCount] = useBroadcast("counter", 0);
setCount((value) => value + 1);
```

## Zustand

```ts
import { create } from "zustand";
import { shared } from "use-broadcast-ts/zustand";

const useCounter = create(
  shared(
    (set) => ({
      count: 0,
      increment: () => set((state) => ({ count: state.count + 1 })),
    }),
    {
      name: "counter",
      partialize: ({ count }) => ({ count }),
    },
  ),
);
```

Functions cannot be structured-cloned, so Zustand actions must be explicitly removed with `partialize`.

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

## Entry points

| Integration | Import                                        |
| ----------- | --------------------------------------------- |
| Core        | `use-broadcast-ts` or `use-broadcast-ts/core` |
| React 19    | `use-broadcast-ts/react`                      |
| Zustand 5   | `use-broadcast-ts/zustand`                    |
| Vue 3       | `use-broadcast-ts/vue`                        |
| Angular 22  | `use-broadcast-ts/angular`                    |
| Svelte 5    | `use-broadcast-ts/svelte`                     |

Every entry is ESM-only and tree-shakable. The root exports core only and has no framework dependency.

Values use native structured cloning with no implicit JSON serialization. `partialize` defaults to identity, plain objects shallow-merge by default, and a custom `merge` receives `(receivedState, currentState)`. Unsupported values surface `DataCloneError`.

## Documentation

- [Core API](https://github.com/Romainlg29/use-broadcast/blob/main/docs/frameworks/core.md)
- [React](https://github.com/Romainlg29/use-broadcast/blob/main/docs/frameworks/react.md)
- [Zustand](https://github.com/Romainlg29/use-broadcast/blob/main/docs/frameworks/zustand.md)
- [Vue](https://github.com/Romainlg29/use-broadcast/blob/main/docs/frameworks/vue.md)
- [Angular](https://github.com/Romainlg29/use-broadcast/blob/main/docs/frameworks/angular.md)
- [Svelte](https://github.com/Romainlg29/use-broadcast/blob/main/docs/frameworks/svelte.md)
- [Migrating from v2](https://github.com/Romainlg29/use-broadcast/blob/main/MIGRATION.md)

## License

MIT
