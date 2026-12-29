import { Database, Enums, Tables } from './supabase/database.types';

type Functions = Database['public']['Functions'];

export type EditionStage = Enums<'edition_stage'>;
export type Edition = Tables<'editions'>;

/** What members can see of each other. */
export type Member = Pick<
  Functions['claim_membership']['Returns'],
  'id' | 'display_name' | 'avatar_url' | 'is_admin'
>;

export type CategoryRules = Functions['category_rules']['Returns'][number];

type CategoryRow = Functions['list_categories']['Returns'][number];
type NullableInCategory = 'description' | 'kind' | 'suggested_by_name';
/** The generated types do not know which columns of a function can be null. */
export type Category = Omit<CategoryRow, NullableInCategory> & {
  [Column in NullableInCategory]: CategoryRow[Column] | null;
};
