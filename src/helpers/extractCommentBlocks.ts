/**
 * Builds a map of character positions that are inside string literals.
 * 
 * Purpose: Prevents false positives by identifying comment-like patterns inside strings.
 * For example, in `const x = "// @status: todo"`, the @status tag should be ignored
 * because it's inside a string literal, not a real comment.
 * 
 * Algorithm:
 * - Scans through the entire file character by character
 * - Tracks whether we're currently inside a string (single quote, double quote, or backtick)
 * - Handles escaped characters (e.g., "He said \"hello\"")
 * - Returns a Set of all character positions that are inside strings
 * 
 * Performance: O(n) where n is the file size - much faster than checking each position individually
 * 
 * Known Limitation: Does not account for quotes inside comments (e.g., // Don't do this)
 * which can cause false positives. This is a trade-off for simplicity.
 * 
 * @param content - The full source code content to analyze
 * @returns Set of character positions (indices) that are inside string literals
 * 
 * @example
 * const code = 'const x = "// fake"; // real';
 * const map = buildStringLiteralMap(code);
 * map.has(11) // true - position 11 is inside "// fake"
 * map.has(22) // false - position 22 is in the real comment
 */
export function buildStringLiteralMap(content: string): Set<number> {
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

        // Handle escaped characters (e.g., \" or \')
        if (escaped) {
            escaped = false;
            continue;
        }

        if (char === '\\') {
            escaped = true;
            continue;
        }

        // Toggle string state when encountering quotes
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
 * Extracts a multi-line comment block.
 * 
 * Purpose: Handles C-style and JSDoc-style multi-line comments that span multiple lines.
 * Supports both standard block comments and documentation comments.
 * 
 * Algorithm:
 * 1. Starting from the line with the opening delimiter, collect all subsequent lines
 * 2. Continue until we find a line containing the closing delimiter
 * 3. Track the character offset to maintain accurate position tracking
 * 4. Return null if the comment is never closed (incomplete comment)
 * 
 * @param lines - Array of all lines in the file
 * @param startIndex - The line number where the comment starts (0-based)
 * @param currentOffset - Current character position in the file (for tracking)
 * 
 * @returns Object containing:
 *   - block: The extracted comment text (or null if incomplete)
 *   - lineNumber: Starting line number (1-based for user display)
 *   - newIndex: Next line to process after this comment
 *   - newOffset: Updated character offset after this comment
 * 
 * @example
 * Input lines:
 *   ["comment start", "   continues", "   here end", "code"]
 * 
 * Output:
 *   {
 *     block: "comment start\n   continues\n   here end",
 *     lineNumber: 1,
 *     newIndex: 3,
 *     newOffset: 35
 *   }
 */
function extractMultiLineComment(
    lines: string[],
    startIndex: number,
    currentOffset: number
): {
    block: string | null;
    lineNumber: number;
    newIndex: number;
    newOffset: number
} {
    let block = '';
    let foundEnd = false;
    let i = startIndex;
    let offset = currentOffset;

    // Collect lines until we find the closing */
    while (i < lines.length) {
        const currentLine = lines[i] ?? '';
        block += currentLine + '\n';

        if (currentLine.includes('*/')) {
            foundEnd = true;
            offset += currentLine.length + 1; // +1 for newline
            i++;
            break;
        }
        offset += currentLine.length + 1;
        i++;
    }

    return {
        block: foundEnd ? block.trim() : null, // null if comment never closed
        lineNumber: startIndex + 1, // Convert to 1-based line number
        newIndex: i,
        newOffset: offset
    };
}

/**
 * Extracts consecutive single-line comments into a single block.
 * 
 * Purpose: Handles single-line comment styles and groups consecutive comments together.
 * Supports JavaScript/TypeScript style and Python/Shell style comments.
 * 
 * Why group consecutive comments?
 * Metadata tags often span multiple comment lines:
 *   // @status: in-progress
 *   // @deps: ["auth", "db"]
 *   // @spec: This function validates user input
 * 
 * These should be treated as ONE comment block, not three separate blocks.
 * 
 * Algorithm:
 * 1. Starting from the first comment line, collect all consecutive lines with the same comment style
 * 2. Stop when we encounter a non-comment line or a different comment style
 * 3. Track the character offset for accurate position tracking
 * 
 * @param lines - Array of all lines in the file
 * @param startIndex - The line number where the comment starts (0-based)
 * @param currentOffset - Current character position in the file (for tracking)
 * @param commentPrefix - The comment style to match ('#' for Python/Shell, '//' for JS/TS)
 * 
 * @returns Object containing:
 *   - block: The extracted comment text (always returns a string, never null)
 *   - lineNumber: Starting line number (1-based for user display)
 *   - newIndex: Next line to process after this comment block
 *   - newOffset: Updated character offset after this comment block
 * 
 * @example
 * Input lines:
 *   ["// Line 1", "// Line 2", "code", "// Line 3"]
 * 
 * Output (starting at index 0):
 *   {
 *     block: "// Line 1\n// Line 2",
 *     lineNumber: 1,
 *     newIndex: 2,  // Stops at "code"
 *     newOffset: 20
 *   }
 */
function extractSingleLineComments(
    lines: string[],
    startIndex: number,
    currentOffset: number,
    commentPrefix: '#' | '//'
): {
    block: string;
    lineNumber: number;
    newIndex: number;
    newOffset: number
} {
    let block = '';
    let i = startIndex;
    let offset = currentOffset;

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

/**
 * Extracts all comment blocks from source code content.
 * 
 * Purpose: Main entry point for comment extraction. Scans through source code and identifies
 * all comment blocks while avoiding false positives from comment-like patterns in strings.
 * 
 * Strategy:
 * 1. Build a "string literal map" to identify which character positions are inside strings
 * 2. Scan line-by-line through the file
 * 3. Skip empty lines and lines inside string literals
 * 4. When a comment is detected, delegate to specialized extractors:
 *    - extractMultiLineComment() for block comments
 *    - extractSingleLineComments() for line comments
 * 5. Collect all extracted blocks with their line numbers
 * 
 * Supported Comment Styles:
 * - Multi-line: /* ... *\/ and /** ... *\/ (C-style, JSDoc)
 * - Single-line: // and /// (JavaScript, TypeScript, C++, etc.)
 * - Single-line: # (Python, Shell, Ruby, etc.)
 * 
 * False Positive Prevention:
 * The function uses buildStringLiteralMap() to avoid extracting fake comments from strings:
 *   const x = "// @status: fake";  // @status: real
 *   Only the second @status tag will be extracted.
 * 
 * Known Limitation:
 * Quotes inside comments can confuse the string literal detector:
 *   // Don't do this
 *   // @status: todo  <- May be incorrectly skipped
 * 
 * This is a trade-off for simplicity. A full solution would require a proper lexer
 * that understands both strings AND comments simultaneously.
 * 
 * @param content - The full source code content to scan
 * @returns Array of comment blocks, each with:
 *   - block: The raw comment text
 *   - lineNumber: Starting line number (1-based)
 * 
 * @example
 * const code = `
 *   // @status: todo
 *   // @deps: ["auth"]
 *   function test() {}
 * `;
 * 
 * const blocks = extractCommentBlocks(code);
 * // Returns: [{ block: "// @status: todo\n// @deps: [\"auth\"]", lineNumber: 2 }]
 */
export function extractCommentBlocks(
    content: string): Array<{ block: string; lineNumber: number; }> {
    const blocks: Array<{ block: string; lineNumber: number; }> = [];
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

        // Multi-line comment blocks
        if (trimmedLine.startsWith('/*') || trimmedLine.startsWith('/**')) {
            const result = extractMultiLineComment(lines, i, currentOffset);
            
            if (result.block !== null) {
                blocks.push({ block: result.block, lineNumber: result.lineNumber });
            }
            
            i = result.newIndex;
            currentOffset = result.newOffset;
            continue;
        }

        // Consecutive single-line comments
        if (trimmedLine.startsWith('//') || trimmedLine.startsWith('///') || trimmedLine.startsWith('#')) {
            const commentPrefix = trimmedLine.startsWith('#') ? '#' : '//';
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
