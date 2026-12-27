import path from "node:path";

export interface OpenOptions {
  app?: string | { name: string };
}

export async function openReport(filename: string, { app, ...other }: OpenOptions = {}) {
  // Accept the previous single-app form, but don't silently discard launch options.
  const name = typeof app === "string" ? app : app?.name;
  if (
    Object.values(other).some(Boolean) ||
    (app != null && typeof name !== "string") ||
    (typeof app === "object" && app !== null && "arguments" in app)
  ) {
    throw new TypeError("openOptions only supports a single app name without arguments");
  }

  const { default: open } = await import("tiny-open");
  if (!(await open(path.resolve(filename), { app: name }))) {
    throw new Error(`Could not open report ${filename}`);
  }
}
