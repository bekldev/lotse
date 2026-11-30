/**
 * The web UI in a real browser, against the builder server with a scripted
 * model, a real sandbox and an in-memory provider. Needs a container engine
 * and Playwright's Chromium; skipped otherwise.
 */
import { mkdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { scriptedModel } from "@lotseai/agent";
import { AdapterRegistry } from "@lotseai/core";
import { DockerClient } from "@lotseai/sandbox";
import fake, { baseUrl, provider } from "../../packages/cli/test/fixtures/fake-adapter.js";
import { startTestServer, type TestServer } from "../../packages/server/test/helpers.js";

type Playwright = typeof import("playwright");
const playwright = await (async (): Promise<Playwright | undefined> => {
  try {
    return createRequire(import.meta.url)("playwright") as Playwright;
  } catch {
    return undefined;
  }
})();
const docker = await new DockerClient().ping().then(
  () => true,
  () => false,
);
const uiDir = fileURLToPath(new URL("../../packages/ui/dist", import.meta.url));
const shots = process.env.LOTSE_SCREENSHOT_DIR;

const plan = {
  stack: "static",
  name: "todo-list",
  title: "Todo List",
  summary: "A list of tasks that can be checked off.",
  dataModel: [{ entity: "Task", fields: ["title: text", "done: boolean"] }],
  pages: [{ name: "Home", purpose: "Shows the tasks" }],
  resources: [],
  notes: ["Tasks are kept in the browser."],
};
const page = (heading: string) =>
  `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><title>Todo List</title><link rel="stylesheet" href="styles.css"></head>\n<body><main><h1>${heading}</h1><ul><li>Buy milk</li><li>Write tests</li></ul></main></body>\n</html>\n`;

describe.skipIf(!playwright || !docker)("builder UI", () => {
  let t: TestServer;
  let browser: import("playwright").Browser;
  let ui: import("playwright").Page;

  const shot = async (name: string) => {
    if (!shots) return;
    await mkdir(shots, { recursive: true });
    await ui.screenshot({ path: `${shots}/${name}.png` });
  };

  beforeAll(async () => {
    provider.reset();
    const model = scriptedModel([
      { text: `\`\`\`json\n${JSON.stringify(plan)}\n\`\`\`` },
      { text: "I will write the page.", toolCalls: [{ name: "write_file", input: { path: "index.html", content: page("My tasks") } }] },
      { text: "I built a todo list with two example tasks." },
      { toolCalls: [{ name: "edit_file", input: { path: "index.html", old_text: "<h1>My tasks</h1>", new_text: "<h1>Things to do</h1>" } }] },
      { text: "The heading now says “Things to do”." },
    ]);
    t = await startTestServer({ uiDir }, { resolveModel: async () => model, registry: new AdapterRegistry().use(fake) });
    browser = await (playwright as Playwright).chromium.launch();
    ui = await browser.newPage({ viewport: { width: 1360, height: 860 }, locale: "en-US" });
    // Preview addresses are p-….localhost on the server's port; Chromium resolves *.localhost itself.
    await ui.goto(t.url.replace("127.0.0.1", "localhost"));
  });

  afterAll(async () => {
    await browser?.close();
    await t?.server.services.sandboxes.shutdown({ removeGateway: true });
    await t?.server.close();
    if (t) await rm(t.dataDir, { recursive: true, force: true });
  });

  let n = 0;
  afterEach(async () => {
    await shot(`after-${++n}`);
  });

  it("starts with an empty list that leads to a new app", async () => {
    await ui.getByRole("heading", { name: "Your apps", level: 1 }).waitFor();
    await ui.getByRole("heading", { name: "No apps yet" }).waitFor();
    await ui.getByRole("main").getByRole("link", { name: "Start a new app" }).click();
    await ui.getByRole("heading", { name: "What do you want to build?" }).waitFor();
    expect(await ui.evaluate(() => location.pathname)).toBe("/new");
    expect(await ui.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "New app" }).getAttribute("aria-current")).toBe("page");
  });

  it("starts a new app at /new and is operable by keyboard", async () => {
    await ui.goto(new URL("/new", ui.url()).href);
    await ui.getByRole("heading", { name: "What do you want to build?" }).waitFor();
    expect(await ui.evaluate(() => document.documentElement.lang)).toBe("en");
    // The first Tab stop is the skip link.
    await ui.keyboard.press("Tab");
    expect(await ui.evaluate(() => document.activeElement?.textContent)).toBe("Skip to content");
    await shot("01-start");
  });

  it("goes from a prompt to a reviewed plan to a running preview", async () => {
    await ui.getByLabel("Describe your app").fill("A simple todo list");
    await ui.getByRole("button", { name: "Plan the app" }).click();
    await ui.getByRole("heading", { name: "Plan", exact: true }).waitFor();
    await expectText("A list of tasks that can be checked off.");
    await shot("02-plan");

    await ui.getByRole("button", { name: "Build it" }).click();
    await ui.getByText("I built a todo list with two example tasks.").waitFor({ timeout: 120_000 });
    const frame = ui.frameLocator("iframe");
    await frame.getByRole("heading", { name: "My tasks" }).waitFor({ timeout: 60_000 });
    await shot("03-preview");
  });

  it("changes the app from the chat and lists the versions", async () => {
    await ui.getByLabel("Describe a change").fill("Call the heading “Things to do”");
    await ui.getByRole("button", { name: "Send" }).click();
    await ui.getByText("The heading now says “Things to do”.").waitFor({ timeout: 120_000 });
    await ui.frameLocator("iframe").getByRole("heading", { name: "Things to do" }).waitFor({ timeout: 60_000 });

    await ui.getByRole("tab", { name: "Versions" }).click();
    await ui.getByText("Scaffold Static site project").waitFor();
    expect(await ui.locator(".versions li").count()).toBe(3);
    // Without a Git account, the repository section points to the settings page.
    await ui.getByRole("heading", { name: "Repository" }).waitFor();
    await ui.getByText("Connect a Git platform first.").waitFor();
    await ui.getByRole("tab", { name: "Files" }).click();
    await ui.getByRole("button", { name: "index.html" }).click();
    await expectText("<h1>Things to do</h1>");
    await ui.getByRole("tab", { name: "Usage" }).click();
    await ui.getByRole("rowheader", { name: "scripted:fixed" }).waitFor();
    await shot("04-usage");
  });

  it("connects a provider through the guided token setup", async () => {
    await ui.getByRole("link", { name: "Settings" }).click();
    await ui.getByRole("heading", { name: "Hosting and Git platforms" }).waitFor();
    await ui.getByRole("button", { name: "Connect Fake Cloud" }).click();
    await ui.getByText("Required permissions:").waitFor();
    await shot("05-connect");
    await ui.getByLabel("Token").fill("fake-token-123456");
    await ui.getByRole("dialog").getByRole("button", { name: "Connect", exact: true }).click();
    await ui.getByRole("dialog").getByText("Connected.").waitFor();
    await ui.getByRole("button", { name: "Done" }).click();
    // The provider's row shows the new account with a button to remove it.
    await ui.getByRole("list", { name: "Your accounts at Fake Cloud" }).waitFor();
    await ui.getByText("1 connected").first().waitFor();
    // The token is never rendered again.
    expect(await ui.content()).not.toContain("fake-token-123456");
  });

  it("publishes with one click after the first deployment was approved", async () => {
    await ui.getByRole("link", { name: "View all" }).click();
    await ui.getByRole("main").getByRole("link", { name: "Todo List", exact: true }).click();
    await ui.getByRole("button", { name: "Publish app" }).click();
    const dialog = ui.getByRole("dialog", { name: "Publish Todo List" });
    // The connected account is a selectable card; the planned changes appear without deploying anything.
    expect(await dialog.getByRole("radio", { name: /Fake Cloud/ }).isChecked()).toBe(true);
    await dialog.getByText("First deployment to Fake Cloud").waitFor();
    await shot("06-plan");
    await dialog.getByRole("button", { name: "Publish", exact: true }).click();
    // Nothing is deployed until the first deployment is confirmed in the dialog's second step.
    const confirm = ui.getByRole("dialog", { name: "Publish for the first time?" });
    await confirm.getByRole("heading", { name: "Publish for the first time?" }).waitFor();
    expect(provider.apps.size).toBe(0);
    // Going back and Escape both leave without deploying.
    await confirm.getByRole("button", { name: "Back" }).click();
    await dialog.getByText("First deployment to Fake Cloud").waitFor();
    await ui.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    expect(provider.apps.size).toBe(0);
    await ui.getByRole("button", { name: "Publish app" }).click();
    await dialog.getByText("First deployment to Fake Cloud").waitFor();
    await dialog.getByRole("button", { name: "Publish", exact: true }).click();
    await confirm.waitFor();
    expect(provider.apps.size).toBe(0);
    await shot("06-approve");
    await confirm.getByRole("button", { name: "Yes, publish" }).click();
    // Progress and the result show inside the dialog.
    await dialog.getByText("Your app is live:").waitFor({ timeout: 120_000 });
    await dialog.getByRole("link", { name: `${baseUrl}/?app=todo-list` }).waitFor();
    expect(provider.apps.get("todo-list")?.live).toBe("dep-1");
    await shot("07-published");
    await dialog.getByRole("button", { name: "Close", exact: true }).last().click();
    await dialog.waitFor({ state: "hidden" });
    // The Publish tab keeps the published app and its history.
    await ui.getByRole("tab", { name: "Publish" }).click();
    await ui.getByRole("heading", { name: "Published app", exact: true }).waitFor();
    await ui.getByRole("heading", { name: "Deployments", exact: true }).waitFor();
  });

  it("keeps language-model keys in the settings without showing them again", async () => {
    await ui.getByRole("link", { name: "Settings" }).click();
    await ui.getByRole("heading", { name: "Language models" }).waitFor();
    await ui.getByLabel(/^Default model/).fill("ollama:qwen3-coder");
    await ui.getByLabel(/^Anthropic API key/).fill("sk-ant-ui-test-key-000000");
    await ui.getByRole("button", { name: "Save" }).click();
    await ui.getByText("Saved.").waitFor();
    await ui.getByLabel(/^Anthropic API key\s*Set here$/).waitFor();
    expect(await ui.getByLabel(/^Anthropic API key/).inputValue()).toBe("");
    expect(await ui.content()).not.toContain("sk-ant-ui-test-key");
    expect(await t.server.services.models.defaultModel()).toBe("ollama:qwen3-coder");
    await shot("08-models");
  });

  it("finds apps in the sidebar and keeps the appearance after a reload", async () => {
    const sidebar = ui.getByRole("navigation", { name: "Main" });
    const search = sidebar.getByLabel("Search apps");
    await search.fill("todo");
    await sidebar.getByRole("link", { name: "Todo List" }).waitFor();
    await search.fill("no such app");
    await sidebar.getByText("No app matches.").waitFor();
    await search.fill("");

    // Settings is still open from the previous test.
    await ui.getByRole("radio", { name: "Dark" }).check();
    expect(await ui.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
    await ui.reload();
    await ui.getByRole("heading", { name: "Language and appearance" }).waitFor();
    expect(await ui.getByRole("radio", { name: "Dark" }).isChecked()).toBe(true);
    expect(await ui.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(14, 14, 15)");
    await shot("09-dark");
    await ui.getByRole("radio", { name: "System" }).check();
    expect(await ui.evaluate(() => document.documentElement.dataset.theme)).toBeUndefined();
  });

  it("opens the sidebar as a menu at phone width", async () => {
    await ui.setViewportSize({ width: 390, height: 844 });
    const menu = ui.getByRole("button", { name: "Menu", exact: true });
    await menu.click();
    await shot("10-phone-menu");
    // Escape closes the menu and puts the focus back on its button.
    await ui.keyboard.press("Escape");
    expect(await menu.getAttribute("aria-expanded")).toBe("false");
    expect(await ui.evaluate(() => document.activeElement?.getAttribute("aria-controls"))).toBe("sidebar");
    // Following a link closes it, too.
    await menu.click();
    await ui.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Todo List" }).click();
    await ui.getByRole("heading", { name: "Todo List", level: 1 }).waitFor();
    expect(await menu.getAttribute("aria-expanded")).toBe("false");
    // Nothing is wider than the phone.
    expect(await ui.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await shot("11-phone-project");

    // The publish dialog fits the phone, keeps the focus inside and closes with Escape.
    await ui.getByRole("button", { name: "Publish app" }).click();
    const publish = ui.getByRole("dialog", { name: "Publish Todo List" });
    await publish.getByText("Update at Fake Cloud").waitFor();
    expect((await publish.boundingBox())?.width).toBeLessThanOrEqual(390);
    expect(await publish.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    expect(await ui.evaluate(() => Boolean(document.activeElement?.closest("dialog")))).toBe(true);
    await shot("11-phone-publish");
    await ui.keyboard.press("Escape");
    await publish.waitFor({ state: "hidden" });

    // The list of apps scrolls sideways inside its own region, which the keyboard reaches.
    await menu.click();
    await ui.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "View all" }).click();
    const table = ui.getByRole("region", { name: "List of apps" });
    const row = table.getByRole("row", { name: /Todo List/ });
    await row.getByText(`${baseUrl.replace(/^https?:\/\//, "")}/?app=todo-list`).waitFor();
    await row.getByText("Fake Cloud").waitFor();
    await row.getByText("Ready").waitFor();
    expect(await table.getAttribute("tabindex")).toBe("0");
    expect(await ui.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await shot("12-phone-apps");
    await row.getByRole("link", { name: /^Open\s+Todo List$/ }).click();
    await ui.getByRole("heading", { name: "Todo List", level: 1 }).waitFor();

    // Connections and settings fit the phone, too.
    await menu.click();
    await ui.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Settings" }).click();
    await ui.getByRole("heading", { name: "Hosting and Git platforms" }).waitFor();
    await ui.getByRole("heading", { name: "Language models" }).waitFor();
    await ui.locator("#sidebar").waitFor({ state: "hidden" });
    expect(await ui.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await shot("12-phone-settings");

    await ui.setViewportSize({ width: 1360, height: 860 });
    await ui.getByRole("link", { name: "Settings" }).click();
    await ui.getByRole("heading", { name: "Language and appearance" }).waitFor();
  });

  it("has labels on all form controls and switches to German", async () => {
    const unlabeled = await ui.evaluate(() =>
      [...document.querySelectorAll("input, select, textarea")]
        .filter((el) => {
          const e = el as HTMLInputElement;
          return !(e.labels?.length || e.getAttribute("aria-label") || e.getAttribute("aria-labelledby"));
        })
        .map((el) => el.outerHTML.slice(0, 80)),
    );
    expect(unlabeled).toEqual([]);
    expect(await ui.locator("h1").count()).toBe(1);

    await ui.getByLabel("Language").selectOption("de");
    await ui.getByRole("heading", { name: "Verbindungen und Einstellungen", level: 1 }).waitFor();
    expect(await ui.evaluate(() => document.documentElement.lang)).toBe("de");
    await ui.getByRole("link", { name: "Einstellungen" }).click();
    await ui.getByText("Keine. Es wird nichts an das Projekt oder andere gesendet.").waitFor();
    await shot("13-settings-de");
  });

  async function expectText(text: string) {
    await ui.getByText(text, { exact: false }).first().waitFor();
  }
});
