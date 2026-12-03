import { createStore } from "zustand/vanilla";
import { shared } from "use-broadcast-ts/zustand";

type CounterState = { count: number; increment: () => void };
const store = createStore<CounterState>()(
  shared(
    (set) => ({
      count: 0,
      increment: () => set((state) => ({ count: state.count + 1 })),
    }),
    {
      name: "adapter-smoke-zustand",
      partialize: ({ count }) => ({ count }),
    },
  ),
);
const count = document.querySelector<HTMLOutputElement>("[data-testid=count]")!;
const render = () => {
  count.value = String(store.getState().count);
};

document.querySelector<HTMLButtonElement>("[data-testid=increment]")!.onclick = () =>
  store.getState().increment();
store.subscribe(render);
render();
