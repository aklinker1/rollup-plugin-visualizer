import { it } from "@jest/globals";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

it("exposes the plugin and merge API only through ESM", () => {
  // Check the package export map with Node's resolver outside Jest.
  const check = `
    import assert from "node:assert/strict";
    import { createRequire } from "node:module";
    import plugin, { visualizer, mergeJsonOutputs } from "rollup-plugin-visualizer";

    assert.equal(plugin, visualizer);
    assert.equal(visualizer().name, "visualizer");
    assert.equal(typeof mergeJsonOutputs, "function");
    const require = createRequire(import.meta.url);
    assert.throws(() => require("rollup-plugin-visualizer"), {
      code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
    });
  `;
  execFileSync(process.execPath, ["--input-type=module", "-e", check], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
  });
});
