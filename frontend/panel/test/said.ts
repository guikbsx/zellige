// What a person reads on a page of the editor: the text of its shadow trees and the names that
// the controls carry, and what is never to be read there. Written for the tests of the texts.
export const BROKEN =
  /\b(?:editor|wall)_[a-z0-9_]+\b|\{\w+\}|Translation Error|undefined|\bnull\b|\[object|NaN/;

/** Everything the node says, through every shadow root, as one line. */
export const said = (node: ParentNode): string => {
  const parts: string[] = [];
  const walk = (scope: ParentNode) => {
    for (const child of Array.from(scope.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) parts.push(child.textContent ?? '');
      else if (child.nodeType === Node.ELEMENT_NODE) {
        const element = child as Element;
        if (element.localName === 'style' || element.localName === 'script') continue;
        parts.push(element.getAttribute('aria-label') ?? '', element.getAttribute('title') ?? '');
        parts.push(element.getAttribute('placeholder') ?? '');
        if (element.shadowRoot) walk(element.shadowRoot);
        walk(element);
      }
    }
  };
  walk(node);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
};
