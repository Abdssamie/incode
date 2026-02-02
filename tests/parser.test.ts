import { describe, it, expect } from 'vitest'
import { parseCommentBlock, extractMetadata, grepCodebase, type MetadataBlock, type GrepResult } from '../src/parser'
import { join } from 'path'

describe('Comment Block Parser - TDD', () => {
  describe('parseCommentBlock', () => {
    it('should parse inline comment tags (@key: value format)', () => {
      const input = `
/**
 * @status: in-progress
 * @deps: ["auth-provider", "db-client"]
 * @spec: This module handles user session validation.
 * @skills: ["typescript", "security"]
 */
`
      const result = parseCommentBlock(input)
      
      expect(result).toEqual({
        status: 'in-progress',
        deps: ['auth-provider', 'db-client'],
        spec: 'This module handles user session validation.',
        skills: ['typescript', 'security']
      })
    })

    it('should parse single-line comments with tags', () => {
      const input = `// @status: done\n// @spec: check if token length is > 0`
      
      const result = parseCommentBlock(input)
      
      expect(result).toEqual({
        status: 'done',
        spec: 'check if token length is > 0'
      })
    })

    it('should parse Python-style comments', () => {
      const input = `# @id: 45ho\n# @status: todo\n# @deps: ["pandas", "numpy"]\n# @skills: ["data-science", "python"]`
      
      const result = parseCommentBlock(input)
      
      expect(result).toEqual({
        id: '45ho',
        status: 'todo',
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
 * @status: in-progress
 * @spec: This is a long specification
 *        that spans multiple lines
 *        and should be concatenated
 */
`
      const result = parseCommentBlock(input)
      
      expect(result?.spec).toContain('long specification')
      expect(result?.spec).toContain('multiple lines')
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

    it('should be case-sensitive and ignore @Status vs @status', () => {
      const input = `// @Status: done`
      const result = parseCommentBlock(input)
      expect(result?.status).toBeUndefined()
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
  })

  describe('extractMetadata', () => {
    it('should extract metadata from a file with multiple comment blocks', () => {
      const fileContent = `
/**
 * @status: in-progress
 * @deps: ["auth-provider", "db-client"]
 * @spec: This module handles user session validation.
 * @skills: ["typescript", "security"]
 */
function validateSession(token: string): boolean {
  // @status: done
  // @spec: check if token length is > 0
  return token.length > 0;
}
`
      const results = extractMetadata(fileContent)
      
      expect(results).toHaveLength(2)
      expect(results[0]!.metadata.status).toBe('in-progress')
      expect(results[1]!.metadata.status).toBe('done')
    })

    it('should include line numbers for each metadata block', () => {
      const fileContent = `
/**
 * @status: in-progress
 * @spec: First block
 */
function foo() {}

// @status: done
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
const comment = "// @status: fake"
`
      const results = extractMetadata(fileContent)
      
      expect(results).toHaveLength(0)
    })

    it('should handle C# XML documentation comments', () => {
      const fileContent = `
/// <summary>
/// @status: done
/// @deps: ["System.Text.Json"]
/// @skills: ["csharp", "dotnet"]
/// </summary>
public class Parser {}
`
      const results = extractMetadata(fileContent)
      
      expect(results).toHaveLength(1)
      expect(results[0]!.metadata.status).toBe('done')
      expect(results[0]!.metadata.deps).toContain('System.Text.Json')
    })

    it('should handle C-style block comments', () => {
      const fileContent = `
/* @spec: Multiline block comment test 
   @status: in-progress
*/
public void Parse() {}
`
      const results = extractMetadata(fileContent)
      
      expect(results).toHaveLength(1)
      expect(results[0]!.metadata.status).toBe('in-progress')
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
const str = "This has a \\"quote\\" and // @status: todo inside";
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

    it('should filter by status if provided', async () => {
      const testDir = join(__dirname, 'code-examples')
      
      const results = await grepCodebase(testDir, { status: 'in-progress' })
      
      results.forEach((result: GrepResult) => {
        expect(result.metadata.status).toBe('in-progress')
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
        status: r.metadata.status,
        spec: r.metadata.spec,
        line: r.lineNumber
      }))
      
      expect(tasks.length).toBeGreaterThan(0)
      tasks.forEach((task: any) => {
        expect(['todo', 'in-progress', 'done']).toContain(task.status)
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
