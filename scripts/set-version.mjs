// Both packages are always released together, under one version.
import { readFileSync, writeFileSync } from "node:fs";

const version = process.argv[2] ?? "";
if (!/^\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/.test(version)) {
  console.error("Usage: pnpm release:version 1.2.3 (or 1.2.3-beta.0)");
  process.exit(1);
}

for (const name of ["core", "react"]) {
  const file = new URL(`../packages/${name}/package.json`, import.meta.url);
  const text = readFileSync(file, "utf8");
  writeFileSync(
    file,
    text.replace(/^( {2}"version": ")[^"]+/m, (_, key) => key + version),
  );
  console.log(`@gridwright-js/${name} ${version}`);
}
