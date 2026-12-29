import { inject, Injectable } from '@angular/core';
import { VotingCloser } from '../editions';
import { Ballot, Finalist, VotingStatus } from '../models';
import { BallotReader, Voter } from '../votes';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

@Injectable()
export class SupabaseVotes implements BallotReader, Voter {
  private readonly supabase = inject(SUPABASE);

  async list(): Promise<Ballot[]> {
    const [votes, finalists] = await Promise.all([
      unwrap(this.supabase.rpc('list_votes')),
      unwrap(this.supabase.rpc('list_finalists')) as Promise<Finalist[]>,
    ]);
    return votes.map((vote) => ({
      ...vote,
      finalists: finalists.filter(({ category_id }) => category_id === vote.category_id),
    }));
  }

  async vote(finalist: string): Promise<void> {
    await unwrap(this.supabase.rpc('cast_vote', { p_finalist: finalist }));
  }
}

@Injectable()
export class SupabaseVotingCloser implements VotingCloser {
  private readonly supabase = inject(SUPABASE);

  status(): Promise<VotingStatus> {
    return unwrap(this.supabase.rpc('admin_voting_status').single());
  }

  async close(): Promise<void> {
    await unwrap(this.supabase.rpc('admin_close_voting'));
  }
}
