import { expect, test } from "@playwright/test";

for (const framework of ["vue", "angular", "svelte", "zustand"] as const) {
  test(`${framework} adapter runs and synchronizes between real pages`, async ({ browser }) => {
    const context = await browser.newContext();
    const first = await context.newPage();
    await first.goto(`/${framework}.html`);
    await first.getByTestId("increment").click();

    const second = await context.newPage();
    await second.goto(`/${framework}.html`);
    await expect(second.getByTestId("count")).toHaveText("1");

    await second.getByTestId("increment").click();
    await expect(first.getByTestId("count")).toHaveText("2");
    await context.close();
  });
}
