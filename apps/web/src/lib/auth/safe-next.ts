const SAME_ORIGIN_BASE = 'http://same-origin.invalid';

function isRootRelativePath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//') && !path.includes('\\');
}

export function safeNext(next: unknown): string {
  if (typeof next !== 'string' || !isRootRelativePath(next)) return '/';
  try {
    const resolved = new URL(next, SAME_ORIGIN_BASE);
    const path = `${resolved.pathname}${resolved.search}${resolved.hash}`;
    return resolved.origin === SAME_ORIGIN_BASE && isRootRelativePath(path)
      ? path
      : '/';
  } catch {
    return '/';
  }
}
