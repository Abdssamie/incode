# Comment Block Grepper & Parser - TDD Project

A Test-Driven Development (TDD) project for extracting and parsing structured metadata from code comments using `@tag: value` format across multiple programming languages.

## Overview

This tool allows you to embed structured metadata in your code comments and then grep/extract that data for various use cases like:

- Task tracking and status management
- Dependency mapping
- Skill/technology tagging
- Specification documentation
- Project analytics

## Supported Comment Format

### @tag: value Format (Single Format - Easy to Maintain!)

```typescript
/**
 * @status: in-progress
 * @deps: ["auth-provider", "db-client"]
 * @spec: This module handles user session validation.
 * @skills: ["typescript", "security"]
 */
```

### Works with All Comment Styles

**JavaScript/TypeScript:**
```typescript
// @status: done
// @spec: check if token length is > 0
```

**Python:**
```python
# @status: todo
# @deps: ["pandas", "numpy"]
# @skills: ["data-science", "python"]
```

**C# XML Documentation:**
```csharp
/// <summary>
/// @status: done
/// @deps: ["System.Text.Json"]
/// @skills: ["csharp", "dotnet"]
/// </summary>
```

**C-style blocks:**
```c
/* @spec: Multiline block comment test 
   @status: in-progress
*/
```

## TDD Approach

This project follows Test-Driven Development principles:

1. **Tests First**: All tests are written before implementation ✅
2. **Red-Green-Refactor**: 
   - ❌ Red: Tests fail (current state)
   - ✅ Green: Implement code to make tests pass
   - 🔄 Refactor: Improve code while keeping tests green

## Project Structure

```
.
├── src/
│   └── parser.ts          # Implementation (TODO)
├── tests/
│   ├── parser.test.ts     # Comprehensive test suite (27 tests)
│   └── code-examples/     # Sample files for testing
│       ├── typescript.ts
│       ├── python.py
│       └── csharp.cs
├── package.json
├── vitest.config.ts
└── TDD_README.md          # This file
```

## Running Tests

```bash
# Run tests in watch mode (recommended for TDD)
npm test

# Run tests once
npm run test -- --run

# Run with coverage
npm run coverage
```

## Current Status

🔴 **All tests are currently failing** (as expected in TDD Red phase)

```
27 tests | 27 failed
```

## Test Coverage

### Core Functionality (11 tests)
- ✍️ Parse @key: value tag format
- ✍️ Handle single-line comments
- ✍️ Handle Python-style comments
- ✍️ Return null for non-metadata comments
- ✍️ Parse arrays correctly
- ✍️ Handle multiline spec values
- ✍️ Handle empty arrays
- ✍️ Handle boolean values
- ✍️ Handle numeric values
- ✍️ Handle special characters in values
- ✍️ Ignore tags wefix

### File Extraction (6 tests)
- ✍️ Extract multiple metadata blocks from a file
- ✍️ Include line numbers for each block
- ✍️ Ignore tags in string literals
- ✍️ Handle C# XML documentation
- ✍️ Handle C-style block comments
- ✍️ Return empty array for files with no metadata

### Codebase Grepping (7 tests)
- ✍️ Find all files with metadata in a directory
- ✍️ Return metadata with file paths
- ✍️ Filter by status
- ✍️ Filter by skills
- ✍️ Support glob patterns for file filtering
- ✍️ Handle empty directories gracefully
- ✍️ Aggregate metadata by dependency

### Real-world Use Cases (3 tests)
- ✍️ Extract task tracking metadata
- ✍️ Generate dependency graph data
- ✍️ Find modules by required skills

## API Design

### `parseCommentBlock(commentBlock: string): MetadataBlock | null`
Parses a single comment block and extracts metadata using @tag: value format.

**Returns:** Metadata object or null if no metadata found

**Example:**
```typescript
const input = `
/**
 * @status: in-progress
 * @deps: ["auth", "db"]
 */
`
const result = parseCommentBlock(input)
// { status: 'in-progress', deps: ['auth', 'db'] }
```

### `extractMetadata(fileContent: string): MetadataWithLocation[]`
Extracts all metadata blocks from file content.

**Returns:** Array of metadata blocks with line numbers

**Example:**
```typescript
const content = readFileSync('app.ts', 'utf-8')
const results = extractMetadata(content)
// [{ metadata: {...}, lineNumber: 5, rawComment: '...' }, ...]
```

### `grepCodebase(directory: string, options?: GrepOptions): Promise<GrepResult[]>`
Recursively searches a directory for metadata blocks.

**Options:**
- `status?: string` - Filter by status
- `skills?: string[]` - Filter by required skills
- `pattern?: stringattern for file filtering

**Returns:** Array of results with file paths and metadata

**Example:**
```typescript
const results = await grepCodebase('./src', { status: 'todo' })
// [{ filePath: 'src/app.ts', metadata: {...}, lineNumber: 10, ... }]
```

## Implementation Tasks

To make all tests pass, implement these functions in order:

### 1. `parseCommentBlock()` (11 tests)
   - Strip comment syntax (/* */, //, #, ///)
   - Find all @tag: value patterns using regex
   - Parse values:
     - Arrays: `["item1", "item2"]` → `['item1', 'item2']`
     - Booleans: `true`/`faue`/`false`
     - Numb `4.56` → `123`, `4.56`
     - Strings: everything else
   - Handle multiline values (concatenate continuation lines)
   - Return null if no @tags found

### 2. `extractMetadata()` (6 tests)
   - Find all comment blocks using regex:
     - `/** ... */` (JSDoc)
     - `// ...` (single-line)
     - `# ...` (Python)
     - `/// ...` (C# XML)
     - `/* ... */` (C-style)
   - Track line numbers for each block
   - Detect and skip string literals (don't parse comments in strings)
   - Parse each block using `parseCommentBlock()`
   - Return array of results with metadata and locations

### 3. `grepCodeests)
   - Recursively traverse directories
   - Read code files (skip binary files, node_modules, etc.)
   - Extract metadata from each file using `extractMetadata()`
   - Apply filters:
     - `status`: exact match
     - `skills`: array contains match
     - `pattern`: glob pattern match
   - Handle errors gracefully (missing dirs, permission errors)
   - Return empty array for empty/missing directories

### 4. Helper Functions
   - `isInStringLiteral()` - Detect if position is in a string
   - `extractCommentBlocks()` - Extract all comment blocks with line numbers
   - `parseValue()` - Parse values from strings (arrays, booleans, numbers)

## Use Cases

### Task Tracking
```typescript
const tasks = await grepCodebase('./src', { status: 'todo' })
tasks.forEach(task => {
  console.log(`${task.filePath}:${task.lineNumber} - ${task.metadata.spec}`)
})
```

### Dependency Analysis
```typescript
const results = await grepCodebase('./src')
const depGraph = results.reduce((acc, r) => {
  if (r.metadata.deps) {
    acc[r.filePath] = r.metadata.deps
  }
  return acc
}, {})
```

### Skill Mapping
```typescript
const securityModules = await grepCodebase('./src', { 
  skills: ['security'] 
})
console.log(`Found ${securityModules.length} security-related modules`)
```

### Generate Task Report
```typescript
const results = await grepCodebase('./src')
const byStatus = results.reduce((acc, r) => {
  const status = r.metadata.status || 'unknown'
  acc[status] = (acc[status] || 0) + 1
  return acc
}, {})
console.log('Task Status:', byStatus)
// { todo: 5, 'in-progress': 3, done: 12 }
```

## Next Steps

1. ✅ Run `npm test` to see all failing tests
2. ⏳ Implement `parseCommentBlock()` first (11 tests)
3. ⏳ Implement `extractMetadata()` next (6 tests)
4. ⏳ Implement `grepCodebase()` last (7 tests)
5. ⏳ Verify real-world use cases work (3 tests)
6. ⏳ Refactor and optimize

## Why Only @tag: value Format?

**Simplicity**: One format to parse, test, and maintain
**Consistency**: Same syntax across all languages
**Readability**: Clear and explicit
**Maintainability**: Less code, fewer edge cases
**Flexibility**: Can still express complex data (arrays, nested values)

## Contributing

This is a TDD project. To contribute:

1. Write tests first for new features
2. Ensure all existing tests pass
3. Follow the red-green-refactor cycle
4. Keep test coverage high

## License

MIT
