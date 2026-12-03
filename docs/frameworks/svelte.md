# Svelte

Install Svelte 5 and import the store adapter explicitly:

```bash
pnpm add use-broadcast-ts svelte
```

`broadcastStore` creates the channel automatically and returns a writable Svelte store:

```svelte
<script lang="ts">
  import { broadcastStore } from "use-broadcast-ts/svelte";

  const state = broadcastStore("counter", { count: 0 });
</script>

<button on:click={() => state.update((value) => ({ count: value.count + 1 }))}>
  Count: {$state.count}
</button>
```

With a selector, it returns a readable store and supports an optional equality function:

```ts
const count = broadcastStore("counter", initialState, {
  selector: (state) => state.count,
});
const point = broadcastStore("canvas", initialState, {
  selector: selectPoint,
  equalityFn: shallowEqual,
});
```

The underlying broadcast store starts when the first Svelte subscriber attaches and is destroyed when the final subscriber detaches.
