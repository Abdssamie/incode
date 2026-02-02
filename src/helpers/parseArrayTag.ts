/**
 * Helper function to parse array tags (deps, skills)
 */
export function parseArrayTag(match: RegExpMatchArray | null): string[] | undefined {
    if (!match || match[1] === undefined) {
        return undefined;
    }

    const arrayString = match[1].trim();
    if (arrayString.length === 0) {
        return [];
    }

    return arrayString
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(s => s.length > 0);
}
