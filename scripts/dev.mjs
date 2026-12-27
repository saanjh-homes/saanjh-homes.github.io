/* npm run dev: keeps the styles up to date and starts Next. Options go through, for example: npm run dev -- -p 3001 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { makeStyles, watchStyles } from "./styles.mjs";

await makeStyles();
watchStyles();

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev", ...process.argv.slice(2)], { stdio: "inherit" });
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => child.kill(s));
child.on("exit", (code) => process.exit(code ?? 0));
