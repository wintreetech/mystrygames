import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { definitions } from "../../src/content/cases";

const accountTests = Boolean(process.env.TEST_DATABASE_URL);

async function createDetective(page: Page, next: string) {
  await page.goto(`/register?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Detective name").fill("Playwright Detective");
  await page.getByLabel("Email", { exact: true }).fill(`${randomUUID()}@mysteryvault.test`);
  await page.getByLabel("Password", { exact: true }).fill("playwright test passphrase");
  await page.getByLabel("I am at least 13 years old.").check();
  await page.getByRole("checkbox", { name: /I accept/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email\?/);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Detective!" })).toBeVisible();
  await expect(page.getByText(/Your first 25 credits/)).toBeVisible();
  await page.getByRole("link", { name: "Play My First Mystery" }).click();
  await expect(page).toHaveURL(url => url.pathname === next);
}

async function sceneAction(page: Page, slug: string, action: object) {
  return page.evaluate(async ({ slug, action }) => {
    const response = await fetch(`/api/adventure/${slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    return { status: response.status, data: await response.json() };
  }, { slug, action });
}

test("illustrated homepage, archive, and theme use the redesigned navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every mystery leaves a trace.");
  await expect(page.getByText(/25 original mysteries/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Play a free case" })).toHaveAttribute("href", "/play/the-first-clue");
  await page.getByRole("link", { name: "Browse case files" }).click();
  await expect(page).toHaveURL(/#case-files$/);
  await expect(page.getByRole("region", { name: "The case files" }).getByRole("link", { name: "Play Free Introduction" })).toBeVisible();
  const hero = page.locator(".home-night");
  const header = page.getByRole("banner");
  await expect(hero).toHaveCSS("background-color", "rgb(244, 245, 235)");
  await expect(header).toHaveCSS("background-color", "rgb(245, 244, 236)");
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(hero).toHaveCSS("background-color", "rgb(14, 22, 18)");
  await expect(header).toHaveCSS("background-color", "rgb(14, 22, 18)");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(hero).toHaveCSS("background-color", "rgb(14, 22, 18)");
  await page.getByRole("button", { name: "Use light theme" }).click();
  await expect(hero).toHaveCSS("background-color", "rgb(244, 245, 235)");
  await page.goto("/cases");
  await page.getByLabel("Search cases").fill("professor");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("heading", { name: "The Missing Professor" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Room 307" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "The Missing Professor" })).toBeVisible();
});

test("the money slider, shortcut buttons, numeric input, and currency update the quote", async ({ page }) => {
  await page.goto("/credits");
  await expect(page.getByRole("heading", { name: "Your next mystery awaits." })).toBeVisible();
  const slider = page.getByRole("slider", { name: "Choose your purchase amount" });
  await expect(slider).toHaveValue("5");
  await expect(page.getByText("Purchase 50 Credits — $5.00 USD")).toBeVisible();
  await page.getByRole("button", { name: "$25", exact: true }).click();
  await expect(slider).toHaveValue("25");
  await expect(page.getByText("Purchase 250 Credits — $25.00 USD")).toBeVisible();
  await slider.press("End");
  await expect(slider).toHaveValue("500");
  await slider.press("Home");
  await expect(slider).toHaveValue("5");
  await page.getByRole("button", { name: "EUR Euro" }).click();
  await expect(page.getByText("Purchase 50 Credits — €5.00 EUR")).toBeVisible();
  await page.getByRole("button", { name: "€100", exact: true }).click();
  await expect(page.getByText("Purchase 1,000 Credits — €100.00 EUR")).toBeVisible();
  await page.getByRole("spinbutton", { name: /Or enter an amount/ }).fill("7");
  await expect(page.getByRole("alert").filter({ hasText: "Enter an amount" })).toBeVisible();
});

test("the mobile tutorial plays from a hotspot through the illustrated reveal without an account", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/tour");
  await expect(page).toHaveURL(/\/play\/the-first-clue/);
  await page.getByRole("button", { name: "Start investigating" }).click();
  await expect(page.getByRole("heading", { name: "Search the room" })).toBeFocused();
  await expect(page.getByText("Open one clue to continue.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Find more clues" })).toBeDisabled();
  const open = async (title: string) => {
    await page.getByRole("button", { name: `Inspect ${title}`, exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("img", { name: `Illustrated evidence: ${title}` })).toBeVisible();
    if (title === "Lost-property note" || title === "Club pin") await expect(page.locator(".evidence-object img")).toHaveAttribute("src", /^blob:/);
    await page.getByRole("button", { name: "Close clue", exact: true }).click();
  };
  await open("Lost-property note");
  await page.getByRole("button", { name: "Find more clues" }).click();
  await expect(page.getByRole("button", { name: "Locker message First open Desk log" })).toBeDisabled();
  await page.getByRole("button", { name: "Tray chart Open clue" }).click();
  await page.getByRole("button", { name: "Close clue", exact: true }).click();
  for (const title of ["Club pin", "Reader card", "Desk log", "Locker message"]) await open(title);
  await page.getByRole("button", { name: "Talk to witnesses" }).click();
  await page.getByRole("button", { name: /Nia Holt/ }).click();
  await page.getByRole("button", { name: "What happened?" }).click();
  await expect(page.getByText(/I left a silver pin/)).toBeVisible();
  await page.getByRole("button", { name: "Open the puzzle" }).click();
  await expect(page.getByRole("region", { name: "Read the first clues" }).getByText("S is silver; B is bronze; G is glass.")).toBeVisible();
  await page.getByRole("button", { name: "S", exact: true }).click();
  await page.getByRole("button", { name: "Submit answer" }).click();
  await page.getByRole("button", { name: "Make your final guess" }).click();
  await page.getByRole("button", { name: /Nia Holt/ }).click();
  await page.getByRole("checkbox", { name: "Reader card" }).check();
  await page.getByRole("checkbox", { name: "Locker message" }).check();
  await page.getByRole("button", { name: "Check my guess" }).click();
  await expect(page.getByRole("heading", { name: "Case solved!" })).toBeVisible();
  await expect(page.getByText("Fully free case")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Case solved!" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("credit-gated content remains protected before sign-in or an authorized deduction", async ({ page }) => {
  await page.goto("/play/the-midnight-heist/chapter/second-look");
  await expect(page.getByRole("heading", { name: "Scene locked" })).toBeVisible();
  expect((await sceneAction(page, "the-midnight-heist", { type: "inspect", id: "exhibit-8" })).status).toBe(401);
  const artStatus = await page.evaluate(async () => (await fetch("/api/adventure/the-midnight-heist/image", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "exhibit-8" }),
  })).status);
  expect(artStatus).toBe(404);
  await page.goto("/play/the-midnight-heist");
  await expect(page.getByText("25 credits total")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in to investigate" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Inspect/ })).toHaveCount(0);
});

test("starter credits fund a standard case, then simulated checkout returns without an automatic debit", async ({ page }) => {
  test.skip(!accountTests, "Requires the seeded PostgreSQL test database.");
  const file = definitions.find(item => item.slug === "the-midnight-heist")!;
  await createDetective(page, `/play/${file.slug}`);
  await expect(page.getByText("Balance after this step: 20 credits. 20 credits for the rest of the case.")).toBeVisible();
  await page.getByRole("button", { name: "Start investigating · 5 credits" }).click();
  await expect(page.getByText("−5 credits · Step unlocked")).toBeVisible();
  await expect(page.getByText("20 credits", { exact: true })).toBeVisible();
  await sceneAction(page, file.slug, { type: "inspect", id: "exhibit-1" });
  await sceneAction(page, file.slug, { type: "advance", from: 1, price: 5 });
  for (const clue of file.evidence) await sceneAction(page, file.slug, { type: "inspect", id: clue.id });
  await sceneAction(page, file.slug, { type: "advance", from: 2, price: 5 });
  await sceneAction(page, file.slug, { type: "ask", id: file.characters[0].id, choice: file.characters[0].choices[0].id });
  await sceneAction(page, file.slug, { type: "advance", from: 3, price: 5 });
  for (const puzzle of file.puzzles) await sceneAction(page, file.slug, { type: "solve", id: puzzle.id, answers: puzzle.answer });
  await sceneAction(page, file.slug, { type: "advance", from: 4, price: 5 });
  await sceneAction(page, file.slug, { type: "deduce", suspect: file.deduction.suspect, evidence: file.deduction.evidence });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Case solved!" })).toBeVisible();
  await expect(page.getByText("25 credits spent")).toBeVisible();
  await page.goto("/play/room-307");
  await page.getByRole("link", { name: "Get more credits" }).click();
  await page.getByRole("button", { name: "EUR Euro" }).click();
  await page.getByRole("link", { name: "Purchase 50 Credits — €5.00 EUR" }).click();
  await page.getByRole("checkbox", { name: /eligible to purchase/ }).check();
  await page.getByRole("checkbox", { name: /immediate digital delivery/ }).check();
  await page.getByRole("button", { name: "Open simulated checkout" }).click();
  await page.getByRole("button", { name: "Simulate successful payment" }).click();
  await expect(page).toHaveURL(/\/play\/room-307$/);
  await expect(page.getByText("Balance after this step: 45 credits. 20 credits for the rest of the case.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Room 307", exact: true })).toBeVisible();
});

test("administrators can save independently audited store settings", async ({ page }) => {
  const email = process.env.TEST_ADMIN_EMAIL;
  const password = process.env.TEST_ADMIN_PASSWORD;
  test.skip(!accountTests || !email || !password, "Requires the test administrator.");
  await page.goto("/login?next=/admin/pricing");
  await page.getByLabel("Email", { exact: true }).fill(email!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/pricing/);
  await expect(page.getByLabel("Credits per 1 USD")).toHaveValue("10");
  await page.getByRole("button", { name: "Save credit economy" }).click();
  await expect(page.getByRole("status")).toHaveText("Changes saved.");
});
