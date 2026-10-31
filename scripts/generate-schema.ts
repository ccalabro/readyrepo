import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { findingsSchema, indexSchema } from "../src/findings/schema.js";

const schemaDirectory = resolve("schema");
await mkdir(schemaDirectory, { recursive: true });
await Promise.all([
  writeFile(
    resolve(schemaDirectory, "findings.schema.json"),
    `${JSON.stringify(z.toJSONSchema(findingsSchema, { unrepresentable: "any" }), null, 2)}\n`,
  ),
  writeFile(
    resolve(schemaDirectory, "index.schema.json"),
    `${JSON.stringify(z.toJSONSchema(indexSchema, { unrepresentable: "any" }), null, 2)}\n`,
  ),
]);
