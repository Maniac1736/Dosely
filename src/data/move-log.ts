/**
 * TEMPORARY: step-by-step logging for Leave family and Switch family, to find which step a
 * permission error comes from. Remove once that is fixed.
 *
 * Each step logs its name before it runs. If it fails, it logs the Firebase error code and
 * message and the document paths the step was reading or writing.
 */
const TAG = '[family-move]';
const MAX_PATHS_SHOWN = 40;

function describe(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'none';
  const message = error instanceof Error ? error.message : String(error);
  return `code=${code} message=${message}`;
}

function listPaths(paths: string[]): string {
  if (paths.length === 0) return '(no paths)';
  const shown = paths.slice(0, MAX_PATHS_SHOWN).join(', ');
  const more = paths.length > MAX_PATHS_SHOWN ? ` …and ${paths.length - MAX_PATHS_SHOWN} more` : '';
  return `${paths.length} path(s): ${shown}${more}`;
}

export async function logStep<T>(name: string, paths: string[], run: () => Promise<T>): Promise<T> {
  console.log(`${TAG} ▶ ${name} — ${listPaths(paths)}`);
  try {
    const result = await run();
    console.log(`${TAG} ✓ ${name}`);
    return result;
  } catch (error) {
    console.error(`${TAG} ✗ ${name} FAILED: ${describe(error)} — ${listPaths(paths)}`);
    throw error;
  }
}
