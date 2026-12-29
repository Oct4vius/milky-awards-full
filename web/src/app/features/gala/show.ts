import { computed, signal } from '@angular/core';
import { errorMessage } from '../../core/error-messages';
import { Award, GalaPosition, GalaPresenter } from '../../data/gala';
import { Finalist } from '../../data/models';
import { Act } from './running-order';

/** What the public sees of an act. It only draws: the show says when. */
export interface Scene {
  /** Whether an animation is on its way. */
  readonly running: boolean;
  /** Goes from the step before to this one. */
  play(step: number): void;
  /** Jumps to the end of a step. */
  settle(step: number): void;
  /** Ends the animation at once. */
  finish(): void;
  /** Adds the last step of an award, once its winners are known. */
  addReveal?(winners: Finalist[]): void;
  destroy(): void;
}

/** Takes the presenter through the night, one press at a time. Knows nothing about animations. */
export class Show {
  private readonly place = signal({ act: 0, step: 0 });
  private readonly _waiting = signal(false);
  private readonly _error = signal<string | null>(null);

  /** The winner is on its way: the drums go on. */
  readonly waiting = this._waiting.asReadonly();
  /** Why the winner did not arrive. The next press asks again. */
  readonly error = this._error.asReadonly();
  readonly ended = computed(() => {
    const { act, step } = this.place();
    return act === this.acts.length - 1 && step === this.acts[act].steps - 1;
  });
  /** The award on stage. */
  readonly award = computed(() => this.acts[this.place().act].data);
  /** The next award to present. */
  readonly upNext = computed<Award | undefined>(
    () => this.acts.slice(this.place().act + 1).find(({ data }) => data)?.data,
  );

  private scene: Scene | null = null;
  private readonly winners = new Map<string, Finalist[]>();
  private closed = false;
  private unsaved: GalaPosition | null = null;
  private saving = false;

  constructor(
    private readonly acts: Act[],
    private readonly open: (act: Act, winners: ReadonlyMap<string, Finalist[]>) => Scene,
    private readonly presenter: GalaPresenter,
  ) {
    for (const { data } of acts) if (data?.winners) this.winners.set(data.id, data.winners);
  }

  /** Starts, or goes on where it was. */
  resume({ award, step }: GalaPosition): void {
    const ofAward = this.acts.filter((act) => act.award === award);
    const act = ofAward.find(({ first, steps }) => step < first + steps) ?? ofAward.at(-1);
    if (!act || (award === 0 && step === 0)) {
      this.enter(0);
      this.scene!.play(0);
      return;
    }
    this.enter(this.acts.indexOf(act));
    const last = act.data && !this.winners.has(act.data.id) ? act.steps - 2 : act.steps - 1;
    this.settle(Math.min(step - act.first, last));
  }

  async next(): Promise<void> {
    if (this._waiting() || this.closed) return;
    if (this.scene!.running) return this.scene!.finish();

    const { act, step } = this.place();
    const { data, steps } = this.acts[act];
    if (step === steps - 1) {
      if (act === this.acts.length - 1) return;
      this.enter(act + 1);
      this.play(0);
      return;
    }
    if (data && step === steps - 2 && !(await this.reveal(data))) return;
    this.play(step + 1);
  }

  back(): void {
    if (this._waiting() || this.closed) return;
    this._error.set(null);
    const { act, step } = this.place();
    if (step > 0) {
      this.settle(step - 1);
    } else if (act > 0) {
      this.enter(act - 1);
      this.settle(this.acts[act - 1].steps - 1);
    }
  }

  destroy(): void {
    this.closed = true;
    this.scene?.destroy();
  }

  private enter(index: number): void {
    this.scene?.destroy();
    const act = this.acts[index];
    this.scene = this.open(act, this.winners);
    this.place.set({ act: index, step: 0 });
    const winners = act.data && this.winners.get(act.data.id);
    if (winners) this.scene.addReveal?.(winners);
  }

  private play(step: number): void {
    this.move(step);
    this.scene!.play(step);
  }

  private settle(step: number): void {
    this.move(step);
    this.scene!.settle(step);
  }

  /** Resolves to whether the winners are known and the scene is ready to show them. */
  private async reveal(award: Award): Promise<boolean> {
    if (this.winners.has(award.id)) return true;
    this._waiting.set(true);
    this._error.set(null);
    try {
      const winners = await this.presenter.reveal(award.id);
      if (this.closed) return false;
      this.winners.set(award.id, winners);
      this.scene!.addReveal?.(winners);
      return true;
    } catch (error) {
      this._error.set(errorMessage(error));
      return false;
    } finally {
      this._waiting.set(false);
    }
  }

  private move(step: number): void {
    this.place.update(({ act }) => ({ act, step }));
    const { award, first } = this.acts[this.place().act];
    this.unsaved = { award, step: first + step };
    void this.save();
  }

  /**
   * One at a time, and only the latest place. If it fails the show goes on: the next step saves
   * again, and losing a place only matters after a reload.
   */
  private async save(): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    while (this.unsaved) {
      const position = this.unsaved;
      this.unsaved = null;
      await this.presenter.save(position).catch(() => undefined);
    }
    this.saving = false;
  }
}
