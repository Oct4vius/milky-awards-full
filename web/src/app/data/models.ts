import { Database, Enums, Tables } from './supabase/database.types';

type Functions = Database['public']['Functions'];

/** The generated types do not know which columns of a function can be null. */
type Nullable<Row, Columns extends keyof Row> = Omit<Row, Columns> & {
  [Column in Columns]: Row[Column] | null;
};

export type EditionStage = Enums<'edition_stage'>;
export type Edition = Tables<'editions'>;

/** What members can see of each other. */
export type Member = Pick<
  Functions['claim_membership']['Returns'],
  'id' | 'display_name' | 'avatar_url' | 'is_admin' | 'is_owner'
>;

export type CategoryRules = Functions['category_rules']['Returns'][number];

type CategoryRow = Functions['list_categories']['Returns'][number];
export type Category = Nullable<CategoryRow, 'description' | 'kind' | 'suggested_by_name'>;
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

/** How much the edition in progress has inside. */
export type EditionContents = Functions['admin_count_edition']['Returns'][number];

/** What would happen to a category if the stage closed now. */
export type CutLine = Omit<Functions['admin_preview_cut']['Returns'][number], 'outcome'> & {
  outcome: 'in' | 'tied' | 'out';
};

export type NominationRules = Functions['nomination_rules']['Returns'][number];

type NominationRow = Functions['list_nominations']['Returns'][number];
/**
 * A category of the second stage with the people or clips that this member chose. `gone_names` are
 * the ones that an admin took out since then.
 */
export type NominationStep = Nullable<NominationRow, 'description'>;

/** How much of the current stage this member has done. */
export type Progress = Functions['my_progress']['Returns'][number];

/** Someone who can be nominated. */
export type Person = Pick<Member, 'id' | 'display_name' | 'avatar_url'>;

/** Has either a file (`path`) or a YouTube video. */
export type Clip = Nullable<Functions['list_clips']['Returns'][number], 'path' | 'youtube_id'>;
export type ClipToReview = Nullable<
  Functions['admin_list_clips']['Returns'][number],
  'path' | 'youtube_id'
>;

export interface VideoFile {
  file: File;
  seconds: number;
}

export type Finalist = Nullable<
  Functions['list_finalists']['Returns'][number],
  'avatar_url' | 'path' | 'youtube_id'
>;
/** A category of the vote. `finalist_id` is the one that this member voted for. */
export type Ballot = Nullable<
  Functions['list_votes']['Returns'][number],
  'description' | 'finalist_id'
> & { finalists: Finalist[] };

/** How many people voted in every category, out of those who can. */
export type VotingStatus = Functions['admin_voting_status']['Returns'][number];

/** What a category lacks to go on to the vote. */
export type NominationStatus = Functions['admin_nomination_status']['Returns'][number];
