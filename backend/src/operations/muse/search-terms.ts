import "@/config/dotenv";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import prisma from "@/modules/muse-capture/database";
import { importTerms, purgeTerms } from "@/modules/muse-search-terms/repository";

async function main() {
  const [command, file, flag] = process.argv.slice(2);
  if (process.argv.length > 5 || (flag && flag !== "--apply")) throw new Error("invalid_arguments");
  const apply = flag === "--apply" || file === "--apply";
  if (command === "purge" && (!file || file === "--apply")) {
    console.log(JSON.stringify(await purgeTerms(prisma, apply)));
    return;
  }
  if (command !== "import" || !file) throw new Error("invalid_arguments");
  const catalog = process.env.MUSE_SEARCH_TERMS_REVIEWED_FILE;
  if (!catalog || statSync(file).size > 16 * 1024 * 1024 || statSync(catalog).size > 1024 * 1024)
    throw new Error("invalid_input");
  const approved: unknown = JSON.parse(readFileSync(catalog, "utf8"));
  if (!Array.isArray(approved) || !approved.every((v) => typeof v === "string"))
    throw new Error("invalid_catalog");
  const source = readFileSync(file, "utf8");
  console.log(
    JSON.stringify({
      source_ref: createHash("sha256").update(source).digest("hex"),
      ...(await importTerms(prisma, JSON.parse(source), new Set<string>(approved), apply)),
    }),
  );
}
main()
  .catch(() => {
    // No paths, source rows, terms or provider messages in output.
    console.error(JSON.stringify({ schema_version: "1.0", code: "search_terms_operation_failed" }));
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
