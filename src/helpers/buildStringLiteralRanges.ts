/**
 * Builds an array of ranges representing string literal positions in source code.
 * 
 * Purpose: Identifies the start and end positions of all string literals in code,
 * while properly handling comments that appear before strings.
 * 
 * Key Difference from buildStringLiteralMap:
 * - Returns ranges (start/end pairs) instead of a Set of individual positions
 * - Skips comments BEFORE processing strings (comments take precedence)
 * - More memory efficient for checking if a position is in a string (binary search on ranges)
 * 
 * Algorithm:
 * 1. Scan through content character by character
 * 2. When encountering a comment delimiter (// or /*), skip to the end of the comment
 * 3. When encountering a quote (', ", or `), track the string range until the closing quote
 * 4. Handle escaped characters within strings (e.g., "He said \"hello\"")
 * 5. Return all string ranges found
 * 
 * Use Cases:
 * - When you need to check if multiple positions fall within the same string
 * - When you need to know the exact boundaries of string literals
 * - When comments should be processed separately from strings
 * 
 * Performance: O(n) where n is the content length
 * 
 * Known Limitations:
 * - Does not handle template literal expressions (e.g., `${expr}`)
 * - Does not handle regex literals (e.g., /pattern/)
 * - Assumes comments outside strings are valid (doesn't validate syntax)
 * 
 * @param content - The full source code content to analyze
 * @returns Array of ranges, each with start and end positions (inclusive)
 * 
 * @example
 * const code = '// comment\nconst x = "hello";';
 * const ranges = buildStringLiteralRanges(code);
 * // Returns: [{ start: 21, end: 27 }]
 * // The comment is skipped, only the string "hello" is captured
 */
export function buildStringLiteralRanges(content: string): { start: number; end: number }[] {
    const stringRanges: { start: number; end: number }[] = [];
    let i = 0;

    while (i < content.length) {
        const char = content[i];
        const next = content[i + 1];

        // 1. If we hit a comment first, skip to the end of the comment
        // Handling // and /* comments
        if (char === '/' && (next === '/' || next === '*')) {
            if (next === '/') {
                i = content.indexOf('\n', i); // Skip to end of line
                if (i === -1) break;
            } else {
                i = content.indexOf('*/', i + 2); // Skip to end of block
                if (i === -1) break;
                i += 1; // Move to the '/' of '*/'
            }
        }
        // Handling python/shell style comments starting with #
        else if (char === "#") {
            // Handle single-line comments starting with #
            i = content.indexOf('\n', i); // Skip to end of line
            if (i === -1) break;
        }
        
        // 2. If we hit a quote first, we are in a string
        else if (char === "'" || char === '"' || char === '`') {
            const quoteType = char;
            const start = i;
            i++;

            while (i < content.length) {
                if (content[i] === '\\') {
                    i += 1; // Skip the backslash AND the next char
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
