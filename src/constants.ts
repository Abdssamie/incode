export const REGEX_ID = /@id:\s*([^\s\n]+)/;
export const REGEX_PRIORITY = /@priority:\s*(high|medium|low)/;
export const REGEX_PROGRESS = /@progress:\s*(\d+)/;
export const REGEX_DEPS = /@deps:\s*\[([^\]]*)\]/;
export const REGEX_TESTS = /@tests:\s*\[([^\]]*)\]/;
export const REGEX_SPEC = /@spec:\s*([\s\S]*?)(?=\n\s*@\w+:|$)/;
export const REGEX_SKILLS = /@skills:\s*\[([^\]]*)\]/;

// Configuration: Code file extensions to search
export const CODE_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".mjs",
  ".cjs",
  ".py",
  ".rb",
  ".java",
  ".c",
  ".cpp",
  ".cc",
  ".cxx",
  ".h",
  ".hpp",
  ".cs",
  ".go",
  ".rs",
  ".php",
  ".swift",
  ".kt",
  ".kts",
  ".scala",
  ".sh",
  ".bash",
  ".zsh",
  ".fish",
  ".vue",
  ".svelte",
  ".astro",
  ".sql",
  ".r",
  ".m",
  ".mm",
  ".dart",
  ".lua",
  ".pl",
  ".pm",
]);

// Configuration: Directories to skip during traversal
export const SKIP_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "coverage",
  ".cache",
  ".vscode",
  ".idea",
  "out",
  "target",
  "bin",
  "obj",
  "__pycache__",
  ".pytest_cache",
]);
