import { minimatch } from "minimatch";
import {
  extractMetadata,
} from "../parser";
import { type MetadataBlock } from "../interfaces";
import { readFile } from "fs/promises";

function applyFilters(
  fullPath: string,
  metadataBlocks: MetadataBlock[],
  results: any[],
  options?: {
    priority?: string;
    minProgress?: number;
    maxProgress?: number;
    hasTests?: boolean;
    holes?: boolean;
    ready?: boolean;
    skills?: string[];
  },
) {
  for (const { metadata, lineNumber, rawComment } of metadataBlocks) {
    // Apply priority filter
    if (options?.priority && metadata.priority !== options.priority) {
      continue;
    }

    // Apply progress filters
    if (options?.minProgress !== undefined && 
        (metadata.progress === undefined || metadata.progress < options.minProgress)) {
      continue;
    }
    
    if (options?.maxProgress !== undefined && 
        (metadata.progress === undefined || metadata.progress > options.maxProgress)) {
      continue;
    }

    // Apply hasTests filter
    if (options?.hasTests !== undefined) {
      const hasTests = metadata.tests && metadata.tests.length > 0;
      if (options.hasTests && !hasTests) {
        continue;
      }
      if (!options.hasTests && hasTests) {
        continue;
      }
    }

    // Apply holes filter (progress = 0)
    if (options?.holes) {
      if (metadata.progress !== 0) {
        continue;
      }
    }

    // Apply ready filter (progress = 0 with no blocking deps)
    if (options?.ready) {
      if (metadata.progress !== 0) {
        continue;
      }
      // For now, we consider a hole "ready" if it has no deps
      // Later we'll add cross-reference validation to check if deps are complete
      if (metadata.deps && metadata.deps.length > 0) {
        continue;
      }
    }

    // Apply skills filter
    if (options?.skills && options.skills.length > 0) {
      if (
        !metadata.skills ||
        !options.skills.some((skill) => metadata.skills?.includes(skill))
      ) {
        continue;
      }
    }

    results.push({
      filePath: fullPath,
      metadata,
      lineNumber,
      rawComment,
    });
  }
}

export async function scanFileForMetadataWithOptions(
  fullPath: string,
  results: any[],
  options?: {
    pattern?: string;
    priority?: string;
    minProgress?: number;
    maxProgress?: number;
    hasTests?: boolean;
    holes?: boolean;
    ready?: boolean;
    skills?: string[];
  },
) {
  // Apply pattern filter if provided
  if (options?.pattern && !minimatch(fullPath, options.pattern)) {
    return;
  }

  try {
    const content = await readFile(fullPath, "utf-8");
    const metadataBlocks = extractMetadata(content);

    applyFilters(fullPath, metadataBlocks, results, {
      priority: options?.priority,
      minProgress: options?.minProgress,
      maxProgress: options?.maxProgress,
      hasTests: options?.hasTests,
      holes: options?.holes,
      ready: options?.ready,
      skills: options?.skills,
    });
  } catch (error) {
    // Silently skip files that can't be read (e.g., binary files, permission issues)
    console.warn(`Warning: Could not read file ${fullPath}:`, error);
  }
}
