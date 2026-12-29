import { Member } from './models';

export abstract class MembershipClaimer {
  /** Links the signed-in account to its invite. Fails with `not_invited` if there is none. */
  abstract claim(): Promise<Member>;
}
