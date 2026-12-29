import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from '../core/session';
import { FakeDataOptions, provideFakeData } from '../data/fakes/provide-fake-data';

/** Renders a screen on fake data, with helpers to use it as a person would: by its texts. */
export async function renderScreen(screen: Type<unknown>, options: FakeDataOptions = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideFakeData(options)] });
  await TestBed.inject(Session).ready(); // as the route guards do
  const fixture = TestBed.createComponent(screen);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;

  function find<E extends Element>(selector: string, text: string, within: Element): E {
    const found = [...within.querySelectorAll<E>(selector)].find((e) =>
      e.textContent?.includes(text),
    );
    if (!found) throw new Error(`No ${selector} says "${text}"`);
    return found;
  }

  const button = (text: string, within: Element = page) =>
    find<HTMLButtonElement>('button', text, within);

  return {
    page,
    button,
    row: (text: string) => find<HTMLElement>('li', text, page),
    has: (text: string, within: Element = page) => within.textContent?.includes(text) ?? false,
    async press(text: string, within?: Element) {
      button(text, within).click();
      await fixture.whenStable();
    },
    /** Types in a field, or ticks a checkbox or radio, found by its label. */
    async fill(label: string, value: string | boolean, within: Element = page) {
      const control = find<HTMLLabelElement>('label', label, within).control as HTMLInputElement;
      if (typeof value === 'boolean') {
        if (control.checked !== value) control.click();
      } else {
        control.value = value;
        control.dispatchEvent(new Event('input', { bubbles: true }));
      }
      await fixture.whenStable();
    },
  };
}
