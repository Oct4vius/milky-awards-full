import { Finalist } from '../../../data/models';
import { ClipLibrary } from '../clip-library';
import { svg } from './dom';

const MILK = '#fffdf7';
const PATCHES = [
  'M40 62Q70 38 100 58Q104 100 72 112Q44 104 40 62Z',
  'M104 46Q150 42 158 84Q150 118 118 108Q98 84 104 46Z',
  'M78 44Q110 34 128 50Q118 82 98 84Q78 74 78 44Z',
  'M42 58Q100 30 158 58Q160 100 128 104Q100 74 72 104Q40 100 42 58Z',
];

/** For whoever has no photo. Each one has its own patch, and one of them is asleep. */
function cow(index: number): string {
  const kind = index % PATCHES.length;
  const [back, nose] = kind % 2 ? ['#ebe4d6', '#ff9fb6'] : ['#ff9fb6', '#f77f9b'];
  const eye = (x: number) =>
    kind === 3
      ? `<path d="M${x - 13} 88h26" stroke="#000" stroke-width="7" stroke-linecap="round"/>`
      : `<circle cx="${x}" cy="88" r="8"/>`;
  return `<circle cx="100" cy="100" r="100" fill="${back}"/>
    <path d="M44 66Q4 50 14 88Q26 104 48 92ZM156 66Q196 50 186 88Q174 104 152 92Z"/>
    <path d="M60 46Q50 22 62 14Q74 24 78 42ZM140 46Q150 22 138 14Q126 24 122 42Z" fill="${MILK}" stroke="#000" stroke-width="5"/>
    <path d="M42 70Q46 36 100 36Q154 36 158 70Q162 120 142 160Q100 186 58 160Q38 120 42 70Z" fill="${MILK}"/>
    <path d="${PATCHES[kind]}"/>
    <circle cx="74" cy="88" r="17" fill="${MILK}"/><circle cx="126" cy="88" r="17" fill="${MILK}"/>${eye(74)}${eye(126)}
    <ellipse cx="100" cy="142" rx="46" ry="31" fill="${nose}"/>
    <circle cx="82" cy="136" r="6"/><circle cx="118" cy="136" r="6"/>
    <path d="M82 154Q100 166 118 154" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/>`;
}

let created = 0;

/** Someone's photo, or a frame of a clip, in a circle of 200 x 200. A cow until it loads. */
export function face(finalist: Finalist, index: number, clips: ClipLibrary): SVGGElement {
  const group = svg('g');
  group.innerHTML = cow(index); // our own drawing: nothing in it comes from people
  void picture(finalist, clips).then((href) => {
    if (!href) return;
    const id = `face-${created++}`;
    const image = svg('image', {
      href,
      width: 200,
      height: 200,
      preserveAspectRatio: 'xMidYMid slice',
      'clip-path': `url(#${id})`,
    });
    image.addEventListener('load', () => group.replaceChildren(clip, image));
    image.addEventListener('error', () => image.remove());
    const clip = svg('clipPath', { id }, svg('circle', { cx: 100, cy: 100, r: 100 }));
    group.append(clip, image);
  });
  return group;
}

/** The same, as an element of the page. */
export function portrait(finalist: Finalist, index: number, clips: ClipLibrary, size: number) {
  return svg(
    'svg',
    { viewBox: '0 0 200 200', width: size, height: size, class: 'block' },
    face(finalist, index, clips),
  );
}

async function picture(finalist: Finalist, clips: ClipLibrary): Promise<string | null> {
  const { avatar_url, youtube_id, path } = finalist;
  if (avatar_url) return large(avatar_url);
  if (youtube_id) return `https://i.ytimg.com/vi/${youtube_id}/hqdefault.jpg`;
  return path ? clips.still(path) : null;
}

/** Discord gives small photos unless asked. */
function large(url: string): string {
  return url.startsWith('https://cdn.discordapp.com/') ? `${url.split('?')[0]}?size=512` : url;
}
