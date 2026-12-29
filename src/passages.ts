export type Passage = { heading: string; text: string };

const limit = 1200;
const shortest = 20;
const separators = ['\n', '<br>', '. ', ' '];

function split(text: string): string[] {
  if (text.length <= limit) return [text];
  for (const separator of separators) {
    const at = text.lastIndexOf(separator, limit - separator.length);
    if (at > 0) {
      const cut = at + separator.length;
      return [text.slice(0, cut).trim(), ...split(text.slice(cut).trim())];
    }
  }
  return [text.slice(0, limit), ...split(text.slice(limit))];
}

function title(line: string): string {
  return line
    .replace(/^[\s#>*\-\d.\\]+/, '')
    .replace(/[\s#*]+$/, '')
    .trim();
}

export function passages(markdown: string): Passage[] {
  const found: Passage[] = [];
  let heading = '';
  for (const block of markdown.split(/\n[ \t]*(?:\n[ \t]*)+/)) {
    let text = block.trim();
    const [first = '', second = ''] = text.split('\n');
    if (/^#{1,6}\s/.test(first)) {
      heading = title(first);
      text = text.slice(first.length).trim();
    } else if (/^\s*(-{3,}|={3,})\s*$/.test(second)) {
      heading = title(first);
      text = text.slice(text.indexOf('\n', first.length + 1) + 1 || text.length).trim();
    }
    for (const piece of split(text)) {
      if (piece.length >= shortest) found.push({ heading, text: piece });
    }
  }
  return found;
}
