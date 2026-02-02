import { describe, it, expect } from 'vitest'
import { buildStringLiteralRanges } from '../src/helpers/buildStringLiteralRanges'

describe('buildStringLiteralRanges', () => {
  describe('Basic String Detection', () => {
    it('should detect single-quoted strings', () => {
      const code = "const x = 'hello';"
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 16 })
    })

    it('should detect double-quoted strings', () => {
      const code = 'const x = "hello";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 16 })
    })

    it('should detect backtick strings', () => {
      const code = 'const x = `hello`;'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 16 })
    })

    it('should detect multiple strings', () => {
      const code = 'const a = "first"; const b = "second";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(2)
      expect(ranges[0]).toEqual({ start: 10, end: 16 })
      expect(ranges[1]).toEqual({ start: 29, end: 36 })
    })

    it('should handle empty strings', () => {
      const code = 'const x = "";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 11 })
    })
  })

  describe('Escaped Characters', () => {
    it('should handle escaped quotes in double-quoted strings', () => {
      const code = 'const x = "He said \\"hello\\"";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 28 })
    })

    it('should handle escaped quotes in single-quoted strings', () => {
      const code = "const x = 'It\\'s working';"
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 24 })
    })

    it('should handle escaped backslashes', () => {
      const code = 'const path = "C:\\\\Users\\\\file";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 13, end: 29 })
    })

    it('should handle multiple escape sequences', () => {
      const code = 'const x = "\\n\\t\\r\\\\";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 19 })
    })
  })

  describe('Comment Handling - Key Feature', () => {
    it('should skip single-line comments before processing strings', () => {
      const code = '// comment with "fake string"\nconst x = "real";'
      const ranges = buildStringLiteralRanges(code)
      
      // Should only detect the real string, not the one in the comment
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 40, end: 45 })
    })

    it('should skip multi-line comments before processing strings', () => {
      const code = '/* comment with "fake" */ const x = "real";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 36, end: 41 })
    })

    it('should handle nested comment-like patterns in comments', () => {
      const code = '/* /* nested */ "string" */ const x = "real";'
      const ranges = buildStringLiteralRanges(code)
      
      // The function finds the first */ and exits the comment, so "string" is detected
      expect(ranges).toHaveLength(2)
      expect(ranges[0]).toEqual({ start: 16, end: 23 })
      expect(ranges[1]).toEqual({ start: 38, end: 43 })
    })

    it('should handle multiple comments and strings', () => {
      const code = '// "fake1"\nconst a = "real1"; /* "fake2" */ const b = "real2";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(2)
      expect(ranges[0]).toEqual({ start: 21, end: 27 })
      expect(ranges[1]).toEqual({ start: 54, end: 60 })
    })

    it('should handle unclosed multi-line comments', () => {
      const code = '/* unclosed comment "string"'
      const ranges = buildStringLiteralRanges(code)
      
      // Should not detect any strings since we're in an unclosed comment
      expect(ranges).toHaveLength(0)
    })

    it('should handle unclosed single-line comments at EOF', () => {
      const code = 'const x = "real"; // comment "fake"'
      const ranges = buildStringLiteralRanges(code)
      
      // Should only detect the real string before the comment
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 15 })
    })

    it('should handle strings before comments', () => {
      const code = 'const x = "before"; // comment'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 17 })
    })

    it('should handle alternating strings and comments', () => {
      const code = '"str1" // comment\n"str2" /* comment */ "str3"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(3)
      expect(ranges[0]).toEqual({ start: 0, end: 5 })
      expect(ranges[1]).toEqual({ start: 18, end: 23 })
      expect(ranges[2]).toEqual({ start: 39, end: 44 })
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty content', () => {
      const code = ''
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(0)
    })

    it('should handle content with no strings', () => {
      const code = 'const x = 42; const y = true;'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(0)
    })

    it('should handle unclosed strings', () => {
      const code = 'const x = "unclosed'
      const ranges = buildStringLiteralRanges(code)
      
      // Unclosed strings are not captured (no closing quote found)
      expect(ranges).toHaveLength(0)
    })

    it('should handle strings at the start of content', () => {
      const code = '"string" const x = 1;'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 0, end: 7 })
    })

    it('should handle strings at the end of content', () => {
      const code = 'const x = "string"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 17 })
    })

    it('should handle consecutive strings', () => {
      const code = '"first""second""third"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(3)
      expect(ranges[0]).toEqual({ start: 0, end: 6 })
      expect(ranges[1]).toEqual({ start: 7, end: 14 })
      expect(ranges[2]).toEqual({ start: 15, end: 21 })
    })

    it('should handle only comments', () => {
      const code = '// comment 1\n/* comment 2 */'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(0)
    })

    it('should handle whitespace-only content', () => {
      const code = '   \n\t\n   '
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(0)
    })
  })

  describe('Mixed Quote Types', () => {
    it('should handle different quote types in the same code', () => {
      const code = `const a = 'single'; const b = "double"; const c = \`backtick\`;`
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(3)
      expect(ranges[0]).toEqual({ start: 10, end: 17 })
      expect(ranges[1]).toEqual({ start: 30, end: 37 })
      expect(ranges[2]).toEqual({ start: 50, end: 59 })
    })

    it('should handle quotes inside different quote types', () => {
      const code = `const x = "He said 'hello'"; const y = 'She said "hi"';`
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(2)
      expect(ranges[0]).toEqual({ start: 10, end: 26 })
      expect(ranges[1]).toEqual({ start: 39, end: 53 })
    })

    it('should handle backticks with quotes inside', () => {
      const code = 'const x = `He said "hello" and \'hi\'`;'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 10, end: 35 })
    })
  })

  describe('Real-world Code Examples', () => {
    it('should handle typical JavaScript code', () => {
      const code = `
function greet(name) {
  // This is a comment with "fake string"
  const message = "Hello, " + name;
  return message;
}
`
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"Hello, "')
    })

    it('should handle TypeScript with comments and strings', () => {
      const code = `
// @status: todo
// @spec: "This is in a comment"
const API_URL = "https://api.example.com";
/* 
 * Multi-line comment with "fake string"
 */
const token = 'secret-token';
`
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(2)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"https://api.example.com"')
      expect(code.substring(ranges[1]!.start, ranges[1]!.end + 1)).toBe("'secret-token'")
    })

    it('should handle regex-like patterns in strings', () => {
      const code = 'const pattern = "/[a-z]+/g";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 16, end: 26 })
    })

    it('should handle JSON-like strings', () => {
      const code = 'const json = "{\\"key\\": \\"value\\"}";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]?.start).toBe(13)
    })

    it('should handle SQL queries in strings', () => {
      const code = 'const query = "SELECT * FROM users WHERE name = \'John\'";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 14, end: 54 })
    })

    it('should handle HTML in strings', () => {
      const code = 'const html = "<div class=\\"container\\">Content</div>";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(ranges[0]?.start).toBe(13)
    })
  })

  describe('Performance Characteristics', () => {
    it('should handle large content efficiently', () => {
      // Generate large code with many strings
      const lines = []
      for (let i = 0; i < 1000; i++) {
        lines.push(`const var${i} = "string${i}";`)
      }
      const code = lines.join('\n')
      
      const start = Date.now()
      const ranges = buildStringLiteralRanges(code)
      const duration = Date.now() - start
      
      expect(ranges).toHaveLength(1000)
      expect(duration).toBeLessThan(100) // Should be fast
    })

    it('should provide efficient range-based lookups', () => {
      const code = 'const x = "hello"; const y = "world";'
      const ranges = buildStringLiteralRanges(code)
      
      // Helper for range lookup
      const isInString = (pos: number): boolean => {
        return ranges.some(r => pos >= r.start && pos <= r.end)
      }
      
      expect(isInString(11)).toBe(true)  // inside "hello"
      expect(isInString(30)).toBe(true)  // inside "world"
      expect(isInString(5)).toBe(false)  // outside strings
    })

    it('should handle many comments efficiently', () => {
      const lines = []
      for (let i = 0; i < 500; i++) {
        lines.push(`// Comment ${i}`)
        lines.push(`const var${i} = "string${i}";`)
      }
      const code = lines.join('\n')
      
      const start = Date.now()
      const ranges = buildStringLiteralRanges(code)
      const duration = Date.now() - start
      
      expect(ranges).toHaveLength(500)
      expect(duration).toBeLessThan(100)
    })
  })

  describe('Use Cases', () => {
    it('should help identify if a comment tag is in a string', () => {
      const code = `
const fake = "// @status: fake";
// @status: real
`
      const ranges = buildStringLiteralRanges(code)
      
      const fakeTagPos = code.indexOf('// @status: fake')
      const realTagPos = code.indexOf('// @status: real')
      
      const isInString = (pos: number) => {
        return ranges.some(r => pos >= r.start && pos <= r.end)
      }
      
      expect(isInString(fakeTagPos)).toBe(true)  // Should be in string
      expect(isInString(realTagPos)).toBe(false) // Should not be in string
    })

    it('should help extract string boundaries for syntax highlighting', () => {
      const code = 'const msg = "Hello, world!";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      const stringContent = code.substring(ranges[0]!.start, ranges[0]!.end + 1)
      expect(stringContent).toBe('"Hello, world!"')
    })

    it('should help validate string literal positions', () => {
      const code = `
const config = {
  url: "https://api.example.com",
  key: 'secret-key',
  timeout: 5000
};
`
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(2)
      
      // Extract all string values
      const strings = ranges.map(r => code.substring(r.start, r.end + 1))
      expect(strings).toContain('"https://api.example.com"')
      expect(strings).toContain("'secret-key'")
    })

    it('should help filter out false positive metadata tags in strings', () => {
      const code = `
// @status: real-todo
const example = "// @status: fake-todo";
// @deps: ["real-dep"]
const fake = '// @deps: ["fake-dep"]';
`
      const ranges = buildStringLiteralRanges(code)
      
      const isInString = (pos: number) => {
        return ranges.some(r => pos >= r.start && pos <= r.end)
      }
      
      const realTodoPos = code.indexOf('// @status: real-todo')
      const fakeTodoPos = code.indexOf('// @status: fake-todo')
      const realDepPos = code.indexOf('// @deps: ["real-dep"]')
      const fakeDepPos = code.indexOf('// @deps: ["fake-dep"]')
      
      expect(isInString(realTodoPos)).toBe(false)
      expect(isInString(fakeTodoPos)).toBe(true)
      expect(isInString(realDepPos)).toBe(false)
      expect(isInString(fakeDepPos)).toBe(true)
    })
  })

  describe('Range Properties', () => {
    it('should return ranges with inclusive start and end positions', () => {
      const code = 'const x = "abc";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      const range = ranges[0]!
      
      // Verify the range includes the quotes
      expect(code[range.start]).toBe('"')
      expect(code[range.end]).toBe('"')
      expect(code.substring(range.start, range.end + 1)).toBe('"abc"')
    })

    it('should return ranges in order of appearance', () => {
      const code = '"third" "first" "second"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(3)
      expect(ranges[0]!.start).toBeLessThan(ranges[1]!.start)
      expect(ranges[1]!.start).toBeLessThan(ranges[2]!.start)
    })

    it('should not have overlapping ranges', () => {
      const code = '"str1" "str2" "str3"'
      const ranges = buildStringLiteralRanges(code)
      
      for (let i = 0; i < ranges.length - 1; i++) {
        const current = ranges[i]!
        const next = ranges[i + 1]!
        expect(current.end).toBeLessThan(next.start)
      }
    })
  })
})
