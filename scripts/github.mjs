/* npm run build:github   makes the site as plain files in the folder "out" (GitHub does this by itself after each push)
   npm run github         copies the project to the upload folder v3/saanjh-homes.github.io, commits it there and sends it to GitHub.
                          The site is live a few minutes later. With a note: npm run github -- "New pictures for the garden"
                          If the terminal is not signed in to GitHub: open the upload folder in GitHub Desktop and press "Push origin".
   The upload folder has its own history. Your own commits and open changes in "website" stay as they are. */
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://saanjh-homes.github.io";
const REPO = "https://github.com/saanjh-homes/saanjh-homes.github.io.git";
/** notes for work inside the team, not for a public repository */
const PRIVATE = ["CLAUDE.md", "AGENTS.md"];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);

if (process.argv[2] === "build") {
  const { makeStyles } = await import("./styles.mjs");
  await makeStyles();
  const next = path.join(root, "node_modules/next/dist/bin/next");
  const r = spawnSync(process.execPath, [next, "build"], { stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_STATIC: "1", NEXT_PUBLIC_SITE_URL: SITE } });
  if (r.status) process.exit(r.status);
  writeFileSync("out/.nojekyll", ""); // without it GitHub leaves out folders that start with "_"
  // next.config.ts sends old addresses to new ones, but GitHub Pages knows no such rules: a small page does it there, with the chosen floor or car
  const moved = [["visit", "/contact/", "Contact us"], ["cars", "/parking/", "Parking"]];
  for (const [old, now, name] of moved) {
    mkdirSync(`out/${old}`, { recursive: true });
    writeFileSync(`out/${old}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><title>${name} | Saanjh</title><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}${now}"><script>location.replace("${now}"+location.search)</script><meta http-equiv="refresh" content="1;url=${now}"><p><a href="${now}">${name}</a></p></html>\n`);
  }
} else {
  const to = path.resolve(root, "../saanjh-homes.github.io");
  const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", maxBuffer: 1e8 }).trim();

  const note = process.argv.slice(3).find((a) => !a.startsWith("--"));
  mkdirSync(to, { recursive: true });
  if (!existsSync(path.join(to, ".git"))) {
    git(to, "init", "-q", "-b", "main");
    git(to, "remote", "add", "origin", REPO);
    git(to, "config", "user.name", "henryManektech");
    git(to, "config", "user.email", "henryManektech@users.noreply.github.com");
  }
  // a fresh copy of everything that git would keep, so deleted files disappear there too
  const files = git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard").split("\0").filter((f) => f && !PRIVATE.includes(f) && existsSync(f));
  for (const f of readdirSync(to)) if (f !== ".git") rmSync(path.join(to, f), { recursive: true, force: true });
  for (const f of new Set(files)) cpSync(f, path.join(to, f));

  git(to, "add", "-A");
  const first = spawnSync("git", ["rev-parse", "-q", "--verify", "HEAD"], { cwd: to }).status !== 0;
  if (git(to, "status", "--porcelain")) git(to, "commit", "-q", "-m", note ?? (first ? "Saanjh: the website made with Next.js" : "Update the website"));
  else console.log("Nothing has changed since the last time.");
  if (process.argv.includes("--no-push")) process.exit(0);
  const r = spawnSync("git", ["push", "-u", "origin", "main"], { cwd: to, stdio: "inherit" });
  if (r.status) {
    console.log(`\nThe commit is ready, but it was not sent. Open this folder in GitHub Desktop and press "Push origin":\n${to}`);
    process.exit(r.status);
  }
  console.log(`\nSent. GitHub now builds the site: ${SITE}`);
}
