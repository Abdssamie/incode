import"./chunk-3s189drz.js";

// src/validators.ts
function isValidPriority(priority) {
  return ["high", "medium", "low"].includes(priority);
}
function isValidProgress(progress) {
  const num = Number(progress);
  return !isNaN(num) && num >= 0 && num <= 100 && Number.isInteger(num) && typeof progress === "number";
}
function isValidArray(arr) {
  return Array.isArray(arr) && arr.every((item) => typeof item === "string");
}
function validateMetadata(metadata, location) {
  const warnings = [];
  if (metadata.priority !== undefined && !isValidPriority(metadata.priority)) {
    warnings.push({
      field: "priority",
      value: metadata.priority,
      message: `Invalid priority value: "${metadata.priority}"`,
      suggestion: 'Must be one of: "high", "medium", or "low"',
      location
    });
  }
  if (metadata.progress !== undefined) {
    if (!isValidProgress(metadata.progress)) {
      warnings.push({
        field: "progress",
        value: metadata.progress,
        message: `Invalid progress value: ${metadata.progress}`,
        suggestion: "Must be an integer between 0 and 100",
        location
      });
    }
  }
  if (metadata.deps !== undefined && !isValidArray(metadata.deps)) {
    warnings.push({
      field: "deps",
      value: metadata.deps,
      message: "Invalid deps format",
      suggestion: 'Must be an array of strings, e.g., ["dep1", "dep2"]',
      location
    });
  }
  if (metadata.tests !== undefined && !isValidArray(metadata.tests)) {
    warnings.push({
      field: "tests",
      value: metadata.tests,
      message: "Invalid tests format",
      suggestion: 'Must be an array of strings, e.g., ["test1.ts", "test2.ts"]',
      location
    });
  }
  if (metadata.skills !== undefined && !isValidArray(metadata.skills)) {
    warnings.push({
      field: "skills",
      value: metadata.skills,
      message: "Invalid skills format",
      suggestion: 'Must be an array of strings, e.g., ["typescript", "react"]',
      location
    });
  }
  if (metadata.id !== undefined) {
    if (typeof metadata.id !== "string" || metadata.id.trim().length === 0) {
      warnings.push({
        field: "id",
        value: metadata.id,
        message: "Invalid id: must be a non-empty string",
        suggestion: "Use kebab-case format (e.g., 'user-auth-service')",
        location
      });
    } else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(metadata.id)) {
      warnings.push({
        field: "id",
        value: metadata.id,
        message: "Invalid id: must be in kebab-case format",
        suggestion: "Use lowercase letters, numbers, and hyphens only (e.g., 'user-auth-service', 'api-v2')",
        location
      });
    }
  }
  return warnings;
}
function formatValidationWarnings(warnings) {
  if (warnings.length === 0) {
    return "";
  }
  const lines = [];
  for (const warning of warnings) {
    const location = warning.location?.filePath ? `${warning.location.filePath}:${warning.location.lineNumber || "?"}` : "unknown location";
    lines.push(`⚠️  Warning at ${location}`);
    lines.push(`   Field: ${warning.field}`);
    lines.push(`   Issue: ${warning.message}`);
    if (warning.suggestion) {
      lines.push(`   Suggestion: ${warning.suggestion}`);
    }
    lines.push("");
  }
  return lines.join(`
`);
}
function hasValidationWarnings(metadata) {
  return validateMetadata(metadata).length > 0;
}
function validateCrossReferences(metadataBlocks) {
  const warnings = [];
  const allIds = new Set;
  for (const block of metadataBlocks) {
    if (block.metadata.id && typeof block.metadata.id === "string") {
      allIds.add(block.metadata.id);
    }
  }
  for (const block of metadataBlocks) {
    if (block.metadata.deps && Array.isArray(block.metadata.deps)) {
      for (const dep of block.metadata.deps) {
        if (typeof dep === "string" && !allIds.has(dep)) {
          warnings.push({
            field: "deps",
            value: dep,
            message: `Dependency reference "${dep}" not found`,
            suggestion: `Ensure a metadata block with @id: ${dep} exists in the codebase`,
            location: {
              filePath: block.filePath,
              lineNumber: block.lineNumber
            }
          });
        }
      }
    }
    if (block.metadata.tests && Array.isArray(block.metadata.tests)) {
      for (const test of block.metadata.tests) {
        if (typeof test === "string" && !allIds.has(test)) {
          warnings.push({
            field: "tests",
            value: test,
            message: `Test reference "${test}" not found`,
            suggestion: `Ensure a metadata block with @id: ${test} exists in the codebase`,
            location: {
              filePath: block.filePath,
              lineNumber: block.lineNumber
            }
          });
        }
      }
    }
  }
  return warnings;
}
export {
  validateMetadata,
  validateCrossReferences,
  isValidProgress,
  isValidPriority,
  isValidArray,
  hasValidationWarnings,
  formatValidationWarnings
};
