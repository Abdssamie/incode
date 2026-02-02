# Incode

**Incode** is a metadata-in-code tracking framework designed for AI coding agents and development teams. It allows you to embed specifications, progress tracking, and task metadata directly in code comments, making collaboration between humans and AI agents seamless.

## 🎯 Why Incode?

Traditional project management tools keep specs and code separate, leading to:
- ❌ Outdated documentation
- ❌ Context switching between tools
- ❌ Difficulty tracking implementation progress
- ❌ Poor AI agent awareness of project state

**Incode solves this by:**
- ✅ Embedding metadata directly in code comments
- ✅ Keeping specs next to implementation
- ✅ Enabling AI agents to track and update progress
- ✅ Providing powerful CLI tools for querying metadata

## 🧠 The Incode Philosophy: Holes-Driven Development

Incode is **opinionated** about how software should be built:

1. **Start with Architecture**: Define data models, interfaces, and function signatures first
2. **Mark the Holes**: Use `@progress: 0` to indicate unimplemented code ("holes")
3. **Track Dependencies**: Use `@deps` to show what depends on what
4. **Link Tests**: Use `@tests` to reference test blocks by their `@id`
5. **Fill Progressively**: Implement gradually, updating `@progress` as you go
6. **Production-Ready at 80%**: Code with `@progress: 80-95%` is considered production-ready

This approach ensures:
- 🎯 **Clear structure** before implementation
- 🔍 **Visible progress** at all times
- 🤖 **AI agents know** what to work on next
- ✅ **Tests are linked** to implementations
- 🚫 **No technical debt** left unmarked

## 📦 Installation

```bash
bun install incode
# or
npm install incode
```

## 🚀 Quick Start

### 1. Add Metadata to Your Code

Incode follows **Holes-Driven Development**: start with structure, then fill in the implementation.

```typescript
// Step 1: Define the architecture (this is a "hole")
/**
 * @id: user-repository
 * @priority: high
 * @progress: 0
 * @deps: ["database-connection"]
 * @tests: ["user-repo-tests"]
 * @spec: Repository for user CRUD operations. Needs: findById, create, update, delete.
 * @skills: ["typescript", "database"]
 */
interface UserRepository {
  findById(id: string): Promise<User | null>;
  create(user: CreateUserDto): Promise<User>;
  update(id: string, data: UpdateUserDto): Promise<User>;
  delete(id: string): Promise<void>;
}

// Step 2: Implement gradually
/**
 * @id: user-repository-impl
 * @priority: high
 * @progress: 50
 * @deps: ["user-repository", "database-connection"]
 * @tests: ["user-repo-tests"]
 * @spec: Implementing UserRepository. Done: findById, create. TODO: update, delete.
 * @skills: ["typescript", "database"]
 */
class UserRepositoryImpl implements UserRepository {
  // Partial implementation
}
```

### 2. Scan Your Codebase

```bash
# Scan current directory
incode scan

# Find all holes (unimplemented code)
incode scan --holes

# Find ready-to-implement holes (no blocking dependencies)
incode scan --ready

# Filter by priority
incode scan --priority high

# Filter by progress range
incode scan --min-progress 0 --max-progress 50

# Show only items with test coverage
incode scan --has-tests

# Group results by priority
incode scan --group-by priority
```

## 📋 Metadata Tags

### Core Tags

| Tag | Type | Description | Example |
|-----|------|-------------|---------|
| `@id` | string | Unique identifier (no spaces) | `@id: user-auth-module` |
| `@priority` | enum | Task priority: `high`, `medium`, `low` | `@priority: high` |
| `@progress` | number | Completion percentage (0-100) | `@progress: 75` |
| `@deps` | array | Dependencies or blockers | `@deps: ["auth-api", "db-client"]` |
| `@tests` | array | Test files or test IDs | `@tests: ["auth.test.ts"]` |
| `@spec` | string | Specification (multiline supported) | `@spec: Validates user tokens` |
| `@skills` | array | Required skills/technologies | `@skills: ["typescript", "security"]` |

### Tag Format Rules

- Tags are **case-sensitive** (`@priority` not `@Priority`)
- Arrays use JSON format: `["item1", "item2"]`
- Multiline specs are automatically concatenated
- IDs must be in **kebab-case** format (lowercase with hyphens): `user-auth-service`, `api-v2`
- `@deps` and `@tests` should reference other metadata block IDs (cross-reference validation enabled)

## 🔍 CLI Usage

### Basic Scanning

```bash
# Scan with default settings
incode scan

# Scan specific directory
incode scan ./src

# Output as JSON
incode scan --format json

# Output as list
incode scan --format list
```

### Filtering

```bash
# Filter by priority
incode scan --priority high

# Filter by progress range
incode scan --min-progress 0 --max-progress 50

# Filter by skills
incode scan --skills typescript,react

# Filter by file pattern
incode scan --pattern "**/*.ts"

# Filter by file extensions
incode scan --extensions ts,js

# Show only items with tests
incode scan --has-tests

# Show only holes (progress = 0)
incode scan --holes

# Show only ready holes (progress = 0 with no blocking deps)
incode scan --ready

# Combine filters
incode scan --priority high --min-progress 0 --max-progress 80
```

### Grouping & Formatting

```bash
# Group by priority
incode scan --group-by priority

# Group by file
incode scan --group-by file

# Disable validation warnings
incode scan --validate false
```

## ✅ Validation

Incode automatically validates metadata and shows warnings for:

- Invalid priority values (must be: high, medium, low)
- Invalid progress values (must be 0-100 integer)
- Invalid array formats
- IDs not in kebab-case format (must be lowercase with hyphens)
- Empty or malformed fields
- **Broken cross-references**: `@deps` and `@tests` referencing non-existent IDs

Example validation output:
```
⚠️  Warning at src/auth.ts:10
   Field: priority
   Issue: Invalid priority value: "urgent"
   Suggestion: Must be one of: "high", "medium", or "low"

⚠️  Warning at src/user.ts:25
   Field: id
   Issue: Invalid id: must be in kebab-case format
   Suggestion: Use lowercase letters, numbers, and hyphens only (e.g., 'user-auth-service', 'api-v2')

⚠️  Warning at src/service.ts:15
   Field: deps
   Issue: Dependency reference "auth-provider" not found
   Suggestion: Ensure a metadata block with @id: auth-provider exists in the codebase
```

## 🌍 Multi-Language Support

Incode works with 30+ programming languages:

### JavaScript/TypeScript
```typescript
/**
 * @priority: high
 * @progress: 80
 * @spec: User authentication handler
 */
```

### Python
```python
# @priority: medium
# @progress: 60
# @deps: ["pandas", "numpy"]
# @spec: Data processing pipeline
```

### C#
```csharp
/// <summary>
/// @priority: high
/// @progress: 90
/// @deps: ["System.Text.Json"]
/// </summary>
```

### Supported Languages
JavaScript, TypeScript, Python, Ruby, Java, C, C++, C#, Go, Rust, PHP, Swift, Kotlin, Scala, Shell, Vue, Svelte, Astro, SQL, R, Objective-C, Dart, Lua, Perl, and more!

## 🤖 AI Agent Integration

Incode provides **OpenCode commands** that guide AI agents through the holes-driven development workflow:

### Available Commands

| Command | Purpose |
|---------|---------|
| `/incode-start` | Create architecture holes for a new feature |
| `/incode-next` | Find the next task to implement |
| `/incode-implement <id>` | Implement a specific hole |
| `/incode-validate <id>` | Verify implementation matches spec |
| `/incode-status` | Show project health dashboard |

### Example AI Agent Workflow

```
User: "Add user authentication"

Agent: [Uses /incode-start]
       Creates holes: user-model, auth-service, token-validator, etc.

Agent: [Uses /incode-next]
       Finds: user-model is ready (no deps)

Agent: [Uses /incode-implement user-model]
       Implements User interface, marks @progress: 100

Agent: [Uses /incode-next]
       Finds: token-validator is ready

Agent: [Uses /incode-implement token-validator]
       Implements TokenValidator class, marks @progress: 95

Agent: [Uses /incode-validate token-validator]
       Implements tests, marks @progress: 100

Agent: [Uses /incode-status]
       Checks remaining work, continues...
```

**📖 See [OpenCode Commands Guide](./opencode-commands/README.md) for detailed documentation.**

## 📊 Example Output

### Table Format (Default)
```
## user-auth-validation
**Location:** src/auth.ts:45
**Priority:** 🔴 high
**Progress:** ████████░░ 80%
**Tests:** ✅ 2 tests - auth.test.ts, integration/auth.spec.ts
**Description:** Validate user authentication tokens
**Dependencies:** auth-provider, db-client
**Skills:** typescript, security, jwt
```

### Grouped by Priority
```
### 🔴 HIGH (3)
- **user-auth-validation** - src/auth.ts:45
  Progress: 80%
  Validate user authentication tokens

### 🟡 MEDIUM (5)
- **data-processor** - src/data.ts:12
  Progress: 60%
  Process incoming data streams
```

## 🧪 Programmatic API

```typescript
import { grepCodebase, parseCommentBlock, extractMetadata } from 'incode';

// Scan entire codebase
const results = await grepCodebase('./src', {
  priority: 'high',
  minProgress: 0,
  maxProgress: 50
});

// Parse a single comment block
const metadata = parseCommentBlock(`
  // @priority: high
  // @progress: 75
  // @spec: User authentication
`);

// Extract metadata from file content
const blocks = extractMetadata(fileContent);
```

## 🎨 Use Cases

### 1. Holes-Driven Development
```bash
# Find all holes (unimplemented code with progress = 0)
incode scan --holes

# Find ready-to-implement holes (no blocking dependencies)
incode scan --ready

# Find high-priority holes
incode scan --holes --priority high
```

### 2. Project Progress Tracking
```bash
# See all incomplete tasks
incode scan --max-progress 99

# See high-priority blockers
incode scan --priority high --max-progress 50
```

### 3. Test Coverage Analysis
```bash
# Find code without tests
incode scan --has-tests false

# Find completed code with tests
incode scan --progress 100 --has-tests
```

### 4. Skill-Based Task Assignment
```bash
# Find TypeScript tasks
incode scan --skills typescript

# Find security-related tasks
incode scan --skills security --priority high
```

### 5. Dependency Mapping
```bash
# Export dependency graph as JSON
incode scan --format json > dependencies.json
```

## 🔧 Configuration

Incode works out of the box with sensible defaults:

- **File Extensions**: Automatically scans 30+ code file types
- **Skip Directories**: Ignores `node_modules`, `.git`, `dist`, `build`, etc.
- **Validation**: Enabled by default (can be disabled with `--validate false`)

## 📝 Best Practices

### 1. Use Kebab-Case IDs
```typescript
// ✅ Good - kebab-case
@id: user-auth-validation
@id: api-v2-handler
@id: database-connection-pool

// ❌ Bad - not kebab-case
@id: UserAuthValidation  // camelCase
@id: user_auth_validation // snake_case
@id: user auth validation // spaces
@id: func1 // not descriptive
```

### 2. Use Holes-Driven Development
```typescript
// Start with architecture (progress = 0 = "hole")
/**
 * @id: user-repository
 * @priority: high
 * @progress: 0
 * @deps: ["database-connection"]
 * @tests: ["user-repo-tests"]
 * @spec: Repository for user CRUD operations
 */
interface UserRepository {
  // Define interface - this is a "hole"
}

// Implement gradually
@progress: 0   // Hole - needs implementation
@progress: 50  // Partially implemented
@progress: 80  // Ready for production (Incode considers 80-95% production-ready)
@progress: 100 // Complete with tests
```

### 3. Reference IDs in Dependencies and Tests
```typescript
// Reference other metadata block IDs (not file paths)
/**
 * @id: user-service
 * @deps: ["user-repository", "auth-service"]
 * @tests: ["user-service-tests"]
 */

// The test block should have a matching ID
/**
 * @id: user-service-tests
 * @deps: ["user-service"]
 * @spec: Tests for user service
 */

// Incode will validate that all referenced IDs exist
```

### 4. Track Blockers with Dependencies
```typescript
// Track what's blocking you
@deps: ["api-endpoint-ready", "database-migration"]
```

### 5. Be Specific in Specs
```typescript
// ✅ Good
@spec: Validate JWT tokens with RS256 algorithm. Handle expired tokens
       by attempting refresh. Log all validation failures.

// ❌ Bad
@spec: Validate tokens
```

## 🚧 Roadmap

Future enhancements (Phase 2+):
- [ ] `@author` - Track who created/modified
- [ ] `@timestamp` - Automatic timestamp tracking
- [ ] `@version` - Component versioning
- [ ] Programmatic update API
- [ ] Git integration for auto-timestamps
- [ ] Dependency graph visualization
- [ ] VS Code extension

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues or pull requests.

## 📄 License

MIT

## 🙏 Acknowledgments

Built with ❤️ for AI coding agents and human developers working together.

---

**Made for the future of AI-assisted development** 🤖✨
