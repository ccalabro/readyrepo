import { resolve } from "node:path";
import { Command } from "commander";
import { harnessScoreAdapter } from "./adapters/harness-score.js";
import { createRepoContext } from "./facts/repoContext.js";

const program = new Command();
program
  .name("readyrepo")
  .description("Evidence-based AI coding readiness reports")
  .version("0.1.0");

program
  .command("scan")
  .argument("<path>", "repository path")
  .option("--raw", "print the harness-score report as JSON")
  .action(async (path: string, options: { raw?: boolean }) => {
    if (options.raw) {
      const result = await harnessScoreAdapter.run(
        createRepoContext(resolve(path)),
      );
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      return;
    }
    process.stdout.write("findings engine arrives in Phase 1\n");
  });

await program.parseAsync(process.argv);
