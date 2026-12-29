import { anAward } from '../../data/fakes/fake-gala';
import { aFinalist } from '../../data/fakes/fake-votes';
import { ClipLibrary } from './clip-library';

const aClip = (path: string) => aFinalist(path, { path });
const moment = (...paths: string[]) => anAward({ kind: 'moment', finalists: paths.map(aClip) });

describe('ClipLibrary', () => {
  let asked: string[];
  let released: string[];
  let library: ClipLibrary;

  beforeEach(() => {
    asked = [];
    released = [];
    library = new ClipLibrary(async (path) => {
      asked.push(path);
      if (path === 'lost') throw new Error('gone');
      return `https://files/${path}`;
    });
    vi.stubGlobal('fetch', async (url: string) => new Response(url));
    URL.createObjectURL = vi.fn(() => `blob:${asked.at(-1)}`);
    URL.revokeObjectURL = vi.fn((url: string) => void released.push(url));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('brings the clips of an award once', async () => {
    library.keep([moment('a')]);
    library.keep([moment('a')]);
    expect(await library.file('a')).toBe('blob:a');
    expect(asked).toEqual(['a']);
  });

  it('lets go of the ones that are over', async () => {
    library.keep([moment('a')]);
    await library.file('a');
    library.keep([moment('b')]);
    await library.file('b');
    expect(released).toEqual(['blob:a']);
    library.destroy();
    await Promise.resolve();
    expect(released).toEqual(['blob:a', 'blob:b']);
  });

  it('tries again after a failure', async () => {
    library.keep([moment('lost')]);
    await expect(library.file('lost')).rejects.toThrow();
    await expect(library.file('lost')).rejects.toThrow();
    expect(asked.length).toBeGreaterThan(1);
  });

  it('has nothing to bring for people nor for YouTube', () => {
    library.keep([anAward(), anAward({ kind: 'moment', finalists: [aFinalist('x')] })]);
    expect(asked).toEqual([]);
  });
});
