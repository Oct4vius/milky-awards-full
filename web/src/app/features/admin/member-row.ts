import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Action } from '../../core/action';
import { Session } from '../../core/session';
import { MemberAdmin } from '../../data/members';
import { MemberDetails } from '../../data/models';
import { Avatar } from '../../shared/avatar';
import { ConfirmButton } from '../../shared/confirm-button';
import { Notice } from '../../shared/notice';
import { MemberForm } from './member-form';

@Component({
  selector: 'li[app-member-row]',
  imports: [Avatar, ConfirmButton, MemberForm, Notice],
  host: { class: 'flex flex-col gap-4 py-5' },
  template: `
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex min-w-0 items-center gap-3">
        <app-avatar [name]="member().display_name" [url]="member().avatar_url" />
        <div class="min-w-0">
          <h3 class="text-xl leading-tight font-bold wrap-anywhere">{{ member().display_name }}</h3>
          @if (member().discord_username; as username) {
            <p class="wrap-anywhere text-faint">&#64;{{ username }}</p>
          }
          <p class="font-semibold">{{ notes() }}</p>
        </div>
      </div>
      @if (!editing()) {
        <div class="flex flex-wrap gap-3">
          @if (canEdit()) {
            <button class="btn btn-outline" type="button" (click)="editing.set(true)">
              Editar
            </button>
          }
          @if (member().is_owner) {
            <!-- Always in: nobody could let them back. -->
          } @else if (member().active) {
            <app-confirm-button
              label="Sacar"
              [question]="'¿Sacar a ' + member().display_name + '? No podrá entrar.'"
              confirmLabel="Sí, sacar"
              [disabled]="action.running()"
              (confirmed)="setActive(false)"
            />
          } @else {
            <button
              class="btn btn-outline"
              type="button"
              [disabled]="action.running()"
              (click)="setActive(true)"
            >
              Volver a meter
            </button>
          }
        </div>
      }
    </div>
    @if (action.error(); as message) {
      <app-notice>{{ message }}</app-notice>
    }
    @if (editing()) {
      <app-member-form
        class="max-w-md"
        [member]="member()"
        (saved)="editing.set(false); changed.emit()"
      >
        <button class="btn btn-outline" type="button" (click)="editing.set(false)">Cancelar</button>
      </app-member-form>
    }
  `,
})
export class MemberRow {
  private readonly members = inject(MemberAdmin);
  private readonly session = inject(Session);

  readonly member = input.required<MemberDetails>();
  readonly changed = output<void>();

  protected readonly action = new Action();
  protected readonly editing = signal(false);
  /** Nobody touches the owner but the owner. */
  protected readonly canEdit = computed(
    () => !this.member().is_owner || this.session.member()?.is_owner === true,
  );

  protected notes(): string {
    const { active, discord_username, is_admin, is_owner, user_id } = this.member();
    const role = is_owner ? 'Manda en los premios' : is_admin && 'Admin';
    if (!active) return 'Fuera de la lista';
    if (!discord_username) return 'Solo se puede nominar';
    return [role, !user_id && 'No ha entrado nunca'].filter(Boolean).join(', ');
  }

  protected async setActive(active: boolean): Promise<void> {
    const work = () => this.members.setActive(this.member().id, active);
    if (await this.action.run(work)) this.changed.emit();
  }
}
