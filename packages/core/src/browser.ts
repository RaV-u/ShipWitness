import { approvedUrl, skip, type Check, type CheckContext } from "./checks.js";
import { readWorkspace, sha256 } from "./project.js";

const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

export async function launchBrowser(timeout = 30_000) {
  const { chromium } = await import("playwright");
  return chromium.launch({
    channel:
      process.env.SHIPWITNESS_CHROMIUM_CHANNEL === "chrome"
        ? "chrome"
        : undefined,
    timeout,
    chromiumSandbox: true,
    env: Object.fromEntries(
      Object.entries(process.env).filter(([name]) =>
        /^(PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|HOME|USERPROFILE|LOCALAPPDATA|APPDATA|DISPLAY|XAUTHORITY|XDG_RUNTIME_DIR|LANG)$/iu.test(
          name,
        ),
      ),
    ),
  });
}

async function inspect(
  { project, options, signal, permissions, saveEvidence }: CheckContext,
  visual: boolean,
) {
  if (!options.browser || (visual && !options.browser.baseline))
    return skip("Browser URL or visual baseline is not configured");
  const target = approvedUrl(options.browser.url, permissions);
  const baseline =
    visual && options.browser.baseline
      ? await readWorkspace(project.root, options.browser.baseline, 10_000_000)
      : undefined;
  if (
    baseline &&
    baseline.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a"
  )
    throw new Error("Visual baseline must be a PNG file");
  const browser = await launchBrowser(options.timeoutMs);
  const close = () => {
    void browser.close().catch(() => undefined);
  };
  signal.addEventListener("abort", close, { once: true });
  try {
    signal.throwIfAborted();
    const context = await browser.newContext({
      serviceWorkers: "block",
      viewport: viewports[0],
      acceptDownloads: false,
    });
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (
        url.origin !== target.origin ||
        !["GET", "HEAD"].includes(route.request().method())
      )
        return route.abort();
      try {
        const response = await route.fetch({
          maxRedirects: 0,
          timeout: options.timeoutMs,
        });
        try {
          if (
            response.status() >= 300 &&
            response.status() < 400 &&
            response.status() !== 304
          )
            await route.abort();
          else await route.fulfill({ response });
        } finally {
          await response.dispose();
        }
      } catch {
        await route.abort().catch(() => undefined);
      }
    });
    await context.routeWebSocket("**/*", (socket) => socket.close());
    const page = await context.newPage();
    const problems: string[] = [];
    let jsErrors = 0;
    page.on("pageerror", () => jsErrors++);
    const evidence: string[] = [];
    for (const viewport of visual ? viewports.slice(0, 1) : viewports) {
      signal.throwIfAborted();
      await page.setViewportSize(viewport);
      const response = await page.goto(target.href, {
        waitUntil: "load",
        timeout: options.timeoutMs,
      });
      if (!response?.ok())
        problems.push(`HTTP navigation failed at ${viewport.width}px`);
      if (
        options.browser.selector &&
        !(await page.locator(options.browser.selector).first().isVisible())
      ) {
        problems.push(`Expected element is missing at ${viewport.width}px`);
      }
      if (visual && baseline) {
        const png = await page.screenshot({
          animations: "disabled",
          timeout: options.timeoutMs,
        });
        if (!png.equals(baseline))
          problems.push(
            `PNG differs from baseline ${sha256(baseline).slice(0, 12)}`,
          );
        evidence.push(await saveEvidence("visual-current.png", png));
      } else {
        const overflowing = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        if (overflowing)
          problems.push(`Horizontal overflow at ${viewport.width}px`);
        const { default: AxeBuilder } = await import("@axe-core/playwright");
        const result = await new AxeBuilder({ page }).analyze();
        for (const violation of result.violations)
          problems.push(
            `axe ${violation.id} at ${viewport.width}px (${violation.nodes.length} nodes)`,
          );
      }
    }
    if (jsErrors) problems.push(`${jsErrors} uncaught page error(s)`);
    return {
      status: problems.length ? ("failed" as const) : ("passed" as const),
      message: visual
        ? "Compared desktop screenshot"
        : "Checked 1440px and 390px browser viewports",
      log: problems.join("\n"),
      evidence,
      toolVersion: browser.version(),
    };
  } finally {
    signal.removeEventListener("abort", close);
    await browser.close();
  }
}

export const browserChecks: Check[] = [
  {
    id: "browser",
    description: "Check rendering, overflow and automated accessibility",
    effect: "browser",
    run: (context) => inspect(context, false),
  },
  {
    id: "visual",
    description: "Compare a desktop PNG with an explicit baseline",
    effect: "browser",
    after: ["browser"],
    run: (context) => inspect(context, true),
  },
];
