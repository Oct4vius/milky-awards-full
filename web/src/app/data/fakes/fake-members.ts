import { AppError } from '../app-error';
import { MembershipClaimer } from '../members';
import { Member } from '../models';

export const FULANO: Member = {
  id: 'member-fulano',
  display_name: 'Fulano',
  avatar_url: null,
  is_admin: false,
};

export const JEFA: Member = {
  id: 'member-jefa',
  display_name: 'La Jefa',
  avatar_url: null,
  is_admin: true,
};

export class FakeMembershipClaimer extends MembershipClaimer {
  /** Null means the account has no invite. */
  constructor(public result: Member | AppError | null = FULANO) {
    super();
  }

  override async claim(): Promise<Member> {
    if (this.result === null) throw new AppError('not_invited');
    if (this.result instanceof AppError) throw this.result;
    return this.result;
  }
}
