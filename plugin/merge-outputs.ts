import { promises as fs } from "node:fs";
import path from "node:path";

import { openReport } from "./open-report.js";
import { renderTemplate } from "./render-template.js";
import type { TemplateType } from "./template-types.js";
import { warn } from "./warn.js";
import { version } from "./version.js";
import type {
  ModuleMeta,
  ModulePart,
  ModuleTree,
  ModuleUID,
  VisualizerData,
} from "../shared/types.js";

export interface MergeJsonOutputOptions {
  /**
   * List of input file paths to merge.
   */
  inputs: string[];
  /**
   * Output file name.
   *
   * @default "./stats.html"
   */
  filename?: string;
  /**
   * Output file title.
   *
   * @default "Rollup Visualizer"
   */
  title?: string;
  /**
   * Template type
   *
   * @default "treemap"
   */
  template?: TemplateType;
  /**
   * Open generated tempate in default user agent.
   *
   * @default false
   */
  open?: boolean;
}

export async function mergeJsonOutputs(options: MergeJsonOutputOptions): Promise<void> {
  const {
    inputs,
    filename = "./stats.html",
    title = "Rollup Visualizer",
    template = "treemap",
    open = false,
  } = options;

  if (inputs.length === 0) {
    throw new Error("Empty file list");
  }

  const fileContents = await Promise.all(
    inputs.map(async (file) => {
      const textContent = await fs.readFile(file, { encoding: "utf-8" });
      const data = JSON.parse(textContent) as VisualizerData;

      return { file, data };
    }),
  );

  const tree: ModuleTree = {
    name: "root",
    children: [],
  };
  const nodeParts: Record<ModuleUID, ModulePart> = {};
  const nodeMetas: Record<ModuleUID, ModuleMeta> = {};

  for (const { file, data } of fileContents) {
    if (data.version !== version) {
      warn(
        `Version in ${file} is not supported (${data.version}). Current version ${version}. Skipping...`,
      );
      continue;
    }

    if (data.tree.name === "root") {
      tree.children = tree.children.concat(data.tree.children);
    } else {
      tree.children.push(data.tree);
    }

    Object.assign(nodeParts, data.nodeParts);
    Object.assign(nodeMetas, data.nodeMetas);
  }

  const data: VisualizerData = {
    version,
    tree,
    nodeParts,
    nodeMetas,
    env: fileContents[0].data.env,
    options: fileContents[0].data.options,
  };

  const fileContent = await renderTemplate(template, {
    title,
    data: JSON.stringify(data),
  });

  await fs.mkdir(path.dirname(filename), { recursive: true });
  try {
    await fs.unlink(filename);
  } catch (err) {
    // ignore
  }
  await fs.writeFile(filename, fileContent);

  if (open) {
    await openReport(filename);
  }
}
