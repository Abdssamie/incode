import { readdir, stat } from "fs/promises";
import { join, extname } from "path";
import { parseArrayTag } from "./helpers/parseArrayTag";
import { extractCommentBlocks } from "./helpers/extractCommentBlocks";
import { scanFileForMetadataWithOptions } from "./helpers/scanFileForMetadata";
import type {
  MetadataBlock,
  MetadataWithLocation,
  GrepOptions,
  GrepResult,
} from "./interfaces";
import type { Priority, Progress } from "./types";
import {
  CODE_EXTENSIONS,
  SKIP_DIRECTORIES,
  REGEX_DEPS,
  REGEX_ID,
  REGEX_PRIORITY,
  REGEX_PROGRESS,
  REGEX_SKILLS,
  REGEX_SPEC,
  REGEX_TESTS,
} from "./constants";

/**
 * Parses a comment block and extracts metadata using @tag: value format
 *
 * Example:
 *   // @priority: high
 *   // @progress: 75
 *   // @deps: ["auth-provider", "db-client"]
 *   // @tests: ["auth.test.ts"]
 *   // @spec: This module handles user session validation.
 *
 * @param commentBlock - The comment block to parse
 * @returns Parsed metadata object or null if no metadata found
 */
export function parseCommentBlock(commentBlock: string): MetadataBlock | null {
  // Clean the comment block by removing comment markers
  const cleanedBlock = commentBlock
    .split("\n")
    .map((line) => {
      let cleaned = line.trim();
      // Remove common comment markers
      cleaned = cleaned.replace(/^\/\*\*?/, ""); // Remove /* or /**
      cleaned = cleaned.replace(/^\*\//, ""); // Remove */
      cleaned = cleaned.replace(/^\*\s?/, ""); // Remove leading * (JSDoc style)
      cleaned = cleaned.replace(/^\/\/\/?/, ""); // Remove // or ///
      cleaned = cleaned.replace(/^#/, ""); // Remove # (Python/Shell style)
      return cleaned.trim();
    })
    .join("\n");

  // finding id tag using pre-compiled regex
  const id: string | undefined = cleanedBlock.match(REGEX_ID)?.[1];

  // finding priority tag using pre-compiled regex
  const priority: Priority | undefined = cleanedBlock.match(REGEX_PRIORITY)?.[1] as Priority;

  // finding progress tag using pre-compiled regex
  const progressMatch = cleanedBlock.match(REGEX_PROGRESS);
  const progress: Progress | undefined = progressMatch?.[1] ? parseInt(progressMatch[1], 10) : undefined;

  // finding deps tag using helper function
  const depsMatch = cleanedBlock.match(REGEX_DEPS);
  const deps = parseArrayTag(depsMatch);

  // finding tests tag using helper function
  const testsMatch = cleanedBlock.match(REGEX_TESTS);
  const tests = parseArrayTag(testsMatch);

  // finding spec tag (supports multiline) using pre-compiled regex
  let spec: string | undefined = cleanedBlock.match(REGEX_SPEC)?.[1];

  // Clean up spec: remove extra whitespace and normalize line breaks
  if (spec) {
    spec = spec
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .join(" ")
      .trim();
  }

  spec = spec && spec.length > 0 ? spec : undefined;

  // finding skills tag using helper function
  const skillsMatch = cleanedBlock.match(REGEX_SKILLS);
  const skills = parseArrayTag(skillsMatch);

  // Return null if no metadata tags were found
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
    skills,
  };
}

/**
 * Extracts all metadata blocks from file content
 *
 * @param fileContent - The content of the file to parse
 * @returns Array of metadata blocks with their locations
 */
export function extractMetadata(fileContent: string): MetadataWithLocation[] {
  const results: MetadataWithLocation[] = [];
  const commentBlocks = extractCommentBlocks(fileContent);

  for (const { block, lineNumber } of commentBlocks) {
    const metadata = parseCommentBlock(block);

    // Only include blocks that have at least one metadata tag
    if (
      metadata &&
      Object.keys(metadata).some((key) => metadata[key] !== undefined)
    ) {
      results.push({
        metadata,
        lineNumber,
        rawComment: block,
      });
    }
  }

  return results;
}

/**
 * Recursively greps a codebase directory for metadata blocks
 *
 * @param directory - The directory to search
 * @param options - Optional filtering options
 * @returns Array of grep results with file paths and metadata
 */
export async function grepCodebase(
  directory: string,
  options?: GrepOptions,
): Promise<GrepResult[]> {
  const results: GrepResult[] = [];

  // Use custom extensions if provided, otherwise use default
  const extensionsToSearch = options?.extensions
    ? new Set(
        options.extensions.map((ext) =>
          ext.toLowerCase().startsWith(".")
            ? ext.toLowerCase()
            : `.${ext.toLowerCase()}`,
        ),
      )
    : CODE_EXTENSIONS;

  async function traverseDirectory(dir: string): Promise<void> {
    try {
      const entries = await readdir(dir);

      // Process all entries in parallel
      await Promise.all(
        entries.map(async (entry) => {
          const fullPath = join(dir, entry);

          try {
            const stats = await stat(fullPath);

            if (stats.isDirectory()) {
              // Skip common directories that shouldn't be searched
              if (!SKIP_DIRECTORIES.has(entry)) {
                await traverseDirectory(fullPath);
              }
            } else if (stats.isFile()) {
              const ext = extname(fullPath).toLowerCase();

              // Check if it's a code file with the specified extensions
              if (extensionsToSearch.has(ext)) {
                await scanFileForMetadataWithOptions(
                  fullPath,
                  results,
                  options,
                ).catch((error) => {
                  console.warn(`Warning: Failed to scan ${fullPath}:`, error);
                });
              }
            }
          } catch (error) {
            // Skip entries that can't be accessed
            console.warn(`Warning: Could not access ${fullPath}:`, error);
          }
        }),
      );
    } catch (error) {
      // Silently skip directories that can't be read (e.g., missing, permission issues)
    }
  }

  await traverseDirectory(directory);
  return results;
}
