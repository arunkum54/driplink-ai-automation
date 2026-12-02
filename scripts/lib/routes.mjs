// Discovers every static page of the Next.js App Router project so the
// capture script never goes out of date when you add a page.
import fs from "node:fs";
import path from "node:path";

// Pages that need a one-time token / dynamic data and cannot be captured blind.
const SKIP = new Set(["/team/accept"]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name === "page.tsx" || entry.name === "page.jsx") out.push(full);
  }
  return out;
}

export function discoverRoutes(frontendDir) {
  const appDir = path.join(frontendDir, "src", "app");
  if (!fs.existsSync(appDir)) {
    throw new Error(`Cannot find ${appDir}. Set FRONTEND_DIR (default: ./frontend).`);
  }
  const routes = walk(appDir)
    .map((file) => {
      const rel = path.relative(appDir, path.dirname(file)).split(path.sep);
      const segs = rel.filter((s) => s && !(s.startsWith("(") && s.endsWith(")")));
      if (segs.some((s) => s.startsWith("["))) return null; // dynamic segment
      return "/" + segs.join("/");
    })
    .filter((r) => r !== null && !SKIP.has(r));

  const unique = [...new Set(routes)].sort((a, b) => a.localeCompare(b));
  return unique.map((route) => ({
    route,
    slug: route === "/" ? "home" : route.slice(1).replace(/\//g, "-"),
    group: groupOf(route),
  }));
}

export function groupOf(route) {
  if (route === "/admin/login") return "public"; // login page itself is public
  if (route.startsWith("/admin")) return "admin";
  if (route.startsWith("/dashboard")) return "user";
  return "public";
}