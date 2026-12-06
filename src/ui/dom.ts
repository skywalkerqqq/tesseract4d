export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(
  label: string,
  onClick: () => void,
  ariaLabel = label,
): HTMLButtonElement {
  const node = element('button', undefined, label);
  node.type = 'button';
  node.setAttribute('aria-label', ariaLabel);
  node.addEventListener('click', onClick);
  return node;
}

export function labeledControl(labelText: string, control: HTMLElement): HTMLLabelElement {
  const label = element('label', 'labeled-control');
  const text = element('span', undefined, labelText);
  label.append(text, control);
  return label;
}

export function setPressed(node: HTMLButtonElement, pressed: boolean): void {
  node.setAttribute('aria-pressed', String(pressed));
}