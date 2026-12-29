import { Finalist } from '../../../data/models';
import { ClipLibrary } from '../clip-library';
import { fit, h } from './dom';
import { portrait } from './face';

export const WIDE = 330;
export const TALL = 460;
const DEEP = 230;
const ROOF = 105;
const SLOPE = Math.hypot(ROOF, DEEP / 2);
const LEAN = (Math.atan2(DEEP / 2, ROOF) * 180) / Math.PI;
/** From the floor to the very top. */
export const TOTAL = TALL + ROOF + 42;

const px = (value: number) => `${value}px`;

/** Cow spots for the sides without text. */
function spots(): HTMLElement[] {
  const spot = (style: Partial<CSSStyleDeclaration>) =>
    h('div', { class: 'absolute bg-spot', style });
  return [
    spot({
      left: '-30px',
      top: '40px',
      width: '180px',
      height: '150px',
      borderRadius: '52% 48% 60% 40% / 45% 60% 40% 55%',
    }),
    spot({
      right: '-40px',
      top: '190px',
      width: '170px',
      height: '190px',
      borderRadius: '40% 60% 45% 55% / 60% 45% 55% 40%',
    }),
    spot({
      left: '30px',
      bottom: '-40px',
      width: '140px',
      height: '120px',
      borderRadius: '55% 45% 40% 60%',
    }),
  ];
}

function side(width: number, transform: string, background: string, ...inside: Element[]) {
  return h(
    'div',
    {
      class: 'absolute top-0 overflow-hidden border-7 border-spot backface-hidden',
      style: {
        left: px((WIDE - width) / 2),
        width: px(width),
        height: px(TALL),
        background,
        transform,
      },
    },
    ...inside,
  );
}

function roof(transform: string): HTMLElement {
  return h('div', {
    class: 'absolute left-0 origin-bottom bg-spot',
    style: { width: px(WIDE), height: px(SLOPE), top: px(-SLOPE), transform },
  });
}

function gable(transform: string): HTMLElement {
  return h('div', {
    class: 'absolute',
    style: {
      width: px(DEEP),
      height: px(ROOF),
      left: px((WIDE - DEEP) / 2),
      top: px(-ROOF),
      background: '#2b2722',
      clipPath: 'polygon(0 100%, 50% 0, 100% 100%)',
      transform,
    },
  });
}

/** A milk carton in three dimensions, with a finalist wanted on the front. */
export function carton(
  parent: HTMLElement,
  finalist: Finalist,
  index: number,
  clips: ClipLibrary,
): HTMLElement {
  const name = h('div', {
    class: 'max-w-full text-center font-display leading-none text-balance',
    text: finalist.name,
  });
  const front = side(
    WIDE,
    `translateZ(${DEEP / 2}px)`,
    '#fffdf7',
    h('div', {
      class: 'absolute inset-x-0 top-0 bg-spot text-center font-display text-milk',
      style: { height: '84px', fontSize: '58px', lineHeight: '74px' },
      text: 'Se busca',
    }),
    h(
      'div',
      { class: 'absolute', style: { left: px((WIDE - 14 - 220) / 2), top: '100px' } },
      portrait(finalist, index, clips, 220),
    ),
    h(
      'div',
      {
        class: 'absolute grid place-content-center text-spot',
        style: { left: '12px', top: '330px', width: px(WIDE - 38), height: '110px' },
      },
      name,
    ),
  );
  const box = h(
    'div',
    { class: 'absolute transform-3d', style: { width: px(WIDE), height: px(TALL) } },
    front,
    side(WIDE, `rotateY(180deg) translateZ(${DEEP / 2}px)`, '#fffdf7', ...spots()),
    side(DEEP, `rotateY(90deg) translateZ(${WIDE / 2}px)`, '#ebe4d6', ...spots()),
    side(DEEP, `rotateY(-90deg) translateZ(${WIDE / 2}px)`, '#ebe4d6', ...spots()),
    roof(`translateZ(${DEEP / 2}px) rotateX(${LEAN}deg)`),
    roof(`translateZ(${-DEEP / 2}px) rotateX(${-LEAN}deg)`),
    gable(`rotateY(90deg) translateZ(${WIDE / 2 - 1}px)`),
    gable(`rotateY(-90deg) translateZ(${WIDE / 2 - 1}px)`),
    h('div', {
      class: 'absolute left-0 border-7 border-spot bg-milk',
      style: { width: px(WIDE), height: '46px', top: px(-ROOF - 42) },
    }),
  );
  parent.append(box);
  fit(name, WIDE - 38, 110, 56);
  return box;
}
