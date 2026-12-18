/**
 * Pages are displayed as 1-based numbers. Internally, pdf-lib uses zero-based indices.
 * Accepts "1,3,5-7"; rejects duplicates, reversed ranges, and out-of-bounds pages.
 */
export function parsePages(expression: string, count: number): number[] {
  if (!Number.isInteger(count) || count < 1) throw new Error('PDF has no pages.');
  const input = expression.trim();
  if (!input) throw new Error('Enter page numbers, such as 1-3,5.');
  const found: number[] = [];
  const seen = new Set<number>();
  for (const raw of input.split(',')) {
    const token = raw.trim();
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(token);
    if (!match) throw new Error('Use page numbers like 1,3,5-7.');
    const start = Number(match[1]), end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end > count || start > end) throw new Error('Page range must be between 1 and ' + count + '.');
    for (let page = start; page <= end; page++) {
      if (seen.has(page)) throw new Error('Page ' + page + ' was entered more than once.');
      seen.add(page);
      found.push(page - 1);
    }
  }
  return found;
}

export function remainingPages(toRemove: number[], count: number): number[] {
  const removed = new Set(toRemove);
  return Array.from({ length: count }, (_, i) => i).filter(i => !removed.has(i));
}

export function isCompleteReorder(pages: number[], count: number): boolean {
  return pages.length === count && new Set(pages).size === count;
}

export function safeFileName(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 48);
  return clean || 'document';
}
