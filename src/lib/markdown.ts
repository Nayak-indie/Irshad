export type MarkdownSegment =
  | { type: "text"; content: string }
  | { type: "bold"; content: string }
  | { type: "italic"; content: string }
  | { type: "code"; content: string }
  | { type: "strike"; content: string }
  | { type: "link"; content: string; href: string };

function expandSelectionToWord(value: string, index: number) {
  let start = index;
  let end = index;

  while (start > 0 && !/\s/.test(value[start - 1] ?? "")) start -= 1;
  while (end < value.length && !/\s/.test(value[end] ?? "")) end += 1;

  if (start < end) return { start, end };

  const trimmed = value.trim();
  if (trimmed.length > 0) {
    const lead = value.indexOf(trimmed);
    return { start: lead, end: lead + trimmed.length };
  }

  return { start: index, end: index };
}

/** Wrap or unwrap inline markdown; expands to the current word when the caret has no selection. */
export function applyInlineFormat(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  before: string,
  after: string = before,
  placeholder = "text",
) {
  let start = selectionStart;
  let end = selectionEnd;

  if (start === end) {
    const expanded = expandSelectionToWord(value, start);
    start = expanded.start;
    end = expanded.end;
  }

  const selected = value.slice(start, end);

  if (!selected) {
    const wrapped = `${before}${placeholder}${after}`;
    const nextValue = `${value.slice(0, start)}${wrapped}${value.slice(end)}`;
    const innerStart = start + before.length;
    const innerEnd = innerStart + placeholder.length;
    return { value: nextValue, selectionStart: innerStart, selectionEnd: innerEnd };
  }

  if (selected.startsWith(before) && selected.endsWith(after) && selected.length > before.length + after.length) {
    const inner = selected.slice(before.length, -after.length);
    const nextValue = `${value.slice(0, start)}${inner}${value.slice(end)}`;
    return { value: nextValue, selectionStart: start, selectionEnd: start + inner.length };
  }

  const markerBefore = value.slice(Math.max(0, start - before.length), start);
  const markerAfter = value.slice(end, end + after.length);
  if (markerBefore === before && markerAfter === after) {
    const nextValue = `${value.slice(0, start - before.length)}${selected}${value.slice(end + after.length)}`;
    const nextStart = start - before.length;
    return { value: nextValue, selectionStart: nextStart, selectionEnd: nextStart + selected.length };
  }

  const nextValue = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
  const innerStart = start + before.length;
  const innerEnd = innerStart + selected.length;
  return { value: nextValue, selectionStart: innerStart, selectionEnd: innerEnd };
}

/** @deprecated Use applyInlineFormat */
export function wrapSelection(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  before: string,
  after: string = before,
  placeholder = "text",
) {
  return applyInlineFormat(value, selectionStart, selectionEnd, before, after, placeholder);
}

export function parseInlineMarkdown(input: string): MarkdownSegment[] {
  const pattern = /(\*\*[^*]+\*\*|_[^_]+_|`[^`]+`|~~[^~]+~~|\[[^\]]+\]\([^)]+\))/g;
  const segments: MarkdownSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ type: "text", content: input.slice(lastIndex, index) });
    }

    const token = match[0];
    if (token.startsWith("**")) {
      segments.push({ type: "bold", content: token.slice(2, -2) });
    } else if (token.startsWith("_")) {
      segments.push({ type: "italic", content: token.slice(1, -1) });
    } else if (token.startsWith("`")) {
      segments.push({ type: "code", content: token.slice(1, -1) });
    } else if (token.startsWith("~~")) {
      segments.push({ type: "strike", content: token.slice(2, -2) });
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        segments.push({ type: "link", content: linkMatch[1], href: linkMatch[2] });
      } else {
        segments.push({ type: "text", content: token });
      }
    } else {
      segments.push({ type: "text", content: token });
    }

    lastIndex = index + token.length;
  }

  if (lastIndex < input.length) {
    segments.push({ type: "text", content: input.slice(lastIndex) });
  }

  return segments.length ? segments : [{ type: "text", content: input }];
}

export function markdownPreview(text: string) {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1");
}
