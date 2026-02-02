import { describe, it, expect } from 'vitest'
import { parseCommentBlock, extractMetadata, grepCodebase } from '../src/parser'
import { type MetadataBlock, type GrepResult } from "../src/interfaces"
import { join } from 'path'

describe('Comment Block Parser - TDD', () => {
  describe('parseCommentBlock', () => {
    it('should parse inline comment tags (@key: value format)', () => {
      const input = `
/**
 * @priority: high
 * @progress: 75
 * @deps: ["auth-provider", "db-client"]
 * @tests: ["auth.test.ts"]
 * @spec: This module handles user session validation.
 * @skills: ["typescript", "security"]
 */
`
      const result = parseCommentBlock(input)
      
      expect(result).toEqual({
        priority: 'high',
        progress: 75,
        deps: ['auth-provider', 'db-client'],
        tests: ['auth.test.ts'],
        spec: 'This module handles user session validation.',
        skills: ['typescript', 'security']
      })
    })

    it('should parse single-line comments with tags', () => {
      const input = `// @priority: medium\n// @progress: 50\n// @spec: check if token length is > 0`
      
      const result = parseCommentBlock(input)
      
      expect(result).toEqual({
        priority: 'medium',
        progress: 50,
        spec: 'check if token length is > 0'
      })
    })

    it('should parse Python-style comments', () => {
      const input = `# @id: 45ho\n# @priority: low\n# @progress: 100\n# @deps: ["pandas", "numpy"]\n# @skills: ["data-science", "python"]`
      
      const result = parseCommentBlock(input)
      
      expect(result).toEqual({
        id: '45ho',
        priority: 'low',
        progress: 100,
        deps: ['pandas', 'numpy'],
        skills: ['data-science', 'python']
      })
    })

    it('should return null for comments without metadata tags', () => {
      const input = `// This is just a regular comment`
      
      const result = parseCommentBlock(input)
      
      expect(result).toBeNull()
    })

    it('should parse arrays in tag format correctly', () => {
      const input = `// @deps: ["auth-provider", "db-client"]`
      
      const result = parseCommentBlock(input)
      
      expect(result?.deps).toEqual(['auth-provider', 'db-client'])
      expect(Array.isArray(result?.deps)).toBe(true)
    })

    it('should handle multiline spec values', () => {
      const input = `
/**
 * @priority: high
 * @progress: 80
 * @spec: This is a long specification
 *        that spans multiple lines
 *        and should be concatenated
 */
`
      const result = parseCommentBlock(input)
      
      expect(result?.spec).toContain('long specification')
      expect(result?.spec).toContain('multiple lines')
      expect(result?.priority).toBe('high')
      expect(result?.progress).toBe(80)
    })

    it('should handle empty arrays', () => {
      const input = `// @deps: []`
      
      const result = parseCommentBlock(input)
      
      expect(result?.deps).toEqual([])
    })

    it('should handle comments with special characters in values', () => {
      const input = `// @spec: Handle special chars: @#$%^&*()`
      
      const result = parseCommentBlock(input)
      
      expect(result?.spec).toContain('special chars')
    })

    it('should ignore tags without the @ prefix', () => {
      const input = `// status: in-progress\n// @deps: ["test"]`
      
      const result = parseCommentBlock(input)
      
      expect(result?.status).toBeUndefined()
      expect(result?.deps).toEqual(['test'])
    })

    it('should be case-sensitive and ignore @Priority vs @priority', () => {
      const input = `// @Priority: high`
      const result = parseCommentBlock(input)
      expect(result?.priority).toBeUndefined()
    })

    it('should handle mixed quotes in array tags', () => {
      const input = `// @deps: ['auth', "db"]`
      const result = parseCommentBlock(input)
      expect(result?.deps).toEqual(['auth', 'db'])
    })

    it('should handle trailing commas in array tags', () => {
      const input = `// @skills: ["react", "vue",]`
      const result = parseCommentBlock(input)
      expect(result?.skills).toEqual(['react', 'vue'])
    })

    it('should parse spec containing email addresses or other @ symbols', () => {
      const input = `// @spec: Contact support@example.com for help`
      const result = parseCommentBlock(input)
      expect(result?.spec).toBe('Contact support@example.com for help')
    })

    it('should handle messy whitespace in array tags', () => {
      const input = `// @deps: [  "a"  ,   "b"   ]`
      const result = parseCommentBlock(input)
      expect(result?.deps).toEqual(['a', 'b'])
    })

    it('should parse progress as integer', () => {
      const input = `// @progress: 85`
      const result = parseCommentBlock(input)
      expect(result?.progress).toBe(85)
      expect(typeof result?.progress).toBe('number')
    })

    it('should parse tests array correctly', () => {
      const input = `// @tests: ["test1.ts", "test2.spec.ts", "integration/test3.ts"]`
      const result = parseCommentBlock(input)
      expect(result?.tests).toEqual(['test1.ts', 'test2.spec.ts', 'integration/test3.ts'])
    })

    it('should handle all priority levels', () => {
      const highInput = `// @priority: high`
      const mediumInput = `// @priority: medium`
      const lowInput = `// @priority: low`
      
      expect(parseCommentBlock(highInput)?.priority).toBe('high')
      expect(parseCommentBlock(mediumInput)?.priority).toBe('medium')
      expect(parseCommentBlock(lowInput)?.priority).toBe('low')
    })
  })

  describe('extractMetadata', () => {
    it('should extract metadata from a file with multiple comment blocks', () => {
      const fileContent = `
/**
 * @priority: high
 * @progress: 75
 * @deps: ["auth-provider", "db-client"]
 * @spec: This module handles user session validation.
 * @skills: ["typescript", "security"]
 */
function validateSession(token: string): boolean {
  // @priority: low
  // @progress: 100
  // @spec: check if token length is > 0
  return token.length > 0;
}
`
      const results = extractMetadata(fileContent)
      
      expect(results).toHaveLength(2)
      expect(results[0]!.metadata.priority).toBe('high')
      expect(results[0]!.metadata.progress).toBe(75)
      expect(results[1]!.metadata.priority).toBe('low')
      expect(results[1]!.metadata.progress).toBe(100)
    })

    it('should include line numbers for each metadata block', () => {
      const fileContent = `
/**
 * @priority: high
 * @progress: 50
 * @spec: First block
 */
function foo() {}

// @priority: medium
// @progress: 80
// @spec: Second block
function bar() {}
`
      const results = extractMetadata(fileContent)
      
      expect(results).toHaveLength(2) 
      expect(results[0]!.lineNumber).toBeDefined()
      expect(results[1]!.lineNumber).toBeDefined()
      expect(results[1]!.lineNumber).toBeGreaterThan(results[0]!.lineNumber!)
    })

    it('should not extract tags from string literals', () => {
      const fileContent = `
const path = "C:/users/tags/#not-a-comment"
const comment = "// @priority: fake"
`
      const results = extractMetadata(fileContent)
      
      expect(results).toHaveLength(0)
    })

    it('should handle C# XML documentation comments', () => {
      const fileContent = `
/// <summary>
/// @priority: high
/// @progress: 90
/// @deps: ["System.Text.Json"]
/// @skills: ["csharp", "dotnet"]
/// </summary>
public class Parser {}
`
      const results = extractMetadata(fileContent)
      
      expect(results).toHaveLength(1)
      expect(results[0]!.metadata.priority).toBe('high')
      expect(results[0]!.metadata.progress).toBe(90)
      expect(results[0]!.metadata.deps).toContain('System.Text.Json')
    })

    it('should handle C-style block comments', () => {
      const fileContent = `
/* @spec: Multiline block comment test 
   @priority: medium
   @progress: 60
*/
public void Parse() {}
`
      const results = extractMetadata(fileContent)
      
      expect(results).toHaveLength(1)
      expect(results[0]!.metadata.priority).toBe('medium')
      expect(results[0]!.metadata.progress).toBe(60)
    })

    it('should return empty array for files with no metadata', () => {
      const fileContent = `
// Regular comment
function foo() {
  return 42;
}
`
      const results = extractMetadata(fileContent)
      
      expect(results).toEqual([])
    })

    it('should ignore comments inside strings containing escaped quotes', () => {
      const fileContent = `
const str = "This has a \\"quote\\" and // @priority: todo inside";
`
      const results = extractMetadata(fileContent)
      expect(results).toHaveLength(0)
    })
  })

  describe('grepCodebase', () => {
    it('should find all files with metadata in a directory', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir)
      
      expect(results.length).toBeGreaterThan(0)
      expect(results.some((r: GrepResult) => r.filePath.endsWith('.ts'))).toBe(true)
      expect(results.some((r: GrepResult) => r.filePath.endsWith('.py'))).toBe(true)
      expect(results.some((r: GrepResult) => r.filePath.endsWith('.cs'))).toBe(true)
    })

    it('should return metadata with file paths', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir)
      
      results.forEach((result: GrepResult) => {
        expect(result.filePath).toBeDefined()
        expect(result.metadata).toBeDefined()
        expect(typeof result.filePath).toBe('string')
      })
    })

    it('should filter by priority if provided', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir, { priority: 'high' })
      
      results.forEach((result: GrepResult) => {
        expect(result.metadata.priority).toBe('high')
      })
    })

    it('should filter by skills if provided', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir, { skills: ['typescript'] })
      
      results.forEach((result: GrepResult) => {
        expect(result.metadata.skills).toContain('typescript')
      })
    })

    it('should support glob patterns for file filtering', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir, { pattern: '**/*.ts' })
      
      results.forEach((result: GrepResult) => {
        expect(result.filePath.endsWith('.ts')).toBe(true)
      })
    })

    it('should filter by file extensions when provided', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      // Only search TypeScript files
      const tsResults = await grepCodebase(testDir, { extensions: ['ts'] })
      
      tsResults.forEach((result: GrepResult) => {
        expect(result.filePath.endsWith('.ts')).toBe(true)
      })
      
      // Only search Python files
      const pyResults = await grepCodebase(testDir, { extensions: ['.py'] })
      
      pyResults.forEach((result: GrepResult) => {
        expect(result.filePath.endsWith('.py')).toBe(true)
      })
      
      // Search multiple extensions
      const multiResults = await grepCodebase(testDir, { extensions: ['ts', 'py'] })
      
      multiResults.forEach((result: GrepResult) => {
        const isValidExt = result.filePath.endsWith('.ts') || result.filePath.endsWith('.py')
        expect(isValidExt).toBe(true)
      })
    })

    it('should filter by progress range', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir, { minProgress: 50, maxProgress: 100 })
      
      results.forEach((result: GrepResult) => {
        if (result.metadata.progress !== undefined) {
          expect(result.metadata.progress).toBeGreaterThanOrEqual(50)
          expect(result.metadata.progress).toBeLessThanOrEqual(100)
        }
      })
    })

    it('should filter by hasTests flag', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const resultsWithTests = await grepCodebase(testDir, { hasTests: true })
      
      resultsWithTests.forEach((result: GrepResult) => {
        expect(result.metadata.tests).toBeDefined()
        expect(result.metadata.tests!.length).toBeGreaterThan(0)
      })
    })

    it('should handle empty directories gracefully', async () => {
      const emptyDir = join(__dirname, 'empty-test-dir')
      
      const results = await grepCodebase(emptyDir)
      
      expect(results).toEqual([])
    })

    it('should aggregate metadata by dependency', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir)
      const allDeps = results.flatMap((r: GrepResult) => r.metadata.deps || [])
      
      expect(allDeps.length).toBeGreaterThan(0)
    })
  })

  describe('Real-world Use Cases', () => {
    it('should extract task tracking metadata', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir)
      const tasks = results.map((r: GrepResult) => ({
        file: r.filePath,
        priority: r.metadata.priority,
        progress: r.metadata.progress,
        spec: r.metadata.spec,
        line: r.lineNumber
      }))
      
      expect(tasks.length).toBeGreaterThan(0)
      tasks.forEach((task: any) => {
        if (task.priority) {
          expect(['high', 'medium', 'low']).toContain(task.priority)
        }
      })
    })

    it('should generate dependency graph data', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir)
      const depGraph = results.reduce((acc: Record<string, string[]>, r: GrepResult) => {
        if (r.metadata.deps) {
          acc[r.filePath] = r.metadata.deps
        }
        return acc
      }, {} as Record<string, string[]>)
      
      expect(Object.keys(depGraph).length).toBeGreaterThan(0)
    })

    it('should find all modules requiring specific skills', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir)
      const securityModules = results.filter((r: GrepResult) => 
        r.metadata.skills?.includes('security')
      )
      
      expect(Array.isArray(securityModules)).toBe(true)
    })
  })
})
