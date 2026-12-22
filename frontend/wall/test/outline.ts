// A drawing as text, to compare two of them: every element with its attributes, its text and
// what it draws in its shadow root. Comments (the markers of Lit) are left out; the long data of
// an icon or a style is replaced by its length and a checksum, which still changes with it.

function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at += 1) {
    hash ^= text.charCodeAt(at);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${text.length}:${hash.toString(16)}`;
}

function attributes(element: Element): string {
  return Array.from(element.attributes)
    .map((attribute) => {
      const long = element.localName === 'path' && attribute.name === 'd';
      return `${attribute.name}="${long ? checksum(attribute.value) : attribute.value}"`;
    })
    .sort()
    .join(' ');
}

function lines(node: Node, depth: number, out: string[]) {
  const pad = '  '.repeat(depth);
  if (node.nodeType === 3) {
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text) out.push(`${pad}${text}`);
    return;
  }
  if (node.nodeType !== 1) return;
  const element = node as Element;
  const own = attributes(element);
  if (element.localName === 'style') {
    out.push(`${pad}<style ${checksum(element.textContent ?? '')}>`);
    return;
  }
  out.push(`${pad}<${element.localName}${own ? ` ${own}` : ''}>`);
  if (element.shadowRoot) {
    out.push(`${pad}  #shadow`);
    element.shadowRoot.childNodes.forEach((child) => lines(child, depth + 2, out));
  }
  element.childNodes.forEach((child) => lines(child, depth + 1, out));
}

/** The drawing of `root` (an element, or a shadow root), one element a line. */
export function outline(root: Element | ShadowRoot): string {
  const out: string[] = [];
  if ('localName' in root) lines(root, 0, out);
  else root.childNodes.forEach((child) => lines(child, 0, out));
  return `${out.join('\n')}\n`;
}
