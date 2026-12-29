interface Options {
  class?: string;
  style?: Partial<CSSStyleDeclaration>;
  /** Written as text: names and titles come from people. */
  text?: string;
}

/** An element of the stage. */
export function h(tag: string, options: Options = {}, ...children: Element[]): HTMLElement {
  const node = document.createElement(tag);
  if (options.class) node.className = options.class;
  Object.assign(node.style, options.style);
  if (options.text !== undefined) node.textContent = options.text;
  node.append(...children);
  return node;
}

export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number> = {},
  ...children: Element[]
): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const name in attributes) node.setAttribute(name, String(attributes[name]));
  node.append(...children);
  return node;
}

/** A drawing as big as the stage. */
export function canvas(): SVGSVGElement {
  return svg('svg', { viewBox: '0 0 1920 1080', class: 'absolute inset-0 size-full' });
}

const SMALLEST = 26; // still legible once Discord compresses it

/** Gives a text the largest size, up to `max`, that fits. It must already be on the stage. */
export function fit(node: HTMLElement, width: number, height: number, max: number): HTMLElement {
  node.style.width = `${width}px`;
  node.style.overflowWrap = 'anywhere';
  for (let size = max; size >= SMALLEST; size -= 2) {
    node.style.fontSize = `${size}px`;
    // Browsers measure in whole pixels.
    if (node.scrollWidth <= Math.ceil(width) && node.scrollHeight <= Math.ceil(height)) break;
  }
  return node;
}
