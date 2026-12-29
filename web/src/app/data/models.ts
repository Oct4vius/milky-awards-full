import { Database, Enums, Tables } from './supabase/database.types';

export type EditionStage = Enums<'edition_stage'>;
export type Edition = Tables<'editions'>;

/** What members can see of each other. */
export type Member = Pick<
  Database['public']['Functions']['claim_membership']['Returns'],
  'id' | 'display_name' | 'avatar_url' | 'is_admin'
>;
