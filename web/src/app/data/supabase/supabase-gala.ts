import { inject, Injectable } from '@angular/core';
import {
  Award,
  GalaAdmin,
  GalaPosition,
  GalaPresenter,
  GalaProgram,
  GalaVideo,
  Winner,
  WinnersOfYear,
  WinnersReader,
} from '../gala';
import { Finalist } from '../models';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

@Injectable()
export class SupabaseGala implements GalaProgram, GalaPresenter, GalaAdmin {
  private readonly supabase = inject(SUPABASE);
  /** To give the winners back with their name and photo: the database answers with ids. */
  private finalists: Finalist[] = [];

  async awards(): Promise<Award[]> {
    const [awards, finalists] = await Promise.all([
      unwrap(this.supabase.rpc('admin_gala')),
      unwrap(this.supabase.rpc('list_finalists')) as Promise<Finalist[]>,
    ]);
    this.finalists = finalists;
    return awards.map((award) => ({
      id: award.category_id,
      title: award.title,
      description: award.description,
      kind: award.kind,
      finalists: finalists.filter(({ category_id }) => category_id === award.category_id),
      revealedAt: award.revealed_at,
      winners: award.winner_ids && this.named(award.winner_ids),
    }));
  }

  async videos(): Promise<GalaVideo[]> {
    const videos = await unwrap(this.supabase.rpc('admin_gala_videos'));
    return videos.map(({ stage, youtube_id }) => ({ stage, youtubeId: youtube_id }));
  }

  position(): Promise<GalaPosition | null> {
    return unwrap(this.supabase.rpc('admin_gala_state').maybeSingle());
  }

  async reveal(award: string): Promise<Finalist[]> {
    return this.named(await unwrap(this.supabase.rpc('reveal_winner', { p_category: award })));
  }

  async save({ award, step }: GalaPosition): Promise<void> {
    await unwrap(this.supabase.rpc('admin_save_gala_step', { p_award: award, p_step: step }));
  }

  async order(awards: string[]): Promise<void> {
    await unwrap(this.supabase.rpc('admin_order_awards', { p_categories: awards }));
  }

  async start(): Promise<void> {
    await unwrap(this.supabase.rpc('admin_start_gala'));
  }

  async finish(): Promise<void> {
    await unwrap(this.supabase.rpc('admin_finish_gala'));
  }

  private named(ids: string[]): Finalist[] {
    return this.finalists.filter(({ id }) => ids.includes(id));
  }
}

@Injectable()
export class SupabaseWinners implements WinnersReader {
  private readonly supabase = inject(SUPABASE);

  async list(): Promise<WinnersOfYear[]> {
    const rows = await unwrap(this.supabase.rpc('list_winners'));
    const years: WinnersOfYear[] = [];
    for (const { year, category_id, title, kind, ...winner } of rows) {
      if (years.at(-1)?.year !== year) years.push({ year, awards: [] });
      const { awards } = years.at(-1)!;
      if (awards.at(-1)?.id !== category_id) {
        awards.push({ id: category_id, title, kind, winners: [] });
      }
      // An award that nobody won comes once, without a name.
      if (winner.name) awards.at(-1)!.winners.push(winner as Winner);
    }
    return years;
  }
}
