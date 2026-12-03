import { expect, test } from "@playwright/test";

test("pages synchronize, hydrate, and elect a replacement leader", async ({ browser }) => {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto("?tab=one");
  await expect(first.locator(".status span").first()).not.toContainText("electing");
  await second.goto("?tab=two");

  await first.getByRole("button", { name: "Increment", exact: true }).click();
  await expect(second.getByTestId("shared-count")).toHaveText("1");
  await second.getByRole("button", { name: "Increment", exact: true }).click();
  await expect(first.getByTestId("shared-count")).toHaveText("2");

  const late = await context.newPage();
  await late.goto("?tab=late");
  await expect(late.getByTestId("shared-count")).toHaveText("2");

  const leaderText = (await first.locator(".status span").first().textContent())!.replace(
    "Leader: ",
    "",
  );
  await first.close();
  await expect(second.locator(".status span").first()).not.toContainText(leaderText);

  await context.close();
});

test("initializeOnly hydrates once and ignores later updates", async ({ browser }) => {
  const context = await browser.newContext();
  const source = await context.newPage();
  await source.goto("?tab=source");
  await source.getByRole("button", { name: "Increment snapshot channel" }).click();

  const snapshot = await context.newPage();
  await snapshot.goto("?tab=snapshot&initializeOnly=true");
  await expect(snapshot.getByTestId("snapshot-count")).toHaveText("1");

  await source.getByRole("button", { name: "Increment snapshot channel" }).click();
  await expect(source.getByTestId("snapshot-count")).toHaveText("2");
  await expect(snapshot.getByTestId("snapshot-count")).toHaveText("1");

  await context.close();
});
