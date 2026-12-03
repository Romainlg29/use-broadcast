# Vue

Install Vue 3 and import the adapter explicitly:

```bash
pnpm add use-broadcast-ts vue
```

```vue
<script setup lang="ts">
import { useBroadcast } from "use-broadcast-ts/vue";

const state = useBroadcast("counter", { count: 0, label: "Shared" });
</script>

<template>
  <button @click="state = { ...state, count: state.count + 1 }">Count: {{ state.count }}</button>
</template>
```

The adapter creates its broadcast store automatically and returns a writable shallow ref. Assigning to the ref updates local subscribers and broadcasts the new state. The channel and subscription are destroyed with the current Vue effect scope.

An optional equality function prevents assignments when a selected value is equivalent:

```ts
const point = useBroadcast("canvas", initialState, {
  selector: selectPoint,
  equalityFn: shallowEqual,
});
```

When a selector is provided, the returned ref represents the selected value while synchronization continues to use the complete state.
