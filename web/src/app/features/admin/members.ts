import { Component, inject, resource } from '@angular/core';
import { MemberAdmin } from '../../data/members';
import { LoadState } from './load-state';
import { MemberForm } from './member-form';
import { MemberRow } from './member-row';

@Component({
  selector: 'app-members',
  imports: [LoadState, MemberForm, MemberRow],
  template: `
    <h1 class="mb-6 text-5xl md:text-6xl">Invitados</h1>
    <div class="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <aside class="on-spot panel self-start lg:order-last">
        <h2 class="mb-4 text-3xl">Invitar a alguien</h2>
        <app-member-form (saved)="members.reload()" />
      </aside>
      @if (members.hasValue()) {
        <ul class="divide-y-2 divide-spot">
          @for (member of members.value(); track member.id) {
            <li app-member-row [member]="member" (changed)="members.reload()"></li>
          }
        </ul>
      } @else {
        <app-load-state [error]="members.error()" (retry)="members.reload()" />
      }
    </div>
  `,
})
export class Members {
  private readonly admin = inject(MemberAdmin);
  protected readonly members = resource({ loader: () => this.admin.list() });
}
