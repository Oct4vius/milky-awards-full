import { Member, MemberDetails, MemberInput } from './models';

export abstract class MembershipClaimer {
  /** Links the signed-in account to its invite. Fails with `not_invited` if there is none. */
  abstract claim(): Promise<Member>;
}

export abstract class MemberAdmin {
  abstract list(): Promise<MemberDetails[]>;
  abstract save(member: MemberInput): Promise<void>;
  abstract setActive(id: string, active: boolean): Promise<void>;
}
