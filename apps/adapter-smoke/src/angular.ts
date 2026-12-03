import "@angular/compiler";
import { Component, provideZonelessChangeDetection } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { broadcastSignal } from "use-broadcast-ts/angular";

@Component({
  selector: "smoke-root",
  standalone: true,
  template: `
    <button type="button" data-testid="increment" (click)="increment()">Increment</button>
    <output data-testid="count">{{ state().count }}</output>
  `,
})
class AppComponent {
  readonly state = broadcastSignal("adapter-smoke-angular", { count: 0 });

  increment() {
    this.state.update((state) => ({ count: state.count + 1 }));
  }
}

void bootstrapApplication(AppComponent, { providers: [provideZonelessChangeDetection()] });
