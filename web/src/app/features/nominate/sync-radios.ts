/**
 * Marks the option that is really chosen. The browser marks the one that was touched, and Angular
 * does not undo it if the choice fails so fast that, for Angular, nothing changed.
 */
export function syncRadios(group: HTMLElement, chosen: string | null): void {
  for (const radio of group.querySelectorAll<HTMLInputElement>('input[type=radio]')) {
    radio.checked = radio.value === chosen;
  }
}
