// Fails when a file is too big for an agent to read and edit in one go.
// Tokens are estimated as bytes / 4, which is close enough for code.
// Usage: node scripts/check-file-tokens.js <file>...
//
// A ratchet, like the size-limit overrides in .oxlintrc.json: a file that was
// already over the limit at HEAD passes as long as it does not grow. Without
// that, a one-line fix to an oversized file is rejected, and the fix turns
// into a split of the whole file.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MAX_TOKENS = 5000;
const BYTES_PER_TOKEN = 4;

// Generated files that nobody edits by hand, and workflow files, which
// GitHub reads as one file each and which cannot be split.
const IGNORED = [
  /(^|\/)package-lock\.json$/,
  /^drizzle\//,
  /^\.github\/workflows\/[^/]+\.yml$/,
];

const isBinary = (contents) => contents.subarray(0, 8000).includes(0);

const toTokens = (bytes) => Math.ceil(bytes / BYTES_PER_TOKEN);

/** The file's size in tokens at HEAD, or null when HEAD does not have it. */
function tokensAtHead(file) {
  try {
    const bytes = execFileSync("git", ["cat-file", "-s", `HEAD:${file}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return toTokens(Number(bytes.trim()));
  } catch {
    return null;
  }
}

const failures = process.argv
  .slice(2)
  .map((file) => file.replaceAll("\\", "/").replace(`${process.cwd()}/`, ""))
  .filter((file) => !IGNORED.some((pattern) => pattern.test(file)))
  .map((file) => ({ file, contents: readFileSync(file) }))
  .filter(({ contents }) => !isBinary(contents))
  .map(({ file, contents }) => ({ file, tokens: toTokens(contents.length) }))
  .filter(({ tokens }) => tokens > MAX_TOKENS)
  .map(({ file, tokens }) => ({ file, tokens, before: tokensAtHead(file) }))
  .filter(
    ({ tokens, before }) =>
      before === null || before <= MAX_TOKENS || tokens > before
  );

const crossed = failures.filter(
  ({ before }) => before === null || before <= MAX_TOKENS
);
const grew = failures.filter(
  ({ before }) => before !== null && before > MAX_TOKENS
);

if (failures.length > 0) {
  if (crossed.length > 0) {
    console.error(`These files are over ${MAX_TOKENS} tokens (bytes / 4):\n`);
    for (const { file, tokens } of crossed) {
      console.error(`  ${file}: ~${tokens} tokens`);
    }
    console.error("");
  }
  if (grew.length > 0) {
    console.error(
      `These files were already over ${MAX_TOKENS} tokens, and your change makes them bigger:\n`
    );
    for (const { file, tokens, before } of grew) {
      console.error(`  ${file}: ~${before} -> ~${tokens} tokens`);
    }
    console.error(`
An oversized file may stay as it is, but it may not grow. Move the part you
are changing out into its own file, or make the change without adding to it.
`);
  }
  console.error(`Do not delete code or squash it onto fewer lines to get under the limit.

How to split:
- Find the seams. Look for groups of functions, components, or tests that
  change together and share little with the rest of the file.
- Route modules (app/routes/*): keep the loader, action, and page component in
  the route file. Move the business logic into a module in app/modules/ and
  sub-components into their own files in app/components/.
- Logic that is already in a module (app/modules/<name>/): split it into more
  files under lib/. Keep the entry points (index.ts, index.server.ts) small. Do
  not add a barrel file. See app/modules/README.md.
- Tests: split by the behaviour under test, one file per area (for example
  <name>.refunds.test.ts, <name>.permissions.test.ts). Move shared fixtures
  into a fixtures file in the same tests/ folder.
- Scripts and seed data: move large data literals into their own files and
  import them.

Commit the split on its own, before your change: a pure move, behaviour
unchanged, with nothing else in the commit. Then commit your change on top.

When you are done, run \`npm run check\` and commit again.`);
  process.exit(1);
}
