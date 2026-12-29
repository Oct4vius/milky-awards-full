import { vi } from 'vitest';

/**
 * Lets the test browser "open" videos. `seconds` is what they last; null, that they do not open;
 * 'stuck', that the browser never says anything.
 */
export function videosLast(seconds: number | null | 'stuck'): void {
  URL.createObjectURL = vi.fn(() => 'blob:video');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLMediaElement.prototype, 'duration', 'get').mockReturnValue(Number(seconds ?? NaN));
  vi.spyOn(HTMLMediaElement.prototype, 'src', 'set').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    if (seconds === 'stuck') return;
    const event = seconds === null ? 'error' : 'loadedmetadata';
    queueMicrotask(() => this.dispatchEvent(new Event(event)));
  });
}

/** A file that says it weighs `bytes`, without taking that memory. */
export function aFile(name: string, type: string, bytes = 1000): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: bytes });
  return file;
}
