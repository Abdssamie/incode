# Implementation Guide - Step by Step

This guide will help you implement the parser using TDD principles.

## Phase 1: parseCommentBlock() - 11 tests

### Step 1.1: Basic Tag Parsing
Start with the simplest test - parse a single tag:

```typescript
// Test: should parse single-line comments with tags
// Input: "// @status: done"
// Expected: { status: 'done' }

export function parseCommentBlock(commentBlock: string): MetadataBlock | null {
  const metadata: MetadataBlock = {}
  
  // Regex to find @tag: value patterns
  const tagPattern = /@(\w+):\s*(.+)/g
  let match
  let foundAny = false
  
  while ((match = tagPattern.exec(commentBlock)) !== null) {
    const [, key, value] = match
    metadata[key] = parseValue(value.trim())
    foundAny = true
  }
  
  return foundAny ? metadata : null
}
```

### Step 1.2: Implement parseValue()
Handle different value types:

```typescript
function parseValue(value: string): any {
  const trimmed = value.trim()
  
  // Try to parse as JSON first (handles arrays, booleans, numbers)
  try {
    return JSON.parse(trimmed)
  } catch {
    // If not valid JSON, return as string
    return trimmed
  }
}
```

**Run tests**: 3-4 tests should pass now!

### Step 1.3: Handle Multiline Values
Some specs span multiple lines:

```typescript
export function parseCommentBlock(commentBlock: string): MetadataBlock | null {
  // Strip comment markers first
  const cleaned = commentBlock
    .split('\n')
    .map(line => line.replace(/^\s*(\/\/\/|\/\/|#|\*|\/\*|\*\/)\s?/, ''))
    .join('\n')
  
  const metadata: MetadataBlock = {}
  const tagPattern = /@(\w+):\s*(.+?)(?=\n\s*@|\n*$)/gs
  
  let match
  let foundAny = false
  
  while ((match agPattern.exec(cleaned)) !== null) {
    const [, key, value] = match
    // Concatenate multiline values
    const cleanValue = value.replace(/\s+/g, ' ').trim()
    metadata[key] = parseValue(cleanValue)
    foundAny = true
  }
  
  return foundAny ? metadata : null
}
```

**Run tests**: 8-9 tests should pass now!

### Step 1.4: Edge Cases
Handle the remaining edge cases (empty arrays, special chars, etc.)

**Run tests**: All 11 parseCommentBlock tests should pass! ✅

---

## Phase 2: extractMetadata() - 6 tests

### Step 2.1: Find Comment Blocks
Extract all comment blocks from file content:

```typescript
function extractCommentBlocks(content: string): Array<{ block: string; lineNumber: number }> {
  const blocks: Array<{ block: string; lineNumber: number }> = []
  const lines = content.split('\n')
  
  // Find JSDoc blocks /** ... */
  const jsdocPattern = /\/\*\*[\s\S]*?\*\//g
  let match
  while ((match = jsdocPattern.exec(content)) !== null) {
    const lineNumber = content.substring(0, match.index).split('\n').length
    blocks.push({ block: match[0], lineNumber })
  }
  
  // Find C-style blocks /* ... */
  const cstylePattern = /\/\*[\s\S]*?\*\//g
  while ((match = cstylePattern.exec(content)) !== null) {
    const lineNumber = content.substring(0, match.index).split('\n').length
    blocks.push({ block: match[0], lineNumber })
  }
  
  // Find consecutive single-line comments (// or # or ///)
  let currentBlock: string[] = []
  let blockStartLine = -1
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const singleLineMatch = line.match(/^\s*(\/\/\/|\/\/|#)\s*(.*)/)
    
    if (singleLineMatch) {
      if (currentBlock.length === 0) {
        blockStartLine = i + 1
      }
      currentBlock.push(line)
    } else if (currentBlock.length > 0) {
      blocks.push({ 
        block: currentBlock.join('\n'), 
        lineNumber: blockStartLine 
      })
      currentBlock = []
    }
  }
  
  // Don't forget the last block
  if (currentBlock.length > 0) {
    blocks.push({ 
      block: currentBlock.join('\n'), 
      lineNumber: blockStartLine 
    })
  }
  
  return blocks
}
```

### Step 2.2: Implement extractMetadata()
```typescript
export function extractMetadata(fileContent: string): MetadataWithLocation[] {
  const results: MetadataWithLocation[] = []
  const blocks = extractCommentBlocks(fileContent)
  
   block, lineNumber } of blocks) {
    // Skip if block is inside a string literal
    const blockIndex = fileContent.indexOf(block)
    if (isInStringLiteral(fileContent, blockIndex)) {
      continue
    }
    
    const metadata = parseCommentBlock(block)
    if (metadata) {
      results.push({
        metadata,
        lineNumber,
        rawComment: block
      })
    }
  }
  
  return results
}
```

### Step 2.3: Implement isInStringLiteral()
```typescript
function isInStringLiteral(content: string, position: number): boolean {
  const beforePosition = content.substring(0, position)
  
  // Count unescaped quotes before position
  let inSingleQuote = false
  let inDoubleQuote = false
  let escaped = false
  
  for (let i = 0; i < beforePosition.length; i++) {
    const char = beforePosition[i]
    
    if (escaped) {
      escaped = false
      continue
    }
    
    if (char === '\\') {
      escaped = true
      continue
    }
    
    if (char === '"' && !inSingleQuote) {
      inDoubleQuote = !inDoubleQuote
    } else if (char === "'" && !inDoubleQuote) {
      inSingleQuote = !inSingleQuote
    }
  }
  
  return inSingleQuote || inDoubleQuote
}
```

**Run tests**: All 6 extractMetadata tests should pass! ✅

---

## Phase 3: grepCodebase() - 7 tests

### Step 3.1: Basic Directory Traversal
```typescript
export async function grepCodebase(
  directory: string,
  options?: GrepOptions
): Promise<GrepResult[]> {
  const results: GrepResult[] = []
  
  // Check if directory exists
  try {
    const stat = statSync(directory)
    ifrectory()) {
      return []
    }
  } catch {
    return [] // Directory doesn't exist
  }
  
  const files = getAllFiles(directory, options?.pattern)
  
  for (const filePath of files) {
    try {
      const content = readFileSync(filePath, 'utf-8')
      const metadata = extractMetadata(content)
      
      for (const item of metadata) {
        // Apply filters
        if (options?.status && item.metadata.status !== options.status) {
          continue
        }
        
        if (options?.skills) {
          const hasSkill = options.skills.some(skill => 
            item.metadata.skills?.includes(ski
          )
          if (!hasSkill) continue
        }
        
        results.push({
          filePath,
          metadata: item.metadata,
          lineNumber: item.lineNumber,
          rawComment: item.rawComment
        })
      }
    } catch (err) {
      // Skip files that can't be read
      continue
    }
  }
  
  return results
}
```

### Step 3.2: Implement getAllFiles()
```typescript
function getAllFiles(dir: string, pattern?: string): string[] {
  const files: string[] = []
  
  function traverse(currentPath: string) {
    try {
      const entries = readdirrentPath)
      
      for (const entry of entries) {
        // Skip node_modules, .git, etc.
        if (entry === 'node_modules' || entry === '.git' || entry.startsWith('.')) {
          continue
        }
        
        const fullPath = join(currentPath, entry)
        const stat = statSync(fullPath)
        
        if (stat.isDirectory()) {
          traverse(fullPath)
        } else if (stat.isFile()) {
          // Check if file matches pattern
          if (pattern) {
            // Simple glob matching (you can use a library like minimatch for better support)
            const regex = new RegExp(pattern.replace(/\*/g, '.*').replace(/\?/g, '.'))
            if (regex.test(fullPath)) {
              files.push(fullPath)
            }
          } else {
            // Only include text files
            const ext = extname(fullPath)
            if (['.ts', '.js', '.py', '.cs', '.java', '.cpp', '.c', '.h', '.tsx', '.jsx'].includes(ext)) {
              files.push(fullPath)
            }
          }
        }
      } catch {
        // Skip files/dirs we can't access
      }
    }
  }
  
  traverse(dir)
  return files
}
```

**Run tests**: All 7 grepCodebase tests should pass! ✅

---

## Phase 4: Verify Real-world Use Cases - 3 tests

These tests should automatically pass once the core functions work correctly.

**Run tests**: All 27 tests should pass! 🎉

---

## Tips

1. **Run tests frequently**: After each small change, run `npm test`
2. **One test at a time**: Focus on making one test pass before moving to the next
3. **Read error messages**: They tell you exactly what's expected vs what you got
4. **Use console.log**: Debug by logging intermediate values
5. **Refactor after green**: Once tests pass, improve code quality

## Common Issues

### Issue: Tests timeout
**Solution**: Make sure async functions return promises properly

### Issue: Line numbers are off
**Solution**: Remember that line numbers are 1-indexed, not 0-indexed

### Issue: String literal detection fails
**Solution**: Handle template literals (backticks) in addition to single/double quotes

### Issue: Glob pattern not working
**Solution**: Consider using the `minimatch` library for robust glob support

## Next Steps After All Tests Pass

1. Add more edge case tests
2. Optimize performance for large codebases
3. Add CLI interface
4. Add configuration file support (.incoderc)
5. Add output formatters (JSON, CSV, Markdown)
6. Add watch mode for continuous monitoringd luck! 🚀
