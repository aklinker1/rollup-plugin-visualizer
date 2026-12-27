import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { version } from "../dist/plugin/version.js";

const cli = fileURLToPath(new URL("../dist/bin/cli.js", import.meta.url));
const recordLaunch = new URL("./fixtures/record-launch.js", import.meta.url).href;

describe("report generation", () => {
  let cwd: string;

  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), "visualizer-"));
  });

  afterEach(() => rmSync(cwd, { recursive: true, force: true }));

  function input(name: string) {
    const data = { version, tree: { name, children: [] }, nodeParts: {}, nodeMetas: {} };
    writeFileSync(join(cwd, name), JSON.stringify(data));
    return name;
  }

  const runNode = (args: string[], launchExitCode = 0) =>
    spawnSync(process.execPath, ["--import", recordLaunch, ...args], {
      cwd,
      encoding: "utf8",
      env: { ...process.env, LAUNCH_EXIT_CODE: String(launchExitCode) },
    });

  const run = (...args: string[]) => runNode([cli, ...args]);

  it("prints help and the package version without requiring inputs", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(run("--help").stdout).toContain("--template");
    expect(run("--version").stdout.trim()).toBe(pkg.version);
  });

  it("merges positional inputs, including a filename after --", () => {
    const result = run(
      input("first file.json"),
      "--template=raw-data",
      "--filename",
      "reports/merged.json",
      "--sourcemap",
      "--",
      input("--open"),
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    const report = JSON.parse(readFileSync(join(cwd, "reports/merged.json"), "utf8"));
    expect(report.tree.children).toEqual([
      { name: "first file.json", children: [] },
      { name: "--open", children: [] },
    ]);
  });

  it("opens the generated HTML only when requested", () => {
    const result = run("--no-open", "--open", "--title", "My report", input("stats.json"));
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("stats.html");
    expect(readFileSync(join(cwd, "stats.html"), "utf8")).toContain("<title>My report</title>");
  });

  it.each([["--no-open"], ["--open=false"], ["--open", "false"]])(
    "accepts disabled opening with %s",
    (...flags) => {
      const result = run("--open", ...flags, input("stats.json"));
      expect(result.status).toBe(0);
      expect(result.stdout).toBe("");
    },
  );

  it("reports launcher failures without removing the generated file", () => {
    const result = runNode([cli, "--open", input("stats.json")], 1);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Could not open report");
    expect(readFileSync(join(cwd, "stats.html"), "utf8")).toContain(
      "<title>Rollup Visualizer</title>",
    );
  });

  it.each(["Firefox", { name: "Firefox" }])("selects a single application via %j", (app) => {
    const result = runNode([
      "--input-type=module",
      "-e",
      'const { openReport } = await import(process.argv[1]); await openReport("report.html", JSON.parse(process.argv[2]))',
      new URL("../dist/plugin/open-report.js", import.meta.url).href,
      JSON.stringify({ app }),
    ]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Firefox");
    expect(result.stdout).toContain("report.html");
  });

  it("rejects invalid templates and missing inputs", () => {
    const invalid = run("--template", "bogus");
    expect(invalid.status).toBe(1);
    expect(invalid.stderr).toContain("bogus");
    const empty = run();
    expect(empty.status).toBe(1);
    expect(empty.stderr).toContain("Empty file list");
  });
});
