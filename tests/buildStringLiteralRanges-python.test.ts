import { describe, it, expect } from 'vitest'
import { buildStringLiteralRanges } from '../src/helpers/buildStringLiteralRanges'

describe('buildStringLiteralRanges - Python/Shell Comments', () => {
  describe('Python-style # comments', () => {
    it('should skip Python single-line comments before processing strings', () => {
      const code = '# comment with "fake string"\nname = "real string"'
      const ranges = buildStringLiteralRanges(code)
      
      // Should only detect the real string, not the one in the comment
      expect(ranges).toHaveLength(1)
      expect(ranges[0]).toEqual({ start: 36, end: 48 })
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real string"')
    })

    it('should handle multiple Python comments and strings', () => {
      const code = '# "fake1"\nvar1 = "real1"\n# "fake2"\nvar2 = "real2"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(2)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real1"')
      expect(code.substring(ranges[1]!.start, ranges[1]!.end + 1)).toBe('"real2"')
    })

    it('should handle Python comments with single quotes', () => {
      const code = "# comment with 'fake'\nname = 'real'"
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe("'real'")
    })

    it('should handle Python docstrings after comments', () => {
      const code = '# This is a comment\ndef func():\n    """docstring"""'
      const ranges = buildStringLiteralRanges(code)
      
      // Triple quotes are detected as 3 separate quote characters
      expect(ranges).toHaveLength(3)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('""')
    })

    it('should handle mixed JavaScript and Python style comments', () => {
      const code = '// JS comment "fake1"\n# Python comment "fake2"\nconst x = "real";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real"')
    })

    it('should handle Python comment at end of file', () => {
      const code = 'name = "real"\n# comment "fake"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real"')
    })

    it('should handle Python inline comments after code', () => {
      const code = 'name = "real"  # comment with "fake"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real"')
    })

    it('should handle empty Python comments', () => {
      const code = '#\nname = "string"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"string"')
    })

    it('should handle consecutive Python comments', () => {
      const code = '# comment 1 "fake1"\n# comment 2 "fake2"\n# comment 3 "fake3"\nvar = "real"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real"')
    })

    it('should handle Python shebang line', () => {
      const code = '#!/usr/bin/env python3\n# "fake"\nname = "real"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real"')
    })

    it('should NOT treat # inside strings as comments', () => {
      const code = 'const hashtag = "#notacomment"; const real = "value";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(2)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"#notacomment"')
      expect(code.substring(ranges[1]!.start, ranges[1]!.end + 1)).toBe('"value"')
    })

    it('should handle Python triple-quoted strings', () => {
      const code = '# comment\ntext = """multi\nline\nstring"""'
      const ranges = buildStringLiteralRanges(code)
      
      // Will detect three separate strings (each quote)
      expect(ranges.length).toBeGreaterThan(0)
    })

    it('should handle Python f-strings', () => {
      const code = '# comment "fake"\nname = f"Hello {user}"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"Hello {user}"')
    })

    it('should handle shell script with # comments', () => {
      const code = '#!/bin/bash\n# This is a comment "fake"\nECHO="real string"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real string"')
    })

    it('should handle Ruby-style comments', () => {
      const code = '# Ruby comment "fake"\nname = "real"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real"')
    })

    it('should handle YAML-style comments', () => {
      const code = 'key: "value1"  # comment "fake"\nkey2: "value2"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(2)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"value1"')
      expect(code.substring(ranges[1]!.start, ranges[1]!.end + 1)).toBe('"value2"')
    })

    it('should handle real-world Python code', () => {
      const code = `
# @status: todo
# @deps: ["pandas", "numpy"]
def process_data(filename):
    # Load the file "data.csv"
    data = pd.read_csv(filename)
    return data
`
      const ranges = buildStringLiteralRanges(code)
      
      // Should only detect the actual string in the code, not in comments
      // Note: 'filename' is a parameter name, not a string literal
      // There are no actual string literals in this code (all strings are in comments)
      expect(ranges).toHaveLength(0)
    })

    it('should handle edge case: # at start of file', () => {
      const code = '# comment\nvar = "string"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"string"')
    })

    it('should handle edge case: only # comment', () => {
      const code = '# just a comment "with string"'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(0)
    })

    it('should handle alternating comment styles', () => {
      const code = '// JS "fake1"\n# Python "fake2"\n/* C "fake3" */\nvar = "real";'
      const ranges = buildStringLiteralRanges(code)
      
      expect(ranges).toHaveLength(1)
      expect(code.substring(ranges[0]!.start, ranges[0]!.end + 1)).toBe('"real"')
    })
  })
})
