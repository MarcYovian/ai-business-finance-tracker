import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(path.join(process.cwd(), "package.json"), {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const { generateOpenApiDocument } = jiti("./src/server/openapi/generator.ts");

const doc = generateOpenApiDocument();
const outPath = path.resolve(process.cwd(), "docs/api/openapi.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(doc, null, 2)}\n`, "utf-8");

const pathCount = Object.keys(doc.paths ?? {}).length;
const schemaCount = Object.keys(doc.components?.schemas ?? {}).length;
console.log(
  `Generated OpenAPI ${doc.openapi} spec at ${path.relative(process.cwd(), outPath)} (${pathCount} paths, ${schemaCount} schemas).`
);
