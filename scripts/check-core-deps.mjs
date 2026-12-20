// @gridwright-js/core must ship with zero runtime dependencies.
import { readFileSync } from "node:fs";

const pkg = JSON.parse(
  readFileSync(
    new URL("../packages/core/package.json", import.meta.url),
    "utf8",
  ),
);
const offenders = [
  "dependencies",
  "peerDependencies",
  "optionalDependencies",
].flatMap((field) =>
  Object.keys(pkg[field] ?? {}).map((name) => `${field}: ${name}`),
);

if (offenders.length > 0) {
  console.error(
    "@gridwright-js/core must not have runtime dependencies. Found:",
  );
  for (const line of offenders) console.error(`  ${line}`);
  process.exit(1);
}
