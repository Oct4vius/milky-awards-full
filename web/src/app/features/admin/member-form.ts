import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { Action } from '../../core/action';
import { MemberAdmin } from '../../data/members';
import { MemberDetails } from '../../data/models';
import { Notice } from '../../shared/notice';

let count = 0;

/** Invites someone new or, given a member, edits them. The owner only has a name to change. */
@Component({
  selector: 'app-member-form',
  imports: [FormField, Notice],
  template: `
    <form class="flex flex-col gap-4" novalidate (submit)="save($event)">
      <div>
        <label class="mb-1 block font-semibold" [for]="id + '-name'">Nombre</label>
        <input
          class="field"
          autocomplete="off"
          [id]="id + '-name'"
          [formField]="fields.displayName"
        />
      </div>
      @if (!member()?.is_owner) {
        <div>
          <label class="mb-1 block font-semibold" [for]="id + '-username'"
            >Usuario de Discord</label
          >
          <input
            class="field"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            [id]="id + '-username'"
            [attr.aria-describedby]="id + '-username-hint'"
            [formField]="fields.discordUsername"
          />
          <p class="mt-1" [id]="id + '-username-hint'">
            Déjalo vacío si solo se va a nominar: no podrá entrar en la web.
          </p>
        </div>
        @if (locksOut()) {
          <p class="font-semibold">Si lo cambias, la cuenta anterior ya no podrá entrar.</p>
        }
        <label class="flex min-h-11 items-center gap-2">
          <input class="size-5" type="checkbox" [formField]="fields.isAdmin" />
          Es admin
        </label>
      }
      @if (action.error(); as message) {
        <app-notice>{{ message }}</app-notice>
      }
      <div class="flex flex-wrap gap-3">
        <button class="btn" [class.btn-milk]="!member()" [disabled]="action.running()">
          {{ member() ? 'Guardar' : 'Invitar' }}
        </button>
        <ng-content />
      </div>
    </form>
  `,
})
export class MemberForm {
  private readonly members = inject(MemberAdmin);

  readonly member = input<MemberDetails | null>(null);
  readonly saved = output<void>();

  protected readonly id = `member-form-${count++}`;
  protected readonly action = new Action();
  private readonly model = linkedSignal(() => {
    const member = this.member();
    return {
      displayName: member?.display_name ?? '',
      discordUsername: member?.discord_username ?? '',
      isAdmin: member?.is_admin ?? false,
    };
  });
  protected readonly fields = form(this.model);

  protected readonly locksOut = computed(() => {
    const member = this.member();
    return !!member?.user_id && member.discord_username !== this.model().discordUsername.trim();
  });

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.fields, async () => {
      const id = this.member()?.id ?? null;
      if (!(await this.action.run(() => this.members.save({ id, ...this.model() })))) return;
      if (id === null) this.model.set({ displayName: '', discordUsername: '', isAdmin: false });
      this.saved.emit();
    });
  }
}
