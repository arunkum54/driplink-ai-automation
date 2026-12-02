// One-time login helper. Opens a REAL browser window, you log in by hand,
// and the session is saved to .auth/*.json (git-ignored). No passwords are
// ever stored in code.
//
//   npm run auth            -> user + admin
//   npm run auth -- --user  -> user dashboard only
//   npm run auth -- --admin -> admin panel only
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const args = process.argv.slice(2);
const both = !args.includes("--user") && !args.includes("--admin");
fs.mkdirSync(".auth", { recursive: true });

const browser = await chromium.launch({ headless: false, slowMo: 50 });

async function login({ label, startPath, doneWhen, file }) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE + startPath);
  console.log(`\n▶ ${label}: log in in the browser window (you have 5 minutes)…`);
  await page.waitForURL(doneWhen, { timeout: 5 * 60_000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await ctx.storageState({ path: file });
  console.log(`✔ saved ${file}`);
  await ctx.close();
}

if (both || args.includes("--user")) {
  await login({
    label: "USER account",
    startPath: "/login",
    doneWhen: (u) => u.pathname.startsWith("/dashboard"),
    file: ".auth/user.json",
  });
}
if (both || args.includes("--admin")) {
  await login({
    label: "ADMIN account",
    startPath: "/admin/login",
    doneWhen: (u) => u.pathname.startsWith("/admin") && !u.pathname.startsWith("/admin/login"),
    file: ".auth/admin.json",
  });
}
await browser.close();
console.log("\nDone. Now run: npm run capture");