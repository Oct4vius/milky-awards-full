/**
 * Marks the options that are really chosen. The browser marks the one that was touched, and Angular
 * does not undo it if the choice fails so fast that, for Angular, nothing changed.
 */
export function syncChoices(group: HTMLElement, chosen: string[]): void {
  for (const box of group.querySelectorAll<HTMLInputElement>('input[type=checkbox]')) {
    box.checked = chosen.includes(box.value);
  }
}
