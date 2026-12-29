import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ClipPlayer } from './clip-player';

@Component({
  imports: [ClipPlayer],
  template: `<app-clip-player
    title="El susto"
    [youtubeId]="youtubeId()"
    [load]="load"
    [(playing)]="playing"
  />`,
})
class Host {
  readonly youtubeId = signal<string | null>(null);
  readonly playing = signal(false);
  readonly load = vi.fn(async () => 'https://files.test/x');
}

async function setUp(youtubeId: string | null = null) {
  const fixture = TestBed.createComponent(Host);
  const host = fixture.componentInstance;
  host.youtubeId.set(youtubeId);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  return {
    host,
    page,
    settle: () => fixture.whenStable(),
    play: async () => {
      page.querySelector<HTMLButtonElement>('button')!.click();
      await fixture.whenStable();
    },
  };
}

describe('ClipPlayer', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue();
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockReturnValue();
  });

  it('loads nothing until play', async () => {
    const { host, page, play } = await setUp();
    expect(host.load).not.toHaveBeenCalled();
    expect(page.querySelector('video, iframe, img')).toBeNull();
    expect(page.querySelector('button')?.getAttribute('aria-label')).toBe('Ver El susto');
    await play();
    expect(host.load).toHaveBeenCalledOnce();
    expect(page.querySelector('video')?.src).toBe('https://files.test/x');
  });

  it('plays YouTube without its cookies', async () => {
    const { host, page, play } = await setUp('dQw4w9WgXcQ');
    expect(page.querySelector('iframe')).toBeNull();
    await play();
    const iframe = page.querySelector('iframe');
    expect(iframe?.src).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
    expect(iframe?.title).toBe('El susto');
    expect(host.load).not.toHaveBeenCalled();
  });

  it('opens nothing that is not a YouTube id', async () => {
    const { page, play } = await setUp('../../evil?x=');
    await play();
    expect(page.querySelector('iframe')).toBeNull();
    expect(page.textContent).toContain('Ese video no abre');
  });

  it('says so when the file does not open, and tries again', async () => {
    const { host, page, play } = await setUp();
    host.load.mockRejectedValueOnce(new Error('gone'));
    await play();
    expect(page.textContent).toContain('Ese video no abre');
    await play();
    expect(page.querySelector('video')).not.toBeNull();
  });

  it('says so when the browser cannot play it', async () => {
    const { page, play, settle } = await setUp();
    await play();
    page.querySelector('video')!.dispatchEvent(new Event('error'));
    await settle();
    expect(page.textContent).toContain('Ese video no abre');
  });

  it('stops when another one plays', async () => {
    const { host, page, play, settle } = await setUp();
    await play();
    host.playing.set(false);
    await settle();
    expect(page.querySelector('video')).toBeNull();
  });
});
