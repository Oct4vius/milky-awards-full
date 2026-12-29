import { Database, Enums, Tables } from './supabase/database.types';

type Functions = Database['public']['Functions'];

export type EditionStage = Enums<'edition_stage'>;
export type Edition = Tables<'editions'>;

/** What members can see of each other. */
export type Member = Pick<
  Functions['claim_membership']['Returns'],
  'id' | 'display_name' | 'avatar_url' | 'is_admin' | 'is_owner'
>;

export type CategoryRules = Functions['category_rules']['Returns'][number];

type CategoryRow = Functions['list_categories']['Returns'][number];
type NullableInCategory = 'description' | 'kind' | 'suggested_by_name';
/** The generated types do not know which columns of a function can be null. */
export type Category = Omit<CategoryRow, NullableInCategory> & {
  [Column in NullableInCategory]: CategoryRow[Column] | null;
};
export type CategoryKind = Enums<'category_kind'>;

/** Decision of an admin about a suggestion. Approving can correct its title. */
export type ReviewDecision =
  { approve: true; title: string; kind: CategoryKind } | { approve: false };

/** Everything an admin sees about someone in the guest list. */
export type MemberDetails = Functions['admin_list_members']['Returns'][number];

export interface MemberInput {
  /** Null to invite someone new. */
  id: string | null;
  displayName: string;
  discordUsername: string;
  isAdmin: boolean;
}

/** What would happen to a category if the stage closed now. */
/** How much the edition in progress has inside. */
export type EditionContents = Functions['admin_count_edition']['Returns'][number];

export type CutLine = Omit<Functions['admin_preview_cut']['Returns'][number], 'outcome'> & {
  outcome: 'in' | 'tied' | 'out';
};
