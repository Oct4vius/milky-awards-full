import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { Session } from '../core/session';
import { FakeDataOptions, provideFakeData } from '../data/fakes/provide-fake-data';

/** Renders a screen on fake data, with helpers to use it as a person would: by its texts. */
export async function renderScreen(screen: Type<unknown>, options: FakeDataOptions = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideFakeData(options)] });
  await TestBed.inject(Session).ready(); // as the route guards do
  const fixture = TestBed.createComponent(screen);
  return asAPerson(fixture);
}

/** Opens an address of the app on fake data, for screens that move between addresses. */
export async function openPage(url: string, options: FakeDataOptions = {}) {
  TestBed.configureTestingModule({
    providers: [provideRouter(routes, withComponentInputBinding()), provideFakeData(options)],
  });
  const harness = await RouterTestingHarness.create(url);
  const person = await asAPerson(harness.fixture);
  return { ...person, address: () => TestBed.inject(Router).url };
}

async function asAPerson(fixture: ComponentFixture<unknown>) {
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;

  function find<E extends Element>(selector: string, text: string, within: Element): E {
    const found = [...within.querySelectorAll<E>(selector)].find((e) =>
      (e.getAttribute('aria-label') ?? e.textContent)?.includes(text),
    );
    if (!found) throw new Error(`No ${selector} says "${text}"`);
    return found;
  }

  const button = (text: string, within: Element = page) =>
    find<HTMLButtonElement>('button', text, within);

  return {
    page,
    settle: () => fixture.whenStable(),
    button,
    row: (text: string) => find<HTMLElement>('li', text, page),
    has: (text: string, within: Element = page) => within.textContent?.includes(text) ?? false,
    async press(text: string, within?: Element) {
      button(text, within).click();
      await fixture.whenStable();
    },
    async follow(text: string, within: Element = page) {
      find<HTMLAnchorElement>('a', text, within).click();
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
