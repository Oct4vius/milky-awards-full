import { AppError } from '../app-error';
import { ClipAdmin, ClipReader, ClipSubmitter } from '../clips';
import {
  Clip,
  ClipToReview,
  NominationRules,
  NominationStep,
  Person,
  Progress,
  VideoFile,
} from '../models';
import { NominationReader, Nominator, ProgressReader } from '../nominations';
import { PersonReader } from '../people';
import { FULANO } from './fake-members';

const CLIPS_PER_CATEGORY = 5;
const NOMINATIONS_PER_CATEGORY = 4;
let created = 0;

export function aStep(changes: Partial<NominationStep> = {}): NominationStep {
  created++;
  return {
    category_id: `step-${created}`,
    title: `Categoría ${created}`,
    description: null,
    kind: 'person',
    chosen_ids: [],
    chosen_names: [],
    gone_names: [],
    ...changes,
  };
}

export function aPerson(display_name: string): Person {
  return { id: `person-${display_name}`, display_name, avatar_url: null };
}

/** A clip as the database keeps it: what each screen gets is a part of it. */
export type FakeClip = Clip & ClipToReview & { category_id: string };

export function aClip(changes: Partial<FakeClip> = {}): FakeClip {
  created++;
  return {
    id: `clip-${created}`,
    category_id: '',
    category_title: 'Clip del año',
    title: `Clip ${created}`,
    path: null,
    youtube_id: 'dQw4w9WgXcQ',
    status: 'approved',
    mine: false,
    author_name: 'Luna',
    ...changes,
  };
}

/** The second stage, as seen by Fulano. */
export class FakeNominations
  implements
    NominationReader,
    Nominator,
    ProgressReader,
    PersonReader,
    ClipReader,
    ClipSubmitter,
    ClipAdmin
{
  people: Person[] = [FULANO, aPerson('Luna'), aPerson('Mengana')];
  clips: FakeClip[] = [];
  /** Every request to change something, in order. */
  readonly requests: string[] = [];
  /** When set, every change fails with it. */
  failure: AppError | null = null;
  /** When set, changes wait for it. */
  delay: Promise<void> | null = null;

  constructor(public steps: NominationStep[] = []) {}

  async list(): Promise<NominationStep[]> {
    return structuredClone(this.steps);
  }

  async rules(): Promise<NominationRules> {
    return {
      finalists: 4,
      min_candidates: 2,
      clip_types: ['video/mp4', 'video/webm'],
      clip_max_bytes: 20 * 1024 * 1024,
      clip_max_seconds: 45,
      clip_title_min: 3,
      clip_title_max: 80,
      clips_per_category: CLIPS_PER_CATEGORY,
      nominations_per_category: NOMINATIONS_PER_CATEGORY,
    };
  }

  async mine(): Promise<Progress | null> {
    if (this.steps.length === 0) return null;
    const done = this.steps.filter((step) => step.chosen_ids.length).length;
    return { done, total: this.steps.length };
  }

  async everyone(): Promise<Person[]> {
    return structuredClone(this.people);
  }

  async nominatePerson(category: string, person: string): Promise<void> {
    await this.request(`nominate ${person}`);
    if (person === FULANO.id) throw new AppError('self_nomination');
    const found = this.people.find(({ id }) => id === person);
    if (!found) throw new AppError('person_not_found');
    this.choose(category, person, found.display_name);
  }

  async nominateNewPerson(category: string, name: string): Promise<string> {
    await this.request(`add ${name}`);
    const key = name.trim().toLowerCase();
    if (this.people.some((person) => person.display_name.toLowerCase() === key)) {
      throw new AppError('person_exists');
    }
    const person = aPerson(name.trim());
    this.people.push(person);
    this.choose(category, person.id, person.display_name);
    return person.id;
  }

  async nominateClip(category: string, clip: string): Promise<void> {
    await this.request(`nominate ${clip}`);
    const found = this.clips.find(({ id }) => id === clip);
    if (!found || (found.status !== 'approved' && !(found.mine && found.status === 'pending'))) {
      throw new AppError('clip_not_found');
    }
    this.choose(category, clip, found.title);
  }

  async remove(category: string, candidate: string): Promise<void> {
    await this.request(`remove ${candidate}`);
    this.forget(this.step(category), candidate);
  }

  async inCategory(category: string): Promise<Clip[]> {
    return structuredClone(
      this.clips.filter(
        (clip) => clip.category_id === category && (clip.mine || clip.status === 'approved'),
      ),
    );
  }

  async url(path: string): Promise<string> {
    this.requests.push(`watch ${path}`);
    return `https://files.test/${path}`;
  }

  async submitFile(
    category: string,
    title: string,
    { file }: VideoFile,
    progress: (part: number) => void,
  ): Promise<void> {
    progress(0.5);
    await this.request(`send ${file.name}`);
    this.submit(category, { title, path: file.name, youtube_id: null });
  }

  async submitLink(category: string, title: string, url: string): Promise<void> {
    await this.request(`send ${url}`);
    if (!url.includes('youtu')) throw new AppError('invalid_link');
    this.submit(category, { title });
  }

  async withdraw({ id }: Clip): Promise<void> {
    await this.request(`withdraw ${id}`);
    const clip = this.clips.find((candidate) => candidate.id === id && candidate.mine);
    if (clip?.status === 'approved') throw new AppError('clip_already_approved');
    if (clip?.status !== 'pending') throw new AppError('clip_not_found');
    this.clips.splice(this.clips.indexOf(clip), 1);
    for (const step of this.steps) this.forget(step, id);
  }

  async toReview(): Promise<ClipToReview[]> {
    return structuredClone(this.clips.filter((clip) => clip.status !== 'rejected'));
  }

  async review({ id }: ClipToReview, approve: boolean): Promise<void> {
    await this.request(`${approve ? 'approve' : 'reject'} ${id}`);
    const clip = this.clips.find(
      (candidate) => candidate.id === id && candidate.status !== 'rejected',
    );
    if (!clip) throw new AppError('clip_not_found');
    clip.status = approve ? 'approved' : 'rejected';
  }

  private submit(category: string, changes: Partial<FakeClip>): void {
    const mine = this.clips.filter(
      (clip) => clip.mine && clip.category_id === category && clip.status !== 'rejected',
    );
    if (mine.length >= CLIPS_PER_CATEGORY) throw new AppError('too_many_clips');
    const clip = aClip({ ...changes, category_id: category, mine: true, status: 'pending' });
    this.clips.push(clip);
    if (this.step(category).chosen_ids.length < NOMINATIONS_PER_CATEGORY) {
      this.choose(category, clip.id, clip.title);
    }
  }

  private step(category: string): NominationStep {
    const step = this.steps.find(({ category_id }) => category_id === category);
    if (!step) throw new AppError('category_not_found');
    return step;
  }

  private choose(category: string, id: string, name: string): void {
    const step = this.step(category);
    step.gone_names = [];
    if (step.chosen_ids.includes(id)) return;
    if (step.chosen_ids.length >= NOMINATIONS_PER_CATEGORY) {
      throw new AppError('too_many_nominations');
    }
    step.chosen_ids.push(id);
    step.chosen_names.push(name);
  }

  private forget(step: NominationStep, id: string): void {
    const at = step.chosen_ids.indexOf(id);
    if (at < 0) return;
    step.chosen_ids.splice(at, 1);
    step.chosen_names.splice(at, 1);
  }

  private async request(name: string): Promise<void> {
    this.requests.push(name);
    await this.delay;
    if (this.failure) throw this.failure;
  }
}
