import { Injectable } from '@angular/core';
import { AppError } from '../app-error';
import { Award, GalaPosition, GalaPresenter, GalaProgram, GalaVideo } from '../gala';
import { CategoryKind, Finalist } from '../models';

const PEOPLE = ['Fulano', 'Mengana de los Palotes', 'Tía Ángela', 'Zutano'];
/** Two old public videos, so that nothing of the group is needed to practise. */
const CLIPS = { 'Nunca te voy a dejar': 'dQw4w9WgXcQ', 'Los elefantes': 'jNQXAC9IVRw' };

/** Everything that can happen in a gala, with the names of those who win. */
const AWARDS: { title: string; kind?: CategoryKind; winners: string[] }[] = [
  { title: 'El que siempre llega tarde', winners: ['Zutano'] },
  { title: 'Clip del año', kind: 'moment', winners: ['Nunca te voy a dejar'] },
  { title: 'Peor excusa para no jugar', winners: ['Fulano', 'Tía Ángela'] },
  { title: 'El que nunca se queja', winners: [] },
  { title: 'Jugador del año', winners: ['Mengana de los Palotes'] },
];

/** A gala to practise, with made-up awards. It never asks the database for anything. */
@Injectable()
export class RehearsalGala implements GalaProgram, GalaPresenter {
  private readonly all: Award[] = AWARDS.map(({ title, kind = 'person' }, i) => ({
    id: `rehearsal-${i}`,
    title,
    description: null,
    kind,
    finalists: finalists(`rehearsal-${i}`, kind),
    revealedAt: null,
    winners: null,
  }));
  private place: GalaPosition = { award: 0, step: 0 };

  async awards(): Promise<Award[]> {
    return structuredClone(this.all);
  }

  async videos(): Promise<GalaVideo[]> {
    return [
      { stage: 'gala', youtubeId: 'jNQXAC9IVRw' },
      { stage: 'voting', youtubeId: 'jNQXAC9IVRw' },
    ];
  }

  async position(): Promise<GalaPosition> {
    return this.place;
  }

  async reveal(id: string): Promise<Finalist[]> {
    const turn = this.all.findIndex((award) => award.id === id);
    const award = this.all[turn];
    if (!award || this.all.slice(0, turn).some(({ winners }) => !winners)) {
      throw new AppError('not_this_award');
    }
    award.winners ??= award.finalists.filter(({ name }) => AWARDS[turn].winners.includes(name));
    award.revealedAt ??= new Date().toISOString();
    return structuredClone(award.winners);
  }

  async save(position: GalaPosition): Promise<void> {
    this.place = position;
  }
}

function finalists(award: string, kind: CategoryKind): Finalist[] {
  const names = kind === 'person' ? PEOPLE.map((name) => [name, null]) : Object.entries(CLIPS);
  return names.map(([name, youtube_id]) => ({
    id: `${award}-${name}`,
    category_id: award,
    name: name!,
    avatar_url: null,
    path: null,
    youtube_id,
    mine: false,
  }));
}
