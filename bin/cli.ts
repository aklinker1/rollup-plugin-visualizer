#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import templates from "../plugin/template-types.js";
import { warn } from "../plugin/warn.js";
import { mergeJsonOutputs } from "../plugin/merge-outputs.js";

// parseArgs expects bare flags. Also accept --open=false and --open false.
function normalizeBooleans(args: string[]) {
  const result: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--") return result.concat(args.slice(i));
    const flag = /^--(open|sourcemap)(?:=(true|false))?$/.exec(arg);
    if (!flag) {
      result.push(arg);
      continue;
    }
    const value = flag[2] ?? (["true", "false"].includes(args[i + 1]) ? args[++i] : undefined);
    result.push(value === "false" ? `--no-${flag[1]}` : `--${flag[1]}`);
  }
  return result;
}

async function main() {
  const { values, positionals, tokens } = parseArgs({
    args: normalizeBooleans(process.argv.slice(2)),
    allowPositionals: true,
    tokens: true,
    options: {
      filename: { type: "string" },
      title: { type: "string" },
      template: { type: "string", default: "treemap" },
      open: { type: "boolean" },
      "no-open": { type: "boolean" },
      sourcemap: { type: "boolean" },
      "no-sourcemap": { type: "boolean" },
      help: { type: "boolean" },
      version: { type: "boolean" },
    },
  });

  if (values.help) {
    console.log(`Usage: rollup-plugin-visualizer [options] <stats.json> [...]

  --filename <path>   Output file (default: ./stats.html)
  --title <title>     Report title (default: Rollup Visualizer)
  --template <name>   Report template (default: treemap)
                      ${templates.join(", ")}
  --open              Open the report in the default application
  --sourcemap         Deprecated and ignored
  --help              Show help
  --version           Show version number`);
    return;
  }
  if (values.version) {
    const manifest = readFileSync(new URL("../../package.json", import.meta.url), "utf8");
    const { version } = JSON.parse(manifest) as { version: string };
    console.log(version);
    return;
  }

  const template = templates.find((name) => name === values.template);
  if (!template) {
    throw new Error(
      `Invalid --template "${values.template}". Choose from ${templates.join(", ")}.`,
    );
  }

  // Node 22.0 predates parseArgs' allowNegative. The last flag wins.
  let open = false;
  for (const token of tokens) {
    if (token.kind === "option" && (token.name === "open" || token.name === "no-open")) {
      open = token.name === "open";
    }
  }

  await mergeJsonOutputs({
    inputs: positionals,
    filename: values.filename,
    title: values.title,
    template,
    open,
  });
}

main().catch((err: Error) => {
  warn(err.message);
  process.exitCode = 1;
});
