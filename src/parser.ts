import { readFile, readdir, stat } from "fs/promises";
import { join, extname } from "path";
import { minimatch } from "minimatch";

export type Status = "done" | "in-progress" | "todo" | "deprecated";

// Pre-compiled regex patterns for better performance
const REGEX_ID = /@id:\s*([^\s\n]+)/;
const REGEX_STATUS = /@status:\s*(done|in-progress|todo|deprecated)/;
const REGEX_DEPS = /@deps:\s*\[([^\]]*)\]/;
const REGEX_SPEC = /@spec:\s*([\s\S]*?)(?=\n\s*@\w+:|$)/;
const REGEX_SKILLS = /@skills:\s*\[([^\]]*)\]/;

// Configuration: Code file extensions to search
const CODE_EXTENSIONS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs',
  '.py', '.rb', '.java', '.c', '.cpp', '.cc', '.cxx', '.h', '.hpp',
  '.cs', '.go', '.rs', '.php', '.swift', '.kt', '.kts',
  '.scala', '.sh', '.bash', '.zsh', '.fish',
  '.vue', '.svelte', '.astro',
  '.sql', '.r', '.m', '.mm',
  '.dart', '.lua', '.pl', '.pm',
]);

// Configuration: Directories to skip during traversal
const SKIP_DIRECTORIES = new Set([
  'node_modules', '.git', 'dist', 'build', '.next', 
  'coverage', '.cache', '.vscode', '.idea', 'out',
  'target', 'bin', 'obj', '__pycache__', '.pytest_cache',
]);

/**
 * Represents a metadata block extracted from code comments
 */
export interface MetadataBlock {
  id?: string;
  status?: Status;
  deps?: string[];
  spec?: string;
  skills?: string[];
  [key: string]: any; // Allow additional custom fields
}

/**
 * Represents metadata with its location in a file
 */
export interface MetadataWithLocation {
  metadata: MetadataBlock;
  lineNumber: number;
  rawComment: string;
}

/**
 * Result from grepping the codebase
 */
export interface GrepResult {
  filePath: string;
  metadata: MetadataBlock;
  lineNumber: number;
  rawComment: string;
}

/**
 * Options for filtering grep results
 */
export interface GrepOptions {
  status?: string;
  skills?: string[];
  pattern?: string; // glob pattern for file filtering
  extensions?: string[]; // file extensions to search (e.g., ['.ts', '.js'])
}

/**
 * Helper function to parse array tags (deps, skills)
 */
function parseArrayTag(match: RegExpMatchArray | null): string[] | undefined {
  if (!match || match[1] === undefined) {
    return undefined;
  }
  
  const arrayString = match[1].trim();
  if (arrayString.length === 0) {
    return [];
  }
  
  return arrayString
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, ""))
    .filter(s => s.length > 0);
}

/**
 * Parses a comment block and extracts metadata using @tag: value format
 *
 * Example:
 *   // @status: in-progress
 *   // @deps: ["auth-provider", "db-client"]
 *   // @spec: This module handles user session validation.
 *
 * @param commentBlock - The comment block to parse
 * @returns Parsed metadata object or null if no metadata found
 */
export function parseCommentBlock(commentBlock: string): MetadataBlock | null {
  // Clean the comment block by removing comment markers
  const cleanedBlock = commentBlock
    .split('\n')
    .map(line => {
      let cleaned = line.trim();
      // Remove common comment markers
      cleaned = cleaned.replace(/^\/\*\*?/, ''); // Remove /* or /**
      cleaned = cleaned.replace(/^\*\//, '');     // Remove */
      cleaned = cleaned.replace(/^\*\s?/, '');    // Remove leading * (JSDoc style)
      cleaned = cleaned.replace(/^\/\/\/?/, '');  // Remove // or ///
      cleaned = cleaned.replace(/^#/, '');        // Remove # (Python/Shell style)
      return cleaned.trim();
    })
    .join('\n');

  // finding id tag using pre-compiled regex
  const id: string | undefined = cleanedBlock.match(REGEX_ID)?.[1];

  // finding status tag using pre-compiled regex
  const status: Status = cleanedBlock.match(REGEX_STATUS)?.[1] as Status;

  // finding deps tag using helper function
  const depsMatch = cleanedBlock.match(REGEX_DEPS);
  const deps = parseArrayTag(depsMatch);

  // finding spec tag (supports multiline) using pre-compiled regex
  let spec: string | undefined = cleanedBlock.match(REGEX_SPEC)?.[1];

  // Clean up spec: remove extra whitespace and normalize line breaks
  if (spec) {
    spec = spec
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .join(' ')
      .trim();
  }

  spec = spec && spec.length > 0 ? spec : undefined;

  // finding skills tag using helper function
  const skillsMatch = cleanedBlock.match(REGEX_SKILLS);
  const skills = parseArrayTag(skillsMatch);

  // Return null if no metadata tags were found
  if (!id && !status && !deps && !spec && !skills) {
    return null;
  }

  return {
    id,
    status,
    deps,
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
    if (metadata && Object.keys(metadata).some(key => metadata[key] !== undefined)) {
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
    ? new Set(options.extensions.map(ext => ext.toLowerCase().startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`))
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
                // Apply pattern filter if provided
                if (options?.pattern && !minimatch(fullPath, options.pattern)) {
                  return;
                }

                try {
                  const content = await readFile(fullPath, 'utf-8');
                  const metadataBlocks = extractMetadata(content);

                  for (const { metadata, lineNumber, rawComment } of metadataBlocks) {
                    // Apply status filter
                    if (options?.status && metadata.status !== options.status) {
                      continue;
                    }

                    // Apply skills filter
                    if (options?.skills && options.skills.length > 0) {
                      if (!metadata.skills || !options.skills.some(skill => metadata.skills?.includes(skill))) {
                        continue;
                      }
                 }

                    results.push({
                      filePath: fullPath,
                      metadata,
                      lineNumber,
                      rawComment,
                    });
                  }
                } catch (error) {
                  // Silently skip files that can't be read (e.g., binary files, permission issues)
                  console.warn(`Warning: Could not read file ${fullPath}:`, error);
                }
              }
            }
          } catch (error) {
            // Skip entries that can't be accessed
            console.warn(`Warning: Could not access ${fullPath}:`, error);
          }
        })
      );
    } catch (error) {
      // Silently skip directories that can't be read (e.g., missing, permission issues)
      // Don't log error for missing directories to avoid noise in tests
    }
  }

  await traverseDirectory(directory);
  return results;
}

/**
 * Helper: Builds a map of positions that are inside string literals
 * This is more efficient than checking each position individually (O(n) vs O(n²))
 */
function buildStringLiteralMap(content: string): Set<number> {
  const stringPositions = new Set<number>();
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;
  let escaped = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    
    // Mark current position if inside a string
    if (inSingleQuote || inDoubleQuote || inBacktick) {
      stringPositions.add(i);
    }
    
    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === '\\') {
      escaped = true;
      continue;
    }

    if (char === "'" && !inDoubleQuote && !inBacktick) {
      inSingleQuote = !inSingleQuote;
    } else if (char === '"' && !inSingleQuote && !inBacktick) {
      inDoubleQuote = !inDoubleQuote;
    } else if (char === '`' && !inSingleQuote && !inDoubleQuote) {
      inBacktick = !inBacktick;
    }
  }

  return stringPositions;
}

/**
 * Helper: Extracts comment blocks from content
 */
function extractCommentBlocks(
  content: string,
): Array<{ block: string; lineNumber: number }> {
  const blocks: Array<{ block: string; lineNumber: number }> = [];
  const lines = content.split('\n');
  
  // Build string literal map once for O(n) instead of O(n²)
  const stringLiteralMap = buildStringLiteralMap(content);
  
  let currentOffset = 0;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    
    if (line.trim().length === 0) {
      currentOffset += line.length + 1;
      i++;
      continue;
    }
    
    const trimmedLine = line.trim();
    
    // Check if we're in a string literal at the start of this line
    const position = currentOffset + line.indexOf(trimmedLine);
    if (stringLiteralMap.has(position)) {
      currentOffset += line.length + 1;
      i++;
      continue;
    }

    // Multi-line comment blocks (/* */ or /** */)
    if (trimmedLine.startsWith('/*') || trimmedLine.startsWith('/**')) {
      let block = '';
      const startLine = i;
      let foundEnd = false;

      while (i < lines.length) {
        const currentLine = lines[i] ?? '';
        
        block += currentLine + '\n';
        
        if (currentLine.includes('*/')) {
          foundEnd = true;
          currentOffset += currentLine.length + 1;
          i++;
          break;
        }
        currentOffset += currentLine.length + 1;
        i++;
      }

      if (foundEnd) {
        blocks.push({ block: block.trim(), lineNumber: startLine + 1 });
      }
      continue;
    }

    // Consecutive single-line comments (//, ///, #)
    if (trimmedLine.startsWith('//') || trimmedLine.startsWith('///') || trimmedLine.startsWith('#')) {
      let block = '';
      const startLine = i;
      const commentPrefix = trimmedLine.startsWith('#') ? '#' : '//';

      while (i < lines.length) {
        const currentLine = lines[i] ?? '';
        const currentTrimmed = currentLine.trim();
        
        // Check for the same comment style
        const isComment = commentPrefix === '#' 
          ? currentTrimmed.startsWith('#')
          : (currentTrimmed.startsWith('//') || currentTrimmed.startsWith('///'));

        if (!isComment) {
          break;
        }

        block += currentLine + '\n';
        currentOffset += currentLine.length + 1;
        i++;
      }

      blocks.push({ block: block.trim(), lineNumber: startLine + 1 });
      continue;
    }

    currentOffset += line.length + 1;
    i++;
  }

  return blocks;
}

/**
 * Helper: Parses a value from string (handles arrays, booleans, numbers, strings)
 */
function parseValue(value: string): any {
  const trimmed = value.trim();

  // Try to parse as JSON first (handles arrays, objects, booleans, numbers, null)
  try {
    return JSON.parse(trimmed);
  } catch {
    // If JSON parsing fails, return as string
    // Remove surrounding quotes if present
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
      return trimmed.slice(1, -1);
    }
    return trimmed;
  }
}
