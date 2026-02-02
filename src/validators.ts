import type { MetadataBlock } from "./interfaces";
import type { Priority, Progress } from "./types";

/**
 * Represents a validation warning for metadata
 */
export interface ValidationWarning {
  field: string;
  value: any;
  message: string;
  suggestion?: string;
  location?: {
    filePath?: string;
    lineNumber?: number;
  };
}

/**
 * Validates a priority value
 * @param priority - The priority value to validate
 * @returns true if valid, false otherwise
 */
export function isValidPriority(priority: any): priority is Priority {
  return ["high", "medium", "low"].includes(priority);
}

/**
 * Validates a progress value
 * @param progress - The progress value to validate
 * @returns true if valid, false otherwise
 */
export function isValidProgress(progress: any): progress is Progress {
  const num = Number(progress);
  return !isNaN(num) && num >= 0 && num <= 100 && Number.isInteger(num) && typeof progress === 'number';
}

/**
 * Validates an array field (deps, tests, skills)
 * @param arr - The array to validate
 * @returns true if valid, false otherwise
 */
export function isValidArray(arr: any): arr is string[] {
  return Array.isArray(arr) && arr.every((item) => typeof item === "string");
}

/**
 * Validates a metadata block and returns any warnings
 * 
 * @param metadata - The metadata block to validate
 * @param location - Optional location information for better error messages
 * @returns Array of validation warnings (empty if all valid)
 */
export function validateMetadata(
  metadata: MetadataBlock,
  location?: { filePath?: string; lineNumber?: number }
): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];

  // Validate priority
  if (metadata.priority !== undefined && !isValidPriority(metadata.priority)) {
    warnings.push({
      field: "priority",
      value: metadata.priority,
      message: `Invalid priority value: "${metadata.priority}"`,
      suggestion: 'Must be one of: "high", "medium", or "low"',
      location,
    });
  }

  // Validate progress
  if (metadata.progress !== undefined) {
    if (!isValidProgress(metadata.progress)) {
      warnings.push({
        field: "progress",
        value: metadata.progress,
        message: `Invalid progress value: ${metadata.progress}`,
        suggestion: "Must be an integer between 0 and 100",
        location,
      });
    }
  }

  // Validate deps array
  if (metadata.deps !== undefined && !isValidArray(metadata.deps)) {
    warnings.push({
      field: "deps",
      value: metadata.deps,
      message: "Invalid deps format",
      suggestion: 'Must be an array of strings, e.g., ["dep1", "dep2"]',
      location,
    });
  }

  // Validate tests array
  if (metadata.tests !== undefined && !isValidArray(metadata.tests)) {
    warnings.push({
      field: "tests",
      value: metadata.tests,
      message: "Invalid tests format",
      suggestion: 'Must be an array of strings, e.g., ["test1.ts", "test2.ts"]',
      location,
    });
  }

  // Validate skills array
  if (metadata.skills !== undefined && !isValidArray(metadata.skills)) {
    warnings.push({
      field: "skills",
      value: metadata.skills,
      message: "Invalid skills format",
      suggestion: 'Must be an array of strings, e.g., ["typescript", "react"]',
      location,
    });
  }

  // Validate id format (should be kebab-case: lowercase with hyphens)
  if (metadata.id !== undefined) {
    if (typeof metadata.id !== "string" || metadata.id.trim().length === 0) {
      warnings.push({
        field: "id",
        value: metadata.id,
        message: "Invalid id: must be a non-empty string",
        suggestion: "Use kebab-case format (e.g., 'user-auth-service')",
        location,
      });
    } else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(metadata.id)) {
      warnings.push({
        field: "id",
        value: metadata.id,
        message: "Invalid id: must be in kebab-case format",
        suggestion: "Use lowercase letters, numbers, and hyphens only (e.g., 'user-auth-service', 'api-v2')",
        location,
      });
    }
  }

  return warnings;
}

/**
 * Formats validation warnings for display
 * @param warnings - Array of validation warnings
 * @returns Formatted string for console output
 */
export function formatValidationWarnings(warnings: ValidationWarning[]): string {
  if (warnings.length === 0) {
    return "";
  }

  const lines: string[] = [];
  
  for (const warning of warnings) {
    const location = warning.location?.filePath
      ? `${warning.location.filePath}:${warning.location.lineNumber || "?"}`
      : "unknown location";
    
    lines.push(`⚠️  Warning at ${location}`);
    lines.push(`   Field: ${warning.field}`);
    lines.push(`   Issue: ${warning.message}`);
    if (warning.suggestion) {
      lines.push(`   Suggestion: ${warning.suggestion}`);
    }
    lines.push(""); // Empty line between warnings
  }

  return lines.join("\n");
}

/**
 * Checks if metadata has any validation warnings
 * @param metadata - The metadata block to check
 * @returns true if there are warnings, false otherwise
 */
export function hasValidationWarnings(metadata: MetadataBlock): boolean {
  return validateMetadata(metadata).length > 0;
}

/**
 * Validates cross-references between metadata blocks (deps and tests)
 * @param metadataBlocks - Array of all metadata blocks with their locations
 * @returns Array of validation warnings for broken references
 */
export function validateCrossReferences(
  metadataBlocks: Array<{
    metadata: MetadataBlock;
    filePath: string;
    lineNumber: number;
  }>
): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];
  
  // Collect all valid IDs
  const allIds = new Set<string>();
  for (const block of metadataBlocks) {
    if (block.metadata.id && typeof block.metadata.id === "string") {
      allIds.add(block.metadata.id);
    }
  }
  
  // Validate deps references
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
              lineNumber: block.lineNumber,
            },
          });
        }
      }
    }
    
    // Validate tests references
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
              lineNumber: block.lineNumber,
            },
          });
        }
      }
    }
  }
  
  return warnings;
}
