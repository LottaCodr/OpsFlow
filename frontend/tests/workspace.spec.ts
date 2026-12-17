import { test, expect } from "@playwright/test";

test("dashboard loads real data and navigation works", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /Good (morning|afternoon|evening), Alex/,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Task activity" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Projects", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Website redesign" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Tasks", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "New task" })).toBeVisible();
});

test("creates a project and shows it in the workspace", async ({ page }) => {
  await page.goto("/projects");
  await expect(
    page.getByRole("heading", { name: "Projects", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Browser integration project");
  await page
    .getByRole("button", { name: "Create project", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Browser integration project" }),
  ).toBeVisible();
});

test("opens global search with keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /Good (morning|afternoon|evening), Alex/,
    }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("dialog", { name: "Search your workspace" }),
  ).toBeVisible();
  await page.getByPlaceholder("Search projects and tasks…").fill("Website");
  await expect(
    page.getByRole("button", { name: "Website redesign" }),
  ).toBeVisible();
});

test("creates a task and shows it on the board", async ({ page }) => {
  await page.goto("/tasks");
  await page.getByRole("button", { name: "New task" }).click();
  await page.getByLabel("Task title").fill("Browser integration task");
  await page
    .getByLabel("Project", { exact: true })
    .selectOption({ label: "Website redesign" });
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Browser integration task", exact: true }),
  ).toBeVisible();
});

test("shows task details and seeded comments", async ({ page }) => {
  await page.goto("/tasks");
  await page
    .getByRole("button", { name: "Build responsive components", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Build responsive components" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "The latest direction looks great. Please share a preview before the review.",
    ),
  ).toBeVisible();
});

test("team and approval views are usable", async ({ page }) => {
  await page.goto("/team");
  await expect(
    page.getByRole("heading", { name: "Team", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Maya Chen", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Invite member" }).click();
  await expect(
    page.getByRole("dialog", { name: "Invite a teammate" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page
    .getByRole("link", { name: "Approvals", exact: false })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Approvals", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Homepage creative direction" }),
  ).toBeVisible();
});

test("mobile navigation works without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /Good (morning|afternoon|evening), Alex/,
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Projects", exact: true }),
  ).toBeVisible();
});
