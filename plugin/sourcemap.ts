import { SourceMap, type SourceMapPayload } from "node:module";
import path from "node:path";
import type { ModuleLengths } from "../shared/types.js";

type ChunkMap = Pick<SourceMapPayload, "version" | "names" | "sources" | "mappings"> & {
  sourceRoot?: string;
};

export const getSourcemapModules = (
  bundleId: string,
  { code, map }: { code: string; map: ChunkMap | null },
  dir: string,
) => {
  const modules: Record<string, ModuleLengths & { id: string }> = {};
  if (!map) return modules;

  // Node returns the source names verbatim. Resolve them once per chunk.
  const chunkDir = path.dirname(path.join(dir, bundleId));
  const root = map.sourceRoot ?? "";
  const rootPrefix = root.endsWith("/") ? root : `${root}/`;
  const sourceMap = new SourceMap({
    file: bundleId,
    version: map.version,
    names: map.names,
    // Terminate the last line so Node 22/24 recognizes a final unmapped segment.
    mappings: map.mappings + ";",
    sourcesContent: [],
    sourceRoot: "",
    sources: map.sources.map((source) => {
      if (source == null) return null;
      if (path.isAbsolute(root) && source.startsWith(rootPrefix)) return path.resolve(source);
      return path.resolve(chunkDir, path.join(root, source));
    }),
  });

  let line = 0;
  let column = 0;
  const codeChars = [...code];
  for (let i = 0; i < codeChars.length; i++, column++) {
    const entry = sourceMap.findEntry(line, column);
    // findEntry can return the last segment of a previous line or an unmapped segment.
    if ("generatedLine" in entry && entry.generatedLine === line && entry.originalSource != null) {
      const id = entry.originalSource;
      const module = (modules[id] ??= { id, renderedLength: 0, gzipLength: 0, brotliLength: 0 });
      module.renderedLength += Buffer.byteLength(codeChars[i]);
    }

    if (code[i] === "\n") {
      line += 1;
      column = -1;
    }
  }

  return modules;
};
