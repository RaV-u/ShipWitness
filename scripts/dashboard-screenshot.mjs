import { mkdir, readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { chromium } from "../packages/cli/node_modules/playwright/index.mjs";

const child = spawn(
  process.execPath,
  [
    "packages/cli/dist/cli.js",
    "-C",
    "examples/working",
    "dashboard",
    "--port",
    "0",
  ],
  { stdio: ["ignore", "pipe", "inherit"] },
);
const lines = createInterface({ input: child.stdout });
try {
  const [line] = await once(lines, "line");
  const url = line.match(/http:\/\/127\.0\.0\.1:\d+/u)?.[0];
  if (!url) throw new Error("Dashboard address unavailable");
  const browser = await chromium.launch({ chromiumSandbox: true });
  try {
    await mkdir("docs/assets", { recursive: true });
    const page = await browser.newPage({
      viewport: { width: 1360, height: 920 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url);
    await page.getByRole("heading", { name: "Latest verification" }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "docs/assets/dashboard.png",
      animations: "disabled",
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Toggle color theme" }).click();
    await page
      .getByRole("heading", { name: "Overview", exact: true })
      .waitFor();
    if (
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )
    )
      throw new Error("Dashboard overflows the mobile viewport");
    await page.getByRole("link", { name: "Failed checks" }).click();
    await page.getByText("No matching checks in this run.").waitFor();
    if (errors.length) throw new Error("Uncaught dashboard errors");
    const social = await browser.newPage({
      viewport: { width: 1280, height: 640 },
    });
    const shield = await readFile("apps/dashboard/public/shield.svg", "utf8");
    await social.setContent(`<!doctype html><html lang="en"><title>ShipWitness social preview</title><style>
      body{margin:0;background:radial-gradient(ellipse at 80% 12%,#1c4131,#101513 65%);color:#eef6f0;font-family:system-ui,sans-serif}
      main{box-sizing:border-box;border:1px solid #385447;border-radius:36px;margin:47px;padding:68px;min-height:546px}
      svg{width:92px;height:92px}h1{font-size:100px;letter-spacing:-.07em;line-height:1;margin:42px 0 18px}
      p{font-size:36px;color:#91edbb;margin:0}
    </style><main>${shield}<h1>ShipWitness</h1><p>AI writes. ShipWitness verifies.</p></main></html>`);
    await social.screenshot({
      path: "docs/assets/social-preview.png",
      animations: "disabled",
    });
  } finally {
    await browser.close();
  }
} finally {
  lines.close();
  child.kill();
}
