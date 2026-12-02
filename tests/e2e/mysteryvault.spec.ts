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

async function placeCard(page: Page, card: string, slot: string) {
  await page.getByRole("button", { name: `Pick up ${card}`, exact: true }).click();
  await page.getByRole("button", { name: `Place in ${slot}`, exact: true }).click();
}

test("the game shell connects the investigation, archive, settings and footer", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The First Clue");
  await expect(page.getByRole("button", { name: "Open case file" })).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 180, behavior: "instant" }));
  await expect(page.getByRole("heading", { name: "Inspect the glowing note" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How to play" })).toBeAttached();
  await expect(page.getByText(/25 mysteries/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Open full case" })).toHaveAttribute("href", "/play/the-first-clue");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Investigation", exact: true })).toHaveAttribute("aria-current", "page");
  await header.getByText("Menu", { exact: true }).click();
  await expect(header.getByRole("link", { name: "Credit store" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(header.getByRole("link", { name: "Credit store" })).toBeHidden();
  await page.getByRole("link", { name: "Browse case files" }).click();
  await expect(page).toHaveURL(/#case-files$/);
  await expect(page.getByRole("region", { name: "Case archive" }).getByRole("link", { name: "Read the free opening of The Midnight Heist" })).toBeVisible();
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Investigation room" })).toHaveAttribute("href", "/");
  await footer.getByText("Policies and information", { exact: true }).click();
  await expect(footer.getByRole("link", { name: "Privacy Policy" })).toBeVisible();
  await expect(header).toHaveCSS("background-color", "rgb(12, 20, 28)");
  await expect(footer).toHaveCSS("background-color", "rgb(12, 20, 28)");
  await page.getByRole("button", { name: "Use light theme" }).click();
  await expect(header).toHaveCSS("background-color", "rgb(240, 239, 232)");
  await expect(footer).toHaveCSS("background-color", "rgb(240, 239, 232)");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(header).toHaveCSS("background-color", "rgb(12, 20, 28)");
  await page.goto("/cases");
  await page.getByLabel("Search cases").fill("professor");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("heading", { name: "The Missing Professor" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Room 307" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "The Missing Professor" })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 800 });
  await header.getByRole("link", { name: "Investigation", exact: true }).click();
  await expect(page.locator(".opening-stage")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("the homepage clue carries into the free case and returning players resume", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await page.goto("/");
  const seal = page.getByRole("button", { name: "Open case file" });
  const box = (await seal.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 36);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 119, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole("heading", { name: "Inspect the glowing note" })).toBeVisible();
  await expect(page.getByText(/Club pin found 19:20/)).toHaveCount(0);
  const zoom = page.getByRole("button", { name: "Close-up view" });
  const scene = page.locator(".opening-scene img");
  const overviewWidth = await scene.evaluate(image => image.getBoundingClientRect().width);
  await expect(zoom).toHaveAttribute("aria-pressed", "false");
  await zoom.click();
  await expect(zoom).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => scene.evaluate(image => image.getBoundingClientRect().width)).toBeGreaterThan(overviewWidth * 1.4);
  await expect(page.getByRole("button", { name: "Inspect Lost-property note", exact: true })).toBeVisible();
  await page.getByText("Inspect note", { exact: true }).click();
  const note = page.getByRole("dialog", { name: "Clue added to your notes" });
  await expect(note).toBeVisible();
  await expect(page.getByRole("heading", { name: "Clue added to your notes" })).toBeVisible();
  await expect(page.getByText(/Club pin found 19:20/)).toBeVisible();
  await expect(page.getByText("Lost-property note filed.", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(note).toBeHidden();
  const marker = page.getByRole("button", { name: "Inspect Lost-property note", exact: true });
  await expect(marker).toBeFocused();
  const playfield = page.getByRole("group", { name: "Investigation playfield" });
  await playfield.focus();
  await page.keyboard.press("e");
  await expect(note).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue investigation" })).toBeFocused();
  await page.getByRole("button", { name: "Continue investigation" }).click();
  await expect(page).toHaveURL(/\/play\/the-first-clue$/);
  await expect(page.getByRole("heading", { name: "Find the remaining clues" })).toBeVisible();
  await expect(page.getByText(/5 clues left/)).toBeVisible();
  await page.getByText("Show all clues", { exact: true }).click();
  await expect(page.getByRole("button", { name: /Lost-property note Filed/ })).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "Open case file" }).press("Enter");
  await page.getByRole("button", { name: "Inspect Lost-property note", exact: true }).click();
  await expect(page.getByText("Pick up where you left off.")).toBeVisible();
  await page.getByRole("button", { name: "Continue investigation" }).click();
  await expect(page.getByRole("heading", { name: "Find the remaining clues" })).toBeVisible();
  await expect(page.getByText(/5 clues left/)).toBeVisible();
});

test("the public guide teaches a deduction by dragging a person into the practice slot", async ({ page }) => {
  await page.goto("/how-it-works");
  await expect(page.getByRole("heading", { name: "Learn by investigating" })).toBeVisible();
  const card = page.getByRole("button", { name: "Pick up Mina" });
  const slot = page.locator(".field-slot");
  await expect(card).toBeVisible();
  await card.hover();
  const source = (await card.boundingBox())!;
  const target = (await slot.boundingBox())!;
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 14 });
  await expect(slot).toHaveAttribute("data-over", "true");
  await page.mouse.up();
  await expect(page.getByText(/Mina fits the timeline/)).toBeVisible();
  await page.reload();
  await card.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Place in Who had the chance?" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Mina fits the timeline/)).toBeVisible();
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

test("the mobile tutorial uses the lens, evidence slots and a filed verdict without an account", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/tour");
  await expect(page).toHaveURL(/\/play\/the-first-clue/);
  await page.getByRole("button", { name: "Start investigating" }).click();
  await expect(page.getByRole("heading", { name: "Search the room" })).toBeFocused();
  await page.getByRole("button", { name: "Mute sound effects" }).click();
  await expect(page.getByRole("button", { name: "Enable sound effects" })).toBeVisible();
  await expect(page.getByText("Tap a glow to open a clue. Drag to use the lens.")).toBeVisible();
  const room = page.locator(".field-room-search");
  await room.scrollIntoViewIfNeeded();
  const roomBox = (await room.boundingBox())!;
  const target = (await page.getByRole("button", { name: "Inspect Lost-property note" }).boundingBox())!;
  await page.mouse.move(roomBox.x + roomBox.width * .1, roomBox.y + roomBox.height * .35);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 13 });
  await expect(page.getByText("Release to inspect the clue.")).toBeVisible();
  await page.mouse.up();
  const checkExhibit = async (title: string) => {
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("img", { name: `Illustrated evidence: ${title}` })).toBeVisible();
    if (title === "Lost-property note" || title === "Club pin") await expect(page.locator(".evidence-object img")).toHaveAttribute("src", /^blob:/);
    await page.getByRole("button", { name: "Put away clue" }).click();
  };
  await checkExhibit("Lost-property note");
  await expect(page.getByRole("heading", { name: "Find the remaining clues" })).toBeVisible();
  await page.getByText("Show all clues", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Locker message First open Desk log" })).toBeDisabled();
  for (const title of ["Tray chart", "Club pin", "Reader card", "Desk log", "Locker message"]) {
    await page.getByRole("button", { name: `Inspect ${title}`, exact: true }).click();
    await checkExhibit(title);
  }
  await expect(page.getByRole("heading", { name: "Interview the witnesses" })).toBeVisible();
  await page.getByRole("button", { name: /Nia Holt/ }).click();
  await page.getByRole("button", { name: "What happened?" }).click();
  await expect(page.locator(".field-quote")).toContainText("I left a silver pin");
  await placeCard(page, "Nia Holt’s statement", "Case file");
  await expect(page.getByRole("region", { name: "Read the first clues" }).getByText("S is silver; B is bronze; G is glass.")).toBeVisible();
  await placeCard(page, "Silver club pin", "Tray B");
  await expect(page.getByText(/Try another approach/)).toBeVisible();
  await placeCard(page, "Silver club pin", "Tray S");
  await expect(page.getByRole("heading", { name: "Build your verdict" })).toBeVisible();
  await placeCard(page, "Nia Holt", "Who was involved?");
  await placeCard(page, "Reader card", "Evidence 1");
  await placeCard(page, "Locker message", "Evidence 2");
  await placeCard(page, "Your verdict", "Case inbox");
  await expect(page.getByRole("heading", { name: "Case solved!" })).toBeVisible();
  await expect(page.getByText("Fully free case")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Case solved!" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Enable sound effects" })).toBeVisible();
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
