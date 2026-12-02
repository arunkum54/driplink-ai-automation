// Captures screenshots + videos of EVERY page, on a large desktop screen AND a
// mobile phone, then rewrites the gallery section of README.md.
//
//   npm run capture
//   npm run capture -- --only=/,/pricing,/dashboard      (subset)
//   npm run capture -- --viewports=desktop,mobile,tablet
//   npm run capture -- --no-sections                     (skip per-section tiles)
//   npm run capture -- --no-video
//   npm run capture -- --no-serve                        (don't auto-start frontend)
import { chromium, devices } from "playwright";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { discoverRoutes } from "./lib/routes.mjs";

// ───────────────────────── config ─────────────────────────
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const flag = (name) => process.argv.includes(`--${name}`);

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const FRONTEND_DIR = process.env.FRONTEND_DIR || "frontend";
const OUT = process.env.MEDIA_DIR || "docs/media";
const ONLY = arg("only")?.split(",").map((s) => s.trim());
const WANT_VIEWPORTS = (arg("viewports") || "desktop,mobile").split(",");
const SECTIONS = !flag("no-sections");
const VIDEO = !flag("no-video");
const SERVE = !flag("no-serve");

const VIEWPORTS = {
  desktop: { label: "Desktop (1440×900)", context: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
  tablet:  { label: "Tablet (iPad Pro 11)", context: { ...devices["iPad Pro 11"] } },
  mobile:  { label: "Mobile (iPhone 14)",   context: { ...devices["iPhone 14"] } },
};

const AUTH_FILES = { user: ".auth/user.json", admin: ".auth/admin.json", public: null };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

// ───────────────────── make sure the site is up ─────────────────────
async function isUp() {
  try { const r = await fetch(BASE, { redirect: "manual" }); return r.status < 500; } catch { return false; }
}

let devServer;
async function ensureServer() {
  if (await isUp()) { log(`✔ Frontend already running at ${BASE}`); return; }
  if (!SERVE) throw new Error(`Nothing is running at ${BASE}. Start the frontend or drop --no-serve.`);
  log(`… starting frontend (npm run dev in ./${FRONTEND_DIR})`);
  devServer = spawn("npm", ["run", "dev"], { cwd: FRONTEND_DIR, shell: true, stdio: "ignore", detached: false });
  for (let i = 0; i < 90; i++) { if (await isUp()) { log("✔ Frontend is up"); return; } await sleep(1000); }
  throw new Error("Frontend did not start within 90s. Run `npm install` inside ./frontend and check its .env.local.");
}
function stopServer() { if (devServer) { try { process.platform === "win32" ? spawnSync("taskkill", ["/pid", String(devServer.pid), "/T", "/F"]) : devServer.kill("SIGTERM"); } catch {} } }

// ───────────────────── page helpers ─────────────────────
async function settle(page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  await sleep(600);
}

// Scrolls top→bottom in viewport-sized steps. Triggers lazy/whileInView
// animations, makes the video a smooth walkthrough, and (optionally)
// snapshots every step as a "section" tile.
async function tour(page, { tileDir, vh }) {
  const total = await page.evaluate(() => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight));
  const step = Math.round(vh * 0.85);
  let y = 0, i = 1;
  while (true) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await sleep(900);                         // let animations finish (also readable in video)
    if (tileDir) await page.screenshot({ path: path.join(tileDir, `${String(i).padStart(2, "0")}.png`) });
    if (y + vh >= total - 2) break;
    y += step; i++;
    if (i > 40) break;                        // safety for infinite feeds
  }
  await sleep(700);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await sleep(500);
}

// ───────────────────── main ─────────────────────
async function main() {
  let routes = discoverRoutes(FRONTEND_DIR);
  if (ONLY) routes = routes.filter((r) => ONLY.includes(r.route));
  const viewportNames = WANT_VIEWPORTS.filter((v) => VIEWPORTS[v]);
  if (!routes.length) throw new Error("No routes matched.");

  // Which login sessions do we have?
  const groups = ["public", "user", "admin"].filter((g) => {
    if (g === "public") return true;
    const ok = fs.existsSync(AUTH_FILES[g]);
    if (!ok) log(`⚠ No ${AUTH_FILES[g]} → skipping ${g.toUpperCase()} pages. Run: npm run auth`);
    return ok;
  });

  await ensureServer();
  fs.rmSync(path.join(OUT, "screenshots"), { recursive: true, force: true });
  fs.rmSync(path.join(OUT, "video"), { recursive: true, force: true });

  const browser = await chromium.launch();
  const manifest = []; // { route, slug, group, shots:{vp:path}, videos:{vp:path} }
  const byslug = (r) => manifest.find((m) => m.slug === r.slug) || (manifest.push({ ...r, shots: {}, videos: {}, tiles: {} }), manifest.at(-1));

  for (const vp of viewportNames) {
    for (const group of groups) {
      const pages = routes.filter((r) => r.group === group);
      if (!pages.length) continue;

      const base = VIEWPORTS[vp].context;
      const size = base.viewport;
      const shotDir = path.join(OUT, "screenshots", vp);
      const vidTmp = path.join(OUT, "video", `.tmp-${vp}-${group}`);
      fs.mkdirSync(shotDir, { recursive: true });

      const ctx = await browser.newContext({
        ...base,
        ...(AUTH_FILES[group] ? { storageState: AUTH_FILES[group] } : {}),
        ...(VIDEO ? { recordVideo: { dir: vidTmp, size } } : {}),
        reducedMotion: "no-preference",
        colorScheme: "dark",
      });

      log(`\n━━ ${VIEWPORTS[vp].label} · ${group.toUpperCase()} · ${pages.length} pages`);
      for (const r of pages) {
        const entry = byslug(r);
        const page = await ctx.newPage();
        try {
          await page.goto(BASE + r.route, { waitUntil: "domcontentloaded", timeout: 45_000 });
          await settle(page);

          const landed = new URL(page.url()).pathname;
          if (group !== "public" && landed.includes("/login")) {
            log(`  ✖ ${r.route}  → bounced to login (session expired). Re-run: npm run auth`);
            continue;
          }

          const tileDir = SECTIONS ? path.join(shotDir, "sections", r.slug) : null;
          if (tileDir) fs.mkdirSync(tileDir, { recursive: true });
          await tour(page, { tileDir, vh: size.height });

          const file = path.join(shotDir, `${r.slug}.png`);
          await page.screenshot({ path: file, fullPage: true });
          entry.shots[vp] = path.relative(".", file).replaceAll("\\", "/");
          if (tileDir) entry.tiles[vp] = fs.readdirSync(tileDir).length;

          if (VIDEO) {
            const v = page.video();
            await page.close();                       // finalises the video file
            const dest = path.join(OUT, "video", vp, `${r.slug}.webm`);
            fs.mkdirSync(path.dirname(dest), { recursive: true });
            await v.saveAs(dest);
            entry.videos[vp] = path.relative(".", dest).replaceAll("\\", "/");
          }
          log(`  ✔ ${r.route}`);
        } catch (err) {
          log(`  ✖ ${r.route}  → ${String(err.message).split("\n")[0]}`);
        } finally {
          if (!page.isClosed()) await page.close().catch(() => {});
        }
      }
      await ctx.close();
      fs.rmSync(vidTmp, { recursive: true, force: true });
    }
  }
  await browser.close();

  if (VIDEO) convertVideos(manifest);
  writeGallery(manifest, viewportNames);
  log(`\n✅ Done. Media in ./${OUT}  ·  README.md gallery updated.`);
}

// ───────────────── optional: mp4 + gif via ffmpeg ─────────────────
function convertVideos(manifest) {
  const has = spawnSync("ffmpeg", ["-version"], { shell: true }).status === 0;
  if (!has) { log("\nℹ ffmpeg not found → keeping .webm only (install ffmpeg for .mp4 + .gif)."); return; }
  log("\n… converting videos with ffmpeg");
  const HERO = new Set(["home", "pricing", "dashboard", "admin-dashboard"]);
  for (const m of manifest) for (const [vp, webm] of Object.entries(m.videos)) {
    const mp4 = webm.replace(/\.webm$/, ".mp4");
    spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `"${webm}"`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `"${mp4}"`], { shell: true });
    if (fs.existsSync(mp4)) m.videos[vp + "_mp4"] = mp4;
    if (HERO.has(m.slug)) {
      const gif = webm.replace(/\.webm$/, ".gif");
      const w = vp === "mobile" ? 320 : 720;
      spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `"${webm}"`, "-vf", `"fps=8,scale=${w}:-1:flags=lanczos"`, `"${gif}"`], { shell: true });
      if (fs.existsSync(gif)) m.videos[vp + "_gif"] = gif;
    }
  }
}

// ───────────────── README gallery ─────────────────
function writeGallery(manifest, vps) {
  const GROUP_TITLES = { public: "🌐 Public & Marketing Pages", user: "👤 User Dashboard", admin: "🛡️ Admin Panel" };
  const lines = [];
  for (const g of ["public", "user", "admin"]) {
    const items = manifest.filter((m) => m.group === g && Object.keys(m.shots).length);
    if (!items.length) continue;
    lines.push(`### ${GROUP_TITLES[g]}`, "");
    for (const m of items) {
      lines.push(`<details>`, `<summary><b><code>${m.route}</code></b></summary>`, "", "<br/>", "");
      lines.push(`| ${vps.map((v) => VIEWPORTS[v].label).join(" | ")} |`, `| ${vps.map(() => ":---:").join(" | ")} |`);
      lines.push(`| ${vps.map((v) => m.shots[v] ? `<img src="${m.shots[v]}" width="${v === "mobile" ? 220 : v === "tablet" ? 300 : 520}"/>` : "—").join(" | ")} |`, "");
      const vids = vps.map((v) => {
        const gif = m.videos[v + "_gif"], mp4 = m.videos[v + "_mp4"] || m.videos[v];
        return mp4 ? `[▶ ${v} video](${mp4})` : null;
      }).filter(Boolean);
      const gifs = vps.map((v) => m.videos[v + "_gif"]).filter(Boolean);
      if (gifs.length) lines.push(gifs.map((g2) => `<img src="${g2}" height="320"/>`).join(" &nbsp; "), "");
      if (vids.length) lines.push(vids.join(" · "), "");
      lines.push(`</details>`, "");
    }
  }
  const block = `<!-- GALLERY:START -->\n_Auto-generated by \`npm run capture\` on ${new Date().toISOString().slice(0, 10)} — do not edit by hand._\n\n${lines.join("\n")}\n<!-- GALLERY:END -->`;
  const readme = fs.readFileSync("README.md", "utf8");
  const next = /<!-- GALLERY:START -->[\s\S]*<!-- GALLERY:END -->/.test(readme)
    ? readme.replace(/<!-- GALLERY:START -->[\s\S]*<!-- GALLERY:END -->/, () => block)
    : readme + "\n\n" + block + "\n";
  fs.writeFileSync("README.md", next);
}

main().then(stopServer, (e) => { console.error("\n✖", e.message); stopServer(); process.exit(1); });
process.on("SIGINT", () => { stopServer(); process.exit(130); });