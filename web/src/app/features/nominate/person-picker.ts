import { Component, computed, inject, input, signal } from '@angular/core';
import { Action } from '../../core/action';
import { Session } from '../../core/session';
import { NominationRules, NominationStep, Person } from '../../data/models';
import { Avatar } from '../../shared/avatar';
import { ConfirmButton } from '../../shared/confirm-button';
import { Notice } from '../../shared/notice';
import { isFull, NominateStore } from './nominate-store';
import { syncChoices } from '../../shared/sync-choices';

/** How a name is searched: without accents, capitals or extra spaces. */
function fold(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Chooses people from the list, or adds whoever is missing. */
@Component({
  selector: 'app-person-picker',
  imports: [Avatar, ConfirmButton, Notice],
  template: `
    <label class="mb-1 block font-semibold" for="person-search"
      >Busca a alguien, o escribe quién falta</label
    >
    <input
      id="person-search"
      class="field max-w-md"
      type="search"
      autocomplete="off"
      [value]="query()"
      (input)="search($event)"
    />
    <fieldset #group class="mt-5">
      <legend class="sr-only">{{ step().title }}</legend>
      <div class="flex flex-wrap gap-3">
        @for (person of found(); track person.id) {
          <label class="choice">
            <input
              class="sr-only"
              type="checkbox"
              [value]="person.id"
              [checked]="step().chosen_ids.includes(person.id)"
              [disabled]="full() && !step().chosen_ids.includes(person.id)"
              (change)="choose(person, $event, group)"
            />
            <app-avatar [name]="person.display_name" [url]="person.avatar_url" />
            <span class="min-w-0 font-semibold wrap-anywhere">{{ person.display_name }}</span>
          </label>
        }
      </div>
    </fieldset>
    @if (isMe()) {
      <p class="mt-4 font-semibold">Ese eres tú. Elige a otro.</p>
    } @else if (missing(); as name) {
      <div class="mt-5 flex flex-col items-start gap-3">
        @if (!found().length) {
          <p>No hay nadie con ese nombre.</p>
        }
        @if (full()) {
          <p class="font-semibold">Para añadir a alguien, quita antes a otro.</p>
        } @else {
          <app-confirm-button
            [label]="'Añadir a ' + name"
            [question]="'¿Añadir a ' + name + ' y nominarlo aquí? Le saldrá a todo el mundo.'"
            confirmLabel="Sí, añadir"
            [disabled]="action.running()"
            (confirmed)="add(name)"
          />
        }
      </div>
    }
    @if (action.error(); as message) {
      <app-notice class="mt-4">{{ message }}</app-notice>
    }
  `,
})
export class PersonPicker {
  private readonly store = inject(NominateStore);
  private readonly session = inject(Session);

  readonly step = input.required<NominationStep>();
  readonly rules = input.required<NominationRules>();
  protected readonly full = computed(() => isFull(this.step(), this.rules()));

  protected readonly action = new Action();
  protected readonly query = signal('');
  private readonly key = computed(() => fold(this.query()));

  /** Nobody nominates themselves, so they are not offered. */
  private readonly others = computed(() => {
    const me = this.session.member()?.id;
    return this.store.people().filter((person) => person.id !== me);
  });
  protected readonly found = computed(() =>
    this.others().filter((person) => fold(person.display_name).includes(this.key())),
  );
  protected readonly isMe = computed(
    () => !!this.key() && fold(this.session.member()?.display_name ?? '') === this.key(),
  );
  /** The name to offer adding, if nobody has it. */
  protected readonly missing = computed(() => {
    const taken = this.others().some((person) => fold(person.display_name) === this.key());
    return taken ? '' : this.query().trim();
  });

  protected search(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected async choose(person: Person, event: Event, group: HTMLElement): Promise<void> {
    const { checked } = event.target as HTMLInputElement;
    await this.store.setPerson(this.step().category_id, person, checked);
    syncChoices(group, this.step().chosen_ids);
  }

  protected async add(name: string): Promise<void> {
    if (await this.action.run(() => this.store.addPerson(this.step().category_id, name))) {
      this.query.set('');
    }
  }
}
