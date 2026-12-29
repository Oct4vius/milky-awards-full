import { AppError } from '../app-error';
import { MemberAdmin, MembershipClaimer } from '../members';
import { Member, MemberDetails, MemberInput } from '../models';

export const FULANO: Member = {
  id: 'member-fulano',
  display_name: 'Fulano',
  avatar_url: null,
  is_admin: false,
  is_owner: false,
};

export const JEFA: Member = {
  id: 'member-jefa',
  display_name: 'La Jefa',
  avatar_url: null,
  is_admin: true,
  is_owner: false,
};

/** The admin who owns the awards. */
export const DUENA: Member = {
  ...JEFA,
  id: 'member-duena',
  display_name: 'La Dueña',
  is_owner: true,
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

export function aMember(changes: Partial<MemberDetails> = {}): MemberDetails {
  return {
    ...FULANO,
    active: true,
    created_at: new Date().toISOString(),
    discord_id: '1001',
    discord_username: 'fulano',
    user_id: 'user-fulano',
    ...changes,
  };
}

export class FakeMemberAdmin extends MemberAdmin {
  constructor(public members: MemberDetails[] = []) {
    super();
  }

  override async list(): Promise<MemberDetails[]> {
    return structuredClone(this.members);
  }

  override async save({ id, displayName, discordUsername, isAdmin }: MemberInput): Promise<void> {
    if (!displayName.trim()) throw new AppError('invalid_name');
    const username = discordUsername.trim() || null;
    if (isAdmin && !username) throw new AppError('username_required');
    if (username && this.members.some((m) => m.discord_username === username && m.id !== id)) {
      throw new AppError('username_taken');
    }
    const changes = {
      display_name: displayName,
      discord_username: username,
      is_admin: isAdmin,
    };
    if (id === null) {
      const next = `member-${this.members.length + 1}`;
      this.members.push(aMember({ ...changes, id: next, user_id: null, discord_id: null }));
      return;
    }
    const member = this.find(id);
    if (member.is_owner && (!isAdmin || member.discord_username !== username)) {
      throw new AppError('owner_protected');
    }
    if (member.discord_id && member.discord_username !== username) {
      throw new AppError('username_locked');
    }
    if (!isAdmin) this.assertAdminRemains(id);
    Object.assign(member, changes);
  }

  override async setActive(id: string, active: boolean): Promise<void> {
    if (this.find(id).is_owner) throw new AppError('owner_protected');
    if (!active) this.assertAdminRemains(id);
    this.find(id).active = active;
  }

  private find(id: string): MemberDetails {
    const member = this.members.find((candidate) => candidate.id === id);
    if (!member) throw new AppError('member_not_found');
    return member;
  }

  private assertAdminRemains(leaving: string): void {
    if (!this.members.some((m) => m.is_admin && m.active && m.id !== leaving)) {
      throw new AppError('last_admin');
    }
  }
}
