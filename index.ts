#! /usr/bin/env bun

import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { grepCodebase } from "./src/parser";
import { type GrepResult } from "./src/interfaces";
import { resolve } from "path";

yargs(hideBin(process.argv))
  .command("init", "Initialize Incode in your project", (yargs) => {
    return yargs
      .option("opencode", {
        describe: "Install OpenCode commands",
        type: "boolean",
        default: false,
      });
  }, async (argv) => {
    console.log("\n🚀 Initializing Incode...\n");
    
    if (argv.opencode) {
      const fs = await import("fs/promises");
      const path = await import("path");
      
      // Create .opencode/commands directory
      const opencodeDir = path.resolve(process.cwd(), ".opencode");
      const commandsDir = path.join(opencodeDir, "commands");
      
      try {
        await fs.mkdir(commandsDir, { recursive: true });
        
        // Copy OpenCode commands
        const sourceDir = path.resolve(__dirname, "opencode-commands");
        const files = await fs.readdir(sourceDir);
        
        let copiedCount = 0;
        for (const file of files) {
          if (file.endsWith(".md")) {
            const source = path.join(sourceDir, file);
            const dest = path.join(commandsDir, file);
            await fs.copyFile(source, dest);
            copiedCount++;
          }
        }
        
        console.log(`✅ Installed ${copiedCount} OpenCode commands to .opencode/commands/`);
        console.log("\nAvailable commands:");
        console.log("  - /incode-start");
        console.log("  - /incode-next");
        console.log("  - /incode-implement");
        console.log("  - /incode-validate");
        console.log("  - /incode-status");
        console.log("\nSee .opencode/commands/README.md for usage.\n");
      } catch (error) {
        console.error("❌ Error installing OpenCode commands:", error);
        process.exit(1);
      }
    } else {
      console.log("Incode initialized!");
      console.log("\nTo install OpenCode commands, run:");
      console.log("  incode init --opencode\n");
    }
  })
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
        .option("priority", {
          alias: "p",
          describe: "Filter by priority",
          type: "string",
          choices: ["high", "medium", "low"],
        })
        .option("min-progress", {
          describe: "Minimum progress percentage (0-100)",
          type: "number",
        })
        .option("max-progress", {
          describe: "Maximum progress percentage (0-100)",
          type: "number",
        })
        .option("has-tests", {
          describe: "Show only items with test coverage",
          type: "boolean",
        })
        .option("holes", {
          describe: "Show only holes (progress = 0)",
          type: "boolean",
        })
        .option("ready", {
          describe: "Show only ready holes (progress = 0 with no blocking deps)",
          type: "boolean",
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
        .option("validate", {
          alias: "v",
          describe: "Show validation warnings for metadata",
          type: "boolean",
          default: true,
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
          choices: ["priority", "file", "none"],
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
        priority: argv.priority as string | undefined,
        minProgress: argv["min-progress"] as number | undefined,
        maxProgress: argv["max-progress"] as number | undefined,
        hasTests: argv["has-tests"] as boolean | undefined,
        holes: argv.holes as boolean | undefined,
        ready: argv.ready as boolean | undefined,
        skills,
        pattern: argv.pattern as string | undefined,
        extensions,
      });

      if (results.length === 0) {
        console.log("No metadata blocks found.\n");
        return;
      }

      console.log(`Found ${results.length} metadata block(s)\n`);

      // Validate metadata if requested
      if (argv.validate) {
        const { validateMetadata, validateCrossReferences, formatValidationWarnings } = await import("./src/validators");
        let totalWarnings = 0;
        
        // Validate individual metadata blocks
        for (const result of results) {
          const warnings = validateMetadata(result.metadata, {
            filePath: result.filePath,
            lineNumber: result.lineNumber,
          });
          
          if (warnings.length > 0) {
            totalWarnings += warnings.length;
            console.log(formatValidationWarnings(warnings));
          }
        }
        
        // Validate cross-references (deps and tests)
        const crossRefWarnings = validateCrossReferences(results);
        if (crossRefWarnings.length > 0) {
          totalWarnings += crossRefWarnings.length;
          console.log(formatValidationWarnings(crossRefWarnings));
        }
        
        if (totalWarnings > 0) {
          console.log(`⚠️  Found ${totalWarnings} validation warning(s)\n`);
        }
      }

      // Output based on format
      if (argv.format === "json") {
        console.log(JSON.stringify(results, null, 2));
      } else if (argv.format === "list") {
        outputList(results);
      } else if (argv.format === "table") {
        if (argv["group-by"] === "priority") {
          outputGroupedByPriority(results);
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
    
    if (result.metadata.priority) {
      const priorityIcon = result.metadata.priority === "high" ? "🔴" : 
                          result.metadata.priority === "medium" ? "🟡" : "🟢";
      console.log(`**Priority:** ${priorityIcon} ${result.metadata.priority}`);
    }
    
    if (result.metadata.progress !== undefined) {
      const progressBar = "█".repeat(Math.floor(result.metadata.progress / 10)) + 
                         "░".repeat(10 - Math.floor(result.metadata.progress / 10));
      console.log(`**Progress:** ${progressBar} ${result.metadata.progress}%`);
    }
    
    if (result.metadata.spec) {
      console.log(`**Description:** ${result.metadata.spec}`);
    }
    
    if (result.metadata.deps && result.metadata.deps.length > 0) {
      console.log(`**Dependencies:** ${result.metadata.deps.join(", ")}`);
    }
    
    if (result.metadata.tests && result.metadata.tests.length > 0) {
      console.log(`**Tests:** ✅ ${result.metadata.tests.length} test(s) - ${result.metadata.tests.join(", ")}`);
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
    
    if (result.metadata.priority) {
      console.log(`   - Priority: ${result.metadata.priority}`);
    }
    
    if (result.metadata.progress !== undefined) {
      console.log(`   - Progress: ${result.metadata.progress}%`);
    }
    
    if (result.metadata.spec) {
      console.log(`   - Description: ${result.metadata.spec}`);
    }
    
    if (result.metadata.deps && result.metadata.deps.length > 0) {
      console.log(`   - Dependencies: ${result.metadata.deps.join(", ")}`);
    }
    
    if (result.metadata.tests && result.metadata.tests.length > 0) {
      console.log(`   - Tests: ${result.metadata.tests.join(", ")}`);
    }
    
    if (result.metadata.skills && result.metadata.skills.length > 0) {
      console.log(`   - Skills: ${result.metadata.skills.join(", ")}`);
    }
    console.log();
  });
}

function outputGroupedByPriority(results: GrepResult[]) {
  const grouped = results.reduce(
    (acc, result) => {
      const priority = result.metadata.priority || "unknown";
      if (!acc[priority]) acc[priority] = [];
      acc[priority].push(result);
      return acc;
    },
    {} as Record<string, GrepResult[]>,
  );

  // Sort by priority: high, medium, low, unknown
  const priorityOrder = ["high", "medium", "low", "unknown"];
  const sortedPriorities = Object.keys(grouped).sort((a, b) => {
    return priorityOrder.indexOf(a) - priorityOrder.indexOf(b);
  });

  sortedPriorities.forEach((priority) => {
    const items = grouped[priority];
    if (!items) return;
    
    const icon = priority === "high" ? "🔴" : 
                 priority === "medium" ? "🟡" : 
                 priority === "low" ? "🟢" : "⚪";
    console.log(`\n### ${icon} ${priority.toUpperCase()} (${items.length})`);

    items.forEach((result) => {
      console.log(`- **${result.metadata.id || "Unnamed"}** - ${result.filePath}:${result.lineNumber}`);
      if (result.metadata.progress !== undefined) {
        console.log(`  Progress: ${result.metadata.progress}%`);
      }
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
      if (result.metadata.priority) {
        console.log(`  Priority: ${result.metadata.priority}`);
      }
      if (result.metadata.progress !== undefined) {
        console.log(`  Progress: ${result.metadata.progress}%`);
      }
      if (result.metadata.spec) {
        console.log(`  ${result.metadata.spec}`);
      }
    });
  });
}
