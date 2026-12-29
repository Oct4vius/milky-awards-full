import { inject, Injectable } from '@angular/core';
import { NominationCloser } from '../editions';
import { NominationRules, NominationStatus, NominationStep, Person, Progress } from '../models';
import { NominationReader, Nominator, ProgressReader } from '../nominations';
import { PersonReader } from '../people';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

@Injectable()
export class SupabaseNominations implements NominationReader, Nominator, ProgressReader {
  private readonly supabase = inject(SUPABASE);

  async list(): Promise<NominationStep[]> {
    return (await unwrap(this.supabase.rpc('list_nominations'))) as NominationStep[];
  }

  rules(): Promise<NominationRules> {
    return unwrap(this.supabase.rpc('nomination_rules').single());
  }

  async nominatePerson(category: string, person: string): Promise<void> {
    await unwrap(this.supabase.rpc('nominate_person', { p_category: category, p_person: person }));
  }

  nominateNewPerson(category: string, name: string): Promise<string> {
    return unwrap(this.supabase.rpc('nominate_new_person', { p_category: category, p_name: name }));
  }

  async nominateClip(category: string, clip: string): Promise<void> {
    await unwrap(this.supabase.rpc('nominate_clip', { p_category: category, p_clip: clip }));
  }

  async remove(category: string, candidate: string): Promise<void> {
    await unwrap(
      this.supabase.rpc('remove_nomination', { p_category: category, p_candidate: candidate }),
    );
  }

  mine(): Promise<Progress | null> {
    return unwrap(this.supabase.rpc('my_progress').maybeSingle());
  }
}

@Injectable()
export class SupabasePeople implements PersonReader {
  private readonly supabase = inject(SUPABASE);

  everyone(): Promise<Person[]> {
    return unwrap(
      this.supabase
        .from('members')
        .select('id, display_name, avatar_url')
        .eq('active', true)
        .order('display_name'),
    );
  }
}

@Injectable()
export class SupabaseNominationCloser implements NominationCloser {
  private readonly supabase = inject(SUPABASE);

  status(): Promise<NominationStatus[]> {
    return unwrap(this.supabase.rpc('admin_nomination_status'));
  }

  async dropCategory(id: string): Promise<void> {
    await unwrap(this.supabase.rpc('admin_drop_category', { p_category: id }));
  }

  async close(votingClosesAt: Date): Promise<void> {
    await unwrap(
      this.supabase.rpc('admin_close_nominations', {
        p_voting_close_at: votingClosesAt.toISOString(),
      }),
    );
  }
}
