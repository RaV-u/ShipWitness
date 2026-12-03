import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  listRuns,
  planVerification,
  readEvidence,
  readRun,
  runId,
  workspacePath,
} from "@shipwitness/core";

const assets = fileURLToPath(new URL("./dashboard/", import.meta.url));
const contentTypes: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
  woff2: "font/woff2",
  woff: "font/woff",
};

export async function startDashboard(root: string, port: number) {
  const server = createServer(async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'",
    );
    const address = server.address();
    if (
      !address ||
      typeof address === "string" ||
      request.headers.host !== `127.0.0.1:${address.port}`
    ) {
      response.writeHead(403).end("Unexpected Host");
      return;
    }
    if (
      request.method !== "GET" ||
      request.headers["sec-fetch-site"] === "cross-site"
    ) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const path = request.url?.split("?")[0] ?? "/";
    try {
      if (path === "/api/runs" || path === "/api/configuration") {
        const value =
          path === "/api/runs"
            ? (await listRuns(root)).slice(0, 50).map((run) => ({
                ...run,
                results: run.results.map((result) => ({
                  ...result,
                  log: undefined,
                })),
              }))
            : (await planVerification(root)).view;
        response
          .writeHead(200, { "Content-Type": "application/json" })
          .end(JSON.stringify(value));
        return;
      }
      const detail = path.match(/^\/api\/runs\/([a-f0-9-]{36})$/u);
      if (detail?.[1] && runId.safeParse(detail[1]).success) {
        const run = await readRun(root, detail[1]);
        response
          .writeHead(200, { "Content-Type": "application/json" })
          .end(JSON.stringify(run));
        return;
      }
      const parts = path.match(
        /^\/api\/evidence\/([a-f0-9-]{36})\/([a-z0-9-]+\.png)$/u,
      );
      if (parts && runId.safeParse(parts[1]).success) {
        const image = await readEvidence(root, parts[1]!, parts[2]!);
        response.writeHead(200, { "Content-Type": "image/png" }).end(image);
        return;
      }
      const file = path === "/" ? "index.html" : path.slice(1);
      if (
        !/^(?:index\.html|mark\.svg|assets\/[a-zA-Z0-9_.-]+\.(?:css|js|woff2?))$/u.test(
          file,
        )
      )
        throw new Error("Unknown route");
      const body = await readFile(await workspacePath(assets, file));
      response
        .writeHead(200, {
          "Content-Type":
            contentTypes[file.split(".").at(-1)!] ?? "application/octet-stream",
        })
        .end(body);
    } catch {
      response.writeHead(404).end("Unavailable");
    }
  });
  await new Promise<void>((done, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", done);
  });
  return server;
}
