import { youtubePlayer } from '../../../shared/youtube';
import { Finalist } from '../../../data/models';
import { ClipLibrary } from '../clip-library';
import { h } from './dom';
import { TimelineScene } from './timeline-scene';

const PATIENCE = 8000; // ms for a video to start
const YOUTUBE = 'https://www.youtube-nocookie.com';
const PLAYING = 1;
const ENDED = 0;

type Clip = Pick<Finalist, 'path' | 'youtube_id'> & { name?: string };

/** A step where a clip plays over the scene. Going on to the next step cuts it. */
export function clipStep(scene: TimelineScene, clip: Clip): void {
  scene.overlay(() => showClip(scene.root, clip, scene.backstage.clips));
}

/** Plays a clip as big as it fits, with its title. Returns how to take it away. */
function showClip(root: HTMLElement, clip: Clip, clips: ClipLibrary): () => void {
  const box = clip.name
    ? { left: '160px', top: '24px', width: '1600px', height: '900px' }
    : { left: '0', top: '0', width: '1920px', height: '1080px' };
  const screen = h('div', { class: 'absolute overflow-hidden', style: box });
  // Under the video, never over it: YouTube may be playing even if it does not say so.
  const failure = h('p', {
    class: 'absolute inset-x-0 bottom-3 text-center font-semibold leading-none text-snout',
    style: { fontSize: '38px' },
    text: 'Este no quiso salir. Dale a la flecha para seguir.',
  });
  failure.hidden = true;
  const title = h('p', {
    class: 'absolute inset-x-20 truncate text-center font-display leading-tight',
    style: { top: '940px', fontSize: '64px' },
    text: clip.name ?? '',
  });
  const layer = h('div', { class: 'absolute inset-0 bg-spot text-milk' }, screen, title, failure);
  layer.dataset['clip'] = '';
  root.append(layer);

  const failed = () => (failure.hidden = false);
  const slow = setTimeout(failed, PATIENCE);
  const started = () => {
    clearTimeout(slow);
    failure.hidden = true;
  };

  const stop = clip.youtube_id
    ? playYoutube(screen, clip.youtube_id, started, failed)
    : playFile(screen, clip.path, clips, started, failed);
  return () => {
    clearTimeout(slow);
    stop();
    layer.remove();
  };
}

function playFile(
  screen: HTMLElement,
  path: string | null,
  clips: ClipLibrary,
  started: () => void,
  failed: () => void,
): () => void {
  if (!path) {
    failed();
    return () => undefined;
  }
  const video = h('video', { class: 'size-full object-contain' }) as HTMLVideoElement;
  let stopped = false;
  video.playsInline = true;
  video.onplaying = started;
  screen.append(video);
  clips
    .file(path)
    .then((url) => {
      if (stopped) return;
      video.src = url;
      return video.play();
    })
    .catch(() => stopped || failed());
  return () => {
    stopped = true;
    video.pause();
  };
}

/** YouTube says how it goes with messages, once somebody listens. */
function playYoutube(
  screen: HTMLElement,
  id: string,
  started: () => void,
  failed: () => void,
): () => void {
  const url = youtubePlayer(id, '&controls=0&playsinline=1&enablejsapi=1');
  if (!url) {
    failed();
    return () => undefined;
  }
  const frame = h('iframe', { class: 'size-full' }) as HTMLIFrameElement;
  frame.allow = 'autoplay; encrypted-media';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.title = 'YouTube';
  frame.src = url;
  frame.onload = () =>
    frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id }), YOUTUBE);
  // The shield keeps the keyboard here: a click inside the video would take it away.
  screen.append(frame, h('div', { class: 'absolute inset-0' }));

  const listen = ({ origin, source, data }: MessageEvent) => {
    if (origin !== YOUTUBE || source !== frame.contentWindow) return;
    const { event, info } = parse(data);
    if (event === 'onError') failed();
    const state = info?.playerState;
    if (state === PLAYING) started();
    if (state === ENDED) frame.style.visibility = 'hidden'; // or it suggests other videos
  };
  addEventListener('message', listen);
  return () => removeEventListener('message', listen);
}

function parse(data: unknown): { event?: string; info?: { playerState?: number } | null } {
  try {
    return JSON.parse(String(data)) ?? {};
  } catch {
    return {};
  }
}
