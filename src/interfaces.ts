import type { Priority, Progress } from "./types";

/**
 * Represents a metadata block extracted from code comments
 */

export interface MetadataBlock {
  id?: string;
  priority?: Priority;
  progress?: Progress;
  deps?: string[];
  tests?: string[];
  spec?: string;
  skills?: string[];
  [key: string]: any; // Allow additional custom fields
}
/**
 * Represents metadata with its location in a file
 */

export interface MetadataWithLocation {
  metadata: MetadataBlock;
  lineNumber: number;
  rawComment: string;
}
/**
 * Result from grepping the codebase
 */

export interface GrepResult {
  filePath: string;
  metadata: MetadataBlock;
  lineNumber: number;
  rawComment: string;
}
/**
 * Options for filtering grep results
 */

export interface GrepOptions {
  priority?: string;
  minProgress?: number;
  maxProgress?: number;
  hasTests?: boolean;
  holes?: boolean; // Show only holes (progress = 0)
  ready?: boolean; // Show only ready holes (progress = 0 with no blocking deps)
  skills?: string[];
  pattern?: string; // glob pattern for file filtering
  extensions?: string[]; // file extensions to search (e.g., ['.ts', '.js'])
}
