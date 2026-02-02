#! /usr/bin/env bun
import {
  __require
} from "./shared/chunk-3s189drz.js";

// index.ts
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

// src/parser.ts
import { readdir, stat } from "fs/promises";
import { join, extname } from "path";

// src/helpers/parseArrayTag.ts
function parseArrayTag(match) {
  if (!match || match[1] === undefined) {
    return;
  }
  const arrayString = match[1].trim();
  if (arrayString.length === 0) {
    return [];
  }
  return arrayString.split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter((s) => s.length > 0);
}

// src/helpers/extractCommentBlocks.ts
function buildStringLiteralRanges(content) {
  const stringRanges = [];
  let i = 0;
  while (i < content.length) {
    const char = content[i];
    const next = content[i + 1];
    if (char === "/" && (next === "/" || next === "*")) {
      if (next === "/") {
        i = content.indexOf(`
`, i);
        if (i === -1)
          break;
      } else {
        i = content.indexOf("*/", i + 2);
        if (i === -1)
          break;
        i += 1;
      }
    } else if (char === "'" || char === '"' || char === "`") {
      const quoteType = char;
      const start = i;
      i++;
      while (i < content.length) {
        if (content[i] === "\\") {
          i += 1;
        } else if (content[i] === quoteType) {
          stringRanges.push({ start, end: i });
          break;
        }
        i++;
      }
    }
    i++;
  }
  return stringRanges;
}
function isPositionInString(position, ranges) {
  return ranges.some((r) => position >= r.start && position <= r.end);
}
function extractMultiLineComment(lines, startIndex, currentOffset) {
  let block = "";
  let foundEnd = false;
  let i = startIndex;
  let offset = currentOffset;
  while (i < lines.length) {
    const currentLine = lines[i] ?? "";
    block += currentLine + `
`;
    if (currentLine.includes("*/")) {
      foundEnd = true;
      offset += currentLine.length + 1;
      i++;
      break;
    }
    offset += currentLine.length + 1;
    i++;
  }
  return {
    block: foundEnd ? block.trim() : null,
    lineNumber: startIndex + 1,
    newIndex: i,
    newOffset: offset
  };
}
function extractSingleLineComments(lines, startIndex, currentOffset, commentPrefix) {
  let block = "";
  let i = startIndex;
  let offset = currentOffset;
  while (i < lines.length) {
    const currentLine = lines[i] ?? "";
    const currentTrimmed = currentLine.trim();
    const isComment = commentPrefix === "#" ? currentTrimmed.startsWith("#") : currentTrimmed.startsWith("//") || currentTrimmed.startsWith("///");
    if (!isComment) {
      break;
    }
    block += currentLine + `
`;
    offset += currentLine.length + 1;
    i++;
  }
  return {
    block: block.trim(),
    lineNumber: startIndex + 1,
    newIndex: i,
    newOffset: offset
  };
}
function extractCommentBlocks(content) {
  const blocks = [];
  const lines = content.split(`
`);
  const stringLiteralRanges = buildStringLiteralRanges(content);
  let currentOffset = 0;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.trim().length === 0) {
      currentOffset += line.length + 1;
      i++;
      continue;
    }
    const trimmedLine = line.trim();
    const position = currentOffset + line.indexOf(trimmedLine);
    if (isPositionInString(position, stringLiteralRanges)) {
      currentOffset += line.length + 1;
      i++;
      continue;
    }
    if (trimmedLine.startsWith("/*") || trimmedLine.startsWith("/**")) {
      const result = extractMultiLineComment(lines, i, currentOffset);
      if (result.block !== null) {
        blocks.push({ block: result.block, lineNumber: result.lineNumber });
      }
      i = result.newIndex;
      currentOffset = result.newOffset;
      continue;
    }
    if (trimmedLine.startsWith("//") || trimmedLine.startsWith("///") || trimmedLine.startsWith("#")) {
      const commentPrefix = trimmedLine.startsWith("#") ? "#" : "//";
      const result = extractSingleLineComments(lines, i, currentOffset, commentPrefix);
      blocks.push({ block: result.block, lineNumber: result.lineNumber });
      i = result.newIndex;
      currentOffset = result.newOffset;
      continue;
    }
    currentOffset += line.length + 1;
    i++;
  }
  return blocks;
}

// src/helpers/scanFileForMetadata.ts
import { minimatch } from "minimatch";
import { readFile } from "fs/promises";
function applyFilters(fullPath, metadataBlocks, results, options) {
  for (const { metadata, lineNumber, rawComment } of metadataBlocks) {
    if (options?.priority && metadata.priority !== options.priority) {
      continue;
    }
    if (options?.minProgress !== undefined && (metadata.progress === undefined || metadata.progress < options.minProgress)) {
      continue;
    }
    if (options?.maxProgress !== undefined && (metadata.progress === undefined || metadata.progress > options.maxProgress)) {
      continue;
    }
    if (options?.hasTests !== undefined) {
      const hasTests = metadata.tests && metadata.tests.length > 0;
      if (options.hasTests && !hasTests) {
        continue;
      }
      if (!options.hasTests && hasTests) {
        continue;
      }
    }
    if (options?.holes) {
      if (metadata.progress !== 0) {
        continue;
      }
    }
    if (options?.ready) {
      if (metadata.progress !== 0) {
        continue;
      }
      if (metadata.deps && metadata.deps.length > 0) {
        continue;
      }
    }
    if (options?.skills && options.skills.length > 0) {
      if (!metadata.skills || !options.skills.some((skill) => metadata.skills?.includes(skill))) {
        continue;
      }
    }
    results.push({
      filePath: fullPath,
      metadata,
      lineNumber,
      rawComment
    });
  }
}
async function scanFileForMetadataWithOptions(fullPath, results, options) {
  if (options?.pattern && !minimatch(fullPath, options.pattern)) {
    return;
  }
  try {
    const content = await readFile(fullPath, "utf-8");
    const metadataBlocks = extractMetadata(content);
    applyFilters(fullPath, metadataBlocks, results, {
      priority: options?.priority,
      minProgress: options?.minProgress,
      maxProgress: options?.maxProgress,
      hasTests: options?.hasTests,
      holes: options?.holes,
      ready: options?.ready,
      skills: options?.skills
    });
  } catch (error) {
    console.warn(`Warning: Could not read file ${fullPath}:`, error);
  }
}

// src/constants.ts
var REGEX_ID = /@id:\s*([^\s\n]+)/;
var REGEX_PRIORITY = /@priority:\s*(high|medium|low)/;
var REGEX_PROGRESS = /@progress:\s*(\d+)/;
var REGEX_DEPS = /@deps:\s*\[([^\]]*)\]/;
var REGEX_TESTS = /@tests:\s*\[([^\]]*)\]/;
var REGEX_SPEC = /@spec:\s*([\s\S]*?)(?=\n\s*@\w+:|$)/;
var REGEX_SKILLS = /@skills:\s*\[([^\]]*)\]/;
var CODE_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".mjs",
  ".cjs",
  ".py",
  ".rb",
  ".java",
  ".c",
  ".cpp",
  ".cc",
  ".cxx",
  ".h",
  ".hpp",
  ".cs",
  ".go",
  ".rs",
  ".php",
  ".swift",
  ".kt",
  ".kts",
  ".scala",
  ".sh",
  ".bash",
  ".zsh",
  ".fish",
  ".vue",
  ".svelte",
  ".astro",
  ".sql",
  ".r",
  ".m",
  ".mm",
  ".dart",
  ".lua",
  ".pl",
  ".pm"
]);
var SKIP_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "coverage",
  ".cache",
  ".vscode",
  ".idea",
  "out",
  "target",
  "bin",
  "obj",
  "__pycache__",
  ".pytest_cache"
]);

// src/parser.ts
function parseCommentBlock(commentBlock) {
  const cleanedBlock = commentBlock.split(`
`).map((line) => {
    let cleaned = line.trim();
    cleaned = cleaned.replace(/^\/\*\*?/, "");
    cleaned = cleaned.replace(/^\*\//, "");
    cleaned = cleaned.replace(/^\*\s?/, "");
    cleaned = cleaned.replace(/^\/\/\/?/, "");
    cleaned = cleaned.replace(/^#/, "");
    return cleaned.trim();
  }).join(`
`);
  const id = cleanedBlock.match(REGEX_ID)?.[1];
  const priority = cleanedBlock.match(REGEX_PRIORITY)?.[1];
  const progressMatch = cleanedBlock.match(REGEX_PROGRESS);
  const progress = progressMatch?.[1] ? parseInt(progressMatch[1], 10) : undefined;
  const depsMatch = cleanedBlock.match(REGEX_DEPS);
  const deps = parseArrayTag(depsMatch);
  const testsMatch = cleanedBlock.match(REGEX_TESTS);
  const tests = parseArrayTag(testsMatch);
  let spec = cleanedBlock.match(REGEX_SPEC)?.[1];
  if (spec) {
    spec = spec.split(`
`).map((line) => line.trim()).filter((line) => line.length > 0).join(" ").trim();
  }
  spec = spec && spec.length > 0 ? spec : undefined;
  const skillsMatch = cleanedBlock.match(REGEX_SKILLS);
  const skills = parseArrayTag(skillsMatch);
  if (!id && !priority && !progress && !deps && !tests && !spec && !skills) {
    return null;
  }
  return {
    id,
    priority,
    progress,
    deps,
    tests,
    spec,
    skills
  };
}
function extractMetadata(fileContent) {
  const results = [];
  const commentBlocks = extractCommentBlocks(fileContent);
  for (const { block, lineNumber } of commentBlocks) {
    const metadata = parseCommentBlock(block);
    if (metadata && Object.keys(metadata).some((key) => metadata[key] !== undefined)) {
      results.push({
        metadata,
        lineNumber,
        rawComment: block
      });
    }
  }
  return results;
}
async function grepCodebase(directory, options) {
  const results = [];
  const extensionsToSearch = options?.extensions ? new Set(options.extensions.map((ext) => ext.toLowerCase().startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`)) : CODE_EXTENSIONS;
  async function traverseDirectory(dir) {
    try {
      const entries = await readdir(dir);
      await Promise.all(entries.map(async (entry) => {
        const fullPath = join(dir, entry);
        try {
          const stats = await stat(fullPath);
          if (stats.isDirectory()) {
            if (!SKIP_DIRECTORIES.has(entry)) {
              await traverseDirectory(fullPath);
            }
          } else if (stats.isFile()) {
            const ext = extname(fullPath).toLowerCase();
            if (extensionsToSearch.has(ext)) {
              await scanFileForMetadataWithOptions(fullPath, results, options).catch((error) => {
                console.warn(`Warning: Failed to scan ${fullPath}:`, error);
              });
            }
          }
        } catch (error) {
          console.warn(`Warning: Could not access ${fullPath}:`, error);
        }
      }));
    } catch (error) {}
  }
  await traverseDirectory(directory);
  return results;
}

// index.ts
import { resolve } from "path";
yargs(hideBin(process.argv)).command("init", "Initialize Incode in you project").command("scan [directory]", "Scan codebase for metadata blocks", (yargs2) => {
  return yargs2.positional("directory", {
    describe: "Directory to scan",
    type: "string",
    default: "."
  }).option("priority", {
    alias: "p",
    describe: "Filter by priority",
    type: "string",
    choices: ["high", "medium", "low"]
  }).option("min-progress", {
    describe: "Minimum progress percentage (0-100)",
    type: "number"
  }).option("max-progress", {
    describe: "Maximum progress percentage (0-100)",
    type: "number"
  }).option("has-tests", {
    describe: "Show only items with test coverage",
    type: "boolean"
  }).option("holes", {
    describe: "Show only holes (progress = 0)",
    type: "boolean"
  }).option("ready", {
    describe: "Show only ready holes (progress = 0 with no blocking deps)",
    type: "boolean"
  }).option("skills", {
    alias: "k",
    describe: "Filter by skills (comma-separated)",
    type: "string"
  }).option("pattern", {
    alias: "p",
    describe: "Glob pattern for file filtering (e.g., **/*.ts)",
    type: "string"
  }).option("extensions", {
    alias: "e",
    describe: "File extensions to search (comma-separated, e.g., ts,js,py)",
    type: "string"
  }).option("validate", {
    alias: "v",
    describe: "Show validation warnings for metadata",
    type: "boolean",
    default: true
  }).option("format", {
    alias: "f",
    describe: "Output format",
    type: "string",
    choices: ["table", "json", "list"],
    default: "table"
  }).option("group-by", {
    alias: "g",
    describe: "Group results by field",
    type: "string",
    choices: ["priority", "file", "none"],
    default: "none"
  });
}, async (argv) => {
  const directory = resolve(argv.directory);
  const skills = argv.skills ? argv.skills.split(",").map((s) => s.trim()) : undefined;
  const extensions = argv.extensions ? argv.extensions.split(",").map((e) => e.trim()) : undefined;
  console.log(`
Scanning ${directory}...
`);
  const results = await grepCodebase(directory, {
    priority: argv.priority,
    minProgress: argv["min-progress"],
    maxProgress: argv["max-progress"],
    hasTests: argv["has-tests"],
    holes: argv.holes,
    ready: argv.ready,
    skills,
    pattern: argv.pattern,
    extensions
  });
  if (results.length === 0) {
    console.log(`No metadata blocks found.
`);
    return;
  }
  console.log(`Found ${results.length} metadata block(s)
`);
  if (argv.validate) {
    const { validateMetadata, validateCrossReferences, formatValidationWarnings } = await import("./shared/chunk-4146wg01.js");
    let totalWarnings = 0;
    for (const result of results) {
      const warnings = validateMetadata(result.metadata, {
        filePath: result.filePath,
        lineNumber: result.lineNumber
      });
      if (warnings.length > 0) {
        totalWarnings += warnings.length;
        console.log(formatValidationWarnings(warnings));
      }
    }
    const crossRefWarnings = validateCrossReferences(results);
    if (crossRefWarnings.length > 0) {
      totalWarnings += crossRefWarnings.length;
      console.log(formatValidationWarnings(crossRefWarnings));
    }
    if (totalWarnings > 0) {
      console.log(`⚠️  Found ${totalWarnings} validation warning(s)
`);
    }
  }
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
}).demandCommand(1, "You need at least one command").help().alias("help", "h").parse();
function outputTable(results) {
  results.forEach((result, index) => {
    if (index > 0)
      console.log("");
    console.log(`## ${result.metadata.id || "Unnamed"}`);
    console.log(`**Location:** ${result.filePath}:${result.lineNumber}`);
    if (result.metadata.priority) {
      const priorityIcon = result.metadata.priority === "high" ? "\uD83D\uDD34" : result.metadata.priority === "medium" ? "\uD83D\uDFE1" : "\uD83D\uDFE2";
      console.log(`**Priority:** ${priorityIcon} ${result.metadata.priority}`);
    }
    if (result.metadata.progress !== undefined) {
      const progressBar = "█".repeat(Math.floor(result.metadata.progress / 10)) + "░".repeat(10 - Math.floor(result.metadata.progress / 10));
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
function outputList(results) {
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
function outputGroupedByPriority(results) {
  const grouped = results.reduce((acc, result) => {
    const priority = result.metadata.priority || "unknown";
    if (!acc[priority])
      acc[priority] = [];
    acc[priority].push(result);
    return acc;
  }, {});
  const priorityOrder = ["high", "medium", "low", "unknown"];
  const sortedPriorities = Object.keys(grouped).sort((a, b) => {
    return priorityOrder.indexOf(a) - priorityOrder.indexOf(b);
  });
  sortedPriorities.forEach((priority) => {
    const items = grouped[priority];
    if (!items)
      return;
    const icon = priority === "high" ? "\uD83D\uDD34" : priority === "medium" ? "\uD83D\uDFE1" : priority === "low" ? "\uD83D\uDFE2" : "⚪";
    console.log(`
### ${icon} ${priority.toUpperCase()} (${items.length})`);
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
function outputGroupedByFile(results) {
  const grouped = results.reduce((acc, result) => {
    const filePath = result.filePath;
    if (!acc[filePath])
      acc[filePath] = [];
    acc[filePath].push(result);
    return acc;
  }, {});
  Object.entries(grouped).forEach(([filePath, items]) => {
    console.log(`
### ${filePath} (${items.length})`);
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
