# Angular

Install Angular 22 and import the isolated signal adapter:

```bash
pnpm add use-broadcast-ts @angular/core
```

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

Call `broadcastSignal` in an Angular injection context, such as a component, directive, or service field initializer. It creates the broadcast store, registers cleanup with `DestroyRef`, and returns a writable signal.

The signal supports `set` and `update`. Selector and equality options can expose a smaller readonly selection when the component should not react to unrelated state fields.
