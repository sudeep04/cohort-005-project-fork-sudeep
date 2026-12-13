import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const script = fileURLToPath(
  new URL("./check-file-tokens.js", import.meta.url)
);

// 5000 tokens is 20000 bytes.
const OVER = "x".repeat(24_000);
const UNDER = "x".repeat(1_000);

let repo: string;

function git(...args: string[]) {
  execFileSync("git", args, { cwd: repo, stdio: "ignore" });
}

function commit(file: string, contents: string) {
  writeFileSync(join(repo, file), contents);
  git("add", file);
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", file);
}

function check(file: string) {
  return spawnSync("node", [script, file], { cwd: repo, encoding: "utf8" });
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "check-file-tokens-"));
  git("init", "-q");
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe("check-file-tokens", () => {
  it("passes a file under the limit", () => {
    writeFileSync(join(repo, "small.ts"), UNDER);
    expect(check("small.ts").status).toBe(0);
  });

  it("fails a new file over the limit", () => {
    writeFileSync(join(repo, "big.ts"), OVER);
    const result = check("big.ts");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("big.ts: ~6000 tokens");
  });

  it("fails a file that crosses the limit", () => {
    commit("grows.ts", UNDER);
    writeFileSync(join(repo, "grows.ts"), OVER);
    expect(check("grows.ts").status).toBe(1);
  });

  it("passes an oversized file that does not grow", () => {
    commit("legacy.ts", OVER);
    writeFileSync(join(repo, "legacy.ts"), OVER.slice(0, -400));
    expect(check("legacy.ts").status).toBe(0);
  });

  it("fails an oversized file that grows", () => {
    commit("legacy.ts", OVER);
    writeFileSync(join(repo, "legacy.ts"), `${OVER}${"y".repeat(400)}`);
    const result = check("legacy.ts");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("legacy.ts: ~6000 -> ~6100 tokens");
  });
});
