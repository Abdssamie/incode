#! /usr/bin/env bun

import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { grepCodebase, type GrepResult } from "./src/parser";
import { resolve } from "path";

yargs(hideBin(process.argv))
  .command("init", "Initialize Incode in you project")
  .command(
    "scan [directory]",
    "Scan codebase for metadata blocks",
    (yargs) => {
      return yargs
        .positional("directory", {
          describe: "Directory to scan",
          type: "string",
          default: ".",
        })
        .option("status", {
          alias: "s",
          describe: "Filter by status",
          type: "string",
          choices: ["done", "in-progress", "not-started", "deprecated"],
        })
        .option("skills", {
          alias: "k",
          describe: "Filter by skills (comma-separated)",
          type: "string",
        })
        .option("pattern", {
          alias: "p",
          describe: "Glob pattern for file filtering (e.g., **/*.ts)",
          type: "string",
        })
        .option("extensions", {
          alias: "e",
          describe: "File extensions to search (comma-separated, e.g., ts,js,py)",
          type: "string",
        })
        .option("format", {
          alias: "f",
          describe: "Output format",
          type: "string",
          choices: ["table", "json", "list"],
          default: "table",
        })
        .option("group-by", {
          alias: "g",
          describe: "Group results by field",
          type: "string",
          choices: ["status", "file", "none"],
          default: "none",
        });
    },
    async (argv) => {
      const directory = resolve(argv.directory as string);
      const skills = argv.skills
        ? (argv.skills as string).split(",").map((s) => s.trim())
        : undefined;
      const extensions = argv.extensions
        ? (argv.extensions as string).split(",").map((e) => e.trim())
        : undefined;

      console.log(`\nScanning ${directory}...\n`);

      const results = await grepCodebase(directory, {
        status: argv.status as string | undefined,
        skills,
        pattern: argv.pattern as string | undefined,
        extensions,
      });

      if (results.length === 0) {
        console.log("No metadata blocks found.\n");
        return;
      }

      console.log(`Found ${results.length} metadata block(s)\n`);

      // Output based on format
      if (argv.format === "json") {
        console.log(JSON.stringify(results, null, 2));
      } else if (argv.format === "list") {
        outputList(results);
      } else if (argv.format === "table") {
        if (argv["group-by"] === "status") {
          outputGroupedByStatus(results);
        } else if (argv["group-by"] === "file") {
          outputGroupedByFile(results);
        } else {
          outputTable(results);
        }
      }

      console.log();
    },
  )
  .demandCommand(1, "You need at least one command")
  .help()
  .alias("help", "h")
  .parse();

// Output formatters
function outputTable(results: GrepResult[]) {
  results.forEach((result, index) => {
    if (index > 0) console.log("");
    
    console.log(`## ${result.metadata.id || "Unnamed"}`);
    console.log(`**Location:** ${result.filePath}:${result.lineNumber}`);
    if (result.metadata.status) {
      console.log(`**Status:** ${result.metadata.status}`);
    }
    if (result.metadata.spec) {
      console.log(`**Description:** ${result.metadata.spec}`);
    }
    if (result.metadata.deps && result.metadata.deps.length > 0) {
      console.log(`**Dependencies:** ${result.metadata.deps.join(", ")}`);
    }
    if (result.metadata.skills && result.metadata.skills.length > 0) {
      console.log(`**Skills:** ${result.metadata.skills.join(", ")}`);
    }
  });
}

function outputList(results: GrepResult[]) {
  results.forEach((result, index) => {
    console.log(`${index + 1}. **${result.metadata.id || "Unnamed"}**`);
    console.log(`   - Location: ${result.filePath}:${result.lineNumber}`);
    if (result.metadata.status) {
      console.log(`   - Status: ${result.metadata.status}`);
    }
    if (result.metadata.spec) {
      console.log(`   - Description: ${result.metadata.spec}`);
    }
    if (result.metadata.deps && result.metadata.deps.length > 0) {
      console.log(`   - Dependencies: ${result.metadata.deps.join(", ")}`);
    }
    if (result.metadata.skills && result.metadata.skills.length > 0) {
      console.log(`   - Skills: ${result.metadata.skills.join(", ")}`);
    }
    console.log();
  });
}

function outputGroupedByStatus(results: GrepResult[]) {
  const grouped = results.reduce(
    (acc, result) => {
      const status = result.metadata.status || "unknown";
      if (!acc[status]) acc[status] = [];
      acc[status].push(result);
      return acc;
    },
    {} as Record<string, GrepResult[]>,
  );

  Object.entries(grouped).forEach(([status, items]) => {
    console.log(`\n### ${status.toUpperCase()} (${items.length})`);

    items.forEach((result) => {
      console.log(`- **${result.metadata.id || "Unnamed"}** - ${result.filePath}:${result.lineNumber}`);
      if (result.metadata.spec) {
        console.log(`  ${result.metadata.spec}`);
      }
    });
  });
}

function outputGroupedByFile(results: GrepResult[]) {
  const grouped = results.reduce(
    (acc, result) => {
      const filePath = result.filePath;
      if (!acc[filePath]) acc[filePath] = [];
      acc[filePath].push(result);
      return acc;
    },
    {} as Record<string, GrepResult[]>,
  );

  Object.entries(grouped).forEach(([filePath, items]) => {
    console.log(`\n### ${filePath} (${items.length})`);

    items.forEach((result) => {
      console.log(`- Line ${result.lineNumber}: **${result.metadata.id || "Unnamed"}**`);
      if (result.metadata.status) {
        console.log(`  Status: ${result.metadata.status}`);
      }
      if (result.metadata.spec) {
        console.log(`  ${result.metadata.spec}`);
      }
    });
  });
}
