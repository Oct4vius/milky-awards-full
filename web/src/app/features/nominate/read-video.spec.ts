import { FakeNominations } from '../../data/fakes/fake-nominations';
import { NominationRules } from '../../data/models';
import { aFile, videosLast } from '../../testing/fake-video';
import { readVideo } from './read-video';

describe('readVideo', () => {
  let rules: NominationRules;
  beforeEach(async () => {
    rules = await new FakeNominations().rules();
    videosLast(12.5);
  });
  afterEach(() => vi.restoreAllMocks());

  it('measures the video', async () => {
    const file = aFile('a.mp4', 'video/mp4');
    expect(await readVideo(file, rules)).toEqual({ file, seconds: 12.5 });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:video');
  });

  it('refuses the videos of an iPhone', async () => {
    const file = aFile('IMG_1.MOV', 'video/quicktime');
    await expect(readVideo(file, rules)).rejects.toMatchObject({ code: 'clip_format' });
  });

  it('refuses more than 20 MB, but not 20 MB', async () => {
    const limit = 20 * 1024 * 1024;
    await expect(readVideo(aFile('a.mp4', 'video/mp4', limit), rules)).resolves.toBeTruthy();
    await expect(readVideo(aFile('a.mp4', 'video/mp4', limit + 1), rules)).rejects.toMatchObject({
      code: 'clip_too_big',
    });
  });

  it('refuses 46 seconds, but not 45 and a bit, as the database does', async () => {
    const file = aFile('a.webm', 'video/webm');
    videosLast(45.9);
    await expect(readVideo(file, rules)).resolves.toBeTruthy();
    videosLast(46);
    await expect(readVideo(file, rules)).rejects.toMatchObject({ code: 'clip_too_long' });
  });

  it('gives up on a video that the browser never opens', async () => {
    vi.useFakeTimers();
    try {
      videosLast('stuck');
      const reading = readVideo(aFile('a.mp4', 'video/mp4'), rules);
      const refused = expect(reading).rejects.toMatchObject({ code: 'clip_format' });
      await vi.advanceTimersByTimeAsync(20_000);
      await refused;
      expect(URL.revokeObjectURL).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  }, 2000);

  it('refuses what the browser cannot open or measure', async () => {
    const file = aFile('a.mp4', 'video/mp4');
    videosLast(null);
    await expect(readVideo(file, rules)).rejects.toMatchObject({ code: 'clip_format' });
    videosLast(Infinity);
    await expect(readVideo(file, rules)).rejects.toMatchObject({ code: 'clip_format' });
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });
});
