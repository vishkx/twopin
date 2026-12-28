import { expect, type Page } from "@playwright/test";

export const launcher = (page: Page) => page.locator("button.launcher");
export const panel = (page: Page) => page.getByRole("dialog");
export const box = (page: Page) => page.getByRole("textbox", { name: "Message" });
export const replies = (page: Page) => page.locator(".reply .text");
export const status = (page: Page) => page.locator(".mark.busy");

export async function openChat(page: Page, path = "/plain") {
  await page.goto(path);
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
}

export async function ask(page: Page, text: string) {
  await box(page).fill(text);
  await page.getByRole("button", { name: "Send" }).click();
}
