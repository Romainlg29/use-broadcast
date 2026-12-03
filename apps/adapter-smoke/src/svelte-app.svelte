<script lang="ts">
  import { broadcastStore } from "use-broadcast-ts/svelte";

  const state = broadcastStore("adapter-smoke-svelte", { count: 0 });
</script>

<button
  type="button"
  data-testid="increment"
  onclick={() => state.update((value) => ({ count: value.count + 1 }))}>Increment</button
>
<output data-testid="count">{$state.count}</output>
