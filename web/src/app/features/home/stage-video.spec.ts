import { TestBed } from '@angular/core/testing';
import { ActiveStage } from '../../core/stages';
import { AppError } from '../../data/app-error';
import { FakeStageVideos } from '../../data/fakes/fake-stage-videos';
import { StageVideoReader } from '../../data/stage-videos';
import { StageVideo } from './stage-video';

const CATEGORIES = new Blob(['categories']);
const GALA = new Blob(['gala']);

async function render(stage: ActiveStage, { reducedMotion = false, videos = {} } = {}) {
  const urls = new Map<Blob, string>([
    [CATEGORIES, 'blob:categories'],
    [GALA, 'blob:gala'],
  ]);
  const revoked: string[] = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => urls.get(blob as Blob)!);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => void revoked.push(url));
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }));

  const reader = Object.assign(new FakeStageVideos({ categories: CATEGORIES, gala: GALA }), videos);
  TestBed.configureTestingModule({ providers: [{ provide: StageVideoReader, useValue: reader }] });
  const fixture = TestBed.createComponent(StageVideo);
  const show = async (next: ActiveStage) => {
    fixture.componentRef.setInput('stage', next);
    await fixture.whenStable();
  };
  await show(stage);
  const video = () => (fixture.nativeElement as HTMLElement).querySelector('video');
  return { fixture, revoked, show, video };
}

describe('StageVideo', () => {
  beforeAll(() => {
    // The test browser has neither.
    URL.createObjectURL ??= () => '';
    URL.revokeObjectURL ??= () => undefined;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('plays the clip of its stage over and over, in silence', async () => {
    const video = (await render('categories')).video()!;
    expect(video.src).toContain('blob:categories');
    expect([video.autoplay, video.loop, video.muted]).toEqual([true, true, true]);
  });

  it('changes with the stage and lets go of the previous clip', async () => {
    const { fixture, revoked, show, video } = await render('categories');
    await show('gala');
    expect(video()!.src).toContain('blob:gala');
    expect(revoked).toEqual(['blob:categories']);
    fixture.destroy();
    expect(revoked).toEqual(['blob:categories', 'blob:gala']);
  });

  it('leaves the spot black when a stage has no clip', async () => {
    expect((await render('voting')).video()).toBeNull();
  });

  it('leaves the spot black when the clip does not load', async () => {
    const find = () => Promise.reject(new AppError('network'));
    expect((await render('categories', { videos: { find } })).video()).toBeNull();
  });

  it('shows a still frame to people who ask for less motion', async () => {
    const video = (await render('categories', { reducedMotion: true })).video()!;
    expect(video.autoplay).toBe(false);
    expect(video.src).toContain('blob:categories');
  });
});
