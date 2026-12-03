import { createApp, defineComponent, h } from "vue";
import { useBroadcast } from "use-broadcast-ts/vue";

createApp(
  defineComponent({
    setup() {
      const state = useBroadcast("adapter-smoke-vue", { count: 0 });
      return () => [
        h(
          "button",
          {
            type: "button",
            "data-testid": "increment",
            onClick: () => {
              state.value = { count: state.value.count + 1 };
            },
          },
          "Increment",
        ),
        h("output", { "data-testid": "count" }, state.value.count),
      ];
    },
  }),
).mount("#app");
