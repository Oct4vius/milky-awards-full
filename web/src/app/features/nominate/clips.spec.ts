import { AppError } from '../../data/app-error';
import { anEdition, HOUR } from '../../data/fakes/fake-editions';
import { aClip, aStep, FakeNominations } from '../../data/fakes/fake-nominations';
import { aFile, videosLast } from '../../testing/fake-video';
import { openPage } from '../../testing/render-screen';

const edition = () =>
  anEdition({
    stage: 'nominations',
    nominations_close_at: new Date(Date.now() + 48 * HOUR).toISOString(),
  });

function oneCategory(clips: Parameters<typeof aClip>[0][] = [], step = {}) {
  const nominations = new FakeNominations([
    aStep({ category_id: 'g', title: 'Grito más duro', kind: 'moment', ...step }),
  ]);
  nominations.clips = clips.map((clip) => aClip({ category_id: 'g', ...clip }));
  return nominations;
}

async function open(nominations: FakeNominations) {
  const tools = await openPage('/nominar', { nominations, edition: edition() });
  return {
    ...tools,
    async pick(file: File) {
      const input = tools.page.querySelector<HTMLInputElement>('input[type=file]')!;
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await tools.settle();
    },
  };
}

describe('Clips of a category', () => {
  beforeEach(() => videosLast(10));
  afterEach(() => vi.restoreAllMocks());

  it('nominates an approved clip', async () => {
    const nominations = oneCategory([{ id: 'susto', title: 'El susto' }, { title: 'Las tres' }]);
    const { fill, has } = await open(nominations);
    expect(has('Todavía no has escogido un clip aquí.')).toBe(true);
    await fill('El susto', true);
    expect(nominations.steps[0].chosen_ids).toEqual(['susto']);
    expect(has('Nominaste «El susto».')).toBe(true);
  });

  it('plays one at a time', async () => {
    const nominations = oneCategory([{ title: 'El susto' }, { title: 'Las tres' }]);
    const { page, press } = await open(nominations);
    await press('Ver El susto');
    await press('Ver Las tres');
    expect(page.querySelectorAll('iframe')).toHaveLength(1);
    expect(page.querySelector('iframe')?.title).toBe('Las tres');
  });

  it('sends a YouTube link, warning that admins see who did', async () => {
    const nominations = oneCategory();
    const { press, fill, has } = await open(nominations);
    expect(has('Nadie ha mandado un clip aquí')).toBe(true);
    await press('Mandar un clip');
    expect(has('Los admins verán que lo mandaste tú')).toBe(true);
    await fill('Título', 'El susto');
    await fill('Enlace de YouTube', true);
    await fill('Pega el enlace', 'https://youtu.be/dQw4w9WgXcQ');
    await press('Mandar');
    expect(has('Nominaste «El susto».')).toBe(true);
    expect(has('Falta que un admin lo mire')).toBe(true);
    expect(has('Título')).toBe(false);
  });

  it('sends a file', async () => {
    const nominations = oneCategory();
    const { press, fill, pick, has } = await open(nominations);
    await press('Mandar un clip');
    expect(has('MP4 o WEBM, hasta 20 MB y 45 segundos')).toBe(true);
    await fill('Título', 'El susto');
    await pick(aFile('susto.mp4', 'video/mp4'));
    await press('Mandar');
    expect(nominations.requests).toEqual(['send susto.mp4']);
    expect(has('Nominaste «El susto».')).toBe(true);
  });

  it('refuses a file before sending it and says what to do', async () => {
    const nominations = oneCategory();
    const { press, fill, pick, has } = await open(nominations);
    await press('Mandar un clip');
    await fill('Título', 'El susto');
    await pick(aFile('IMG_1.MOV', 'video/quicktime'));
    expect(has('Pásalo a MP4')).toBe(true);
    await press('Mandar');
    expect(nominations.requests).toEqual([]);
  });

  it('asks for the video if there is none', async () => {
    const nominations = oneCategory();
    const { press, fill, has } = await open(nominations);
    await press('Mandar un clip');
    await fill('Título', 'El susto');
    await press('Mandar');
    expect(has('Falta el video')).toBe(true);
    expect(nominations.requests).toEqual([]);
  });

  it('shows how much is uploaded and does not send it twice', async () => {
    const nominations = oneCategory();
    let arrive = () => {};
    nominations.delay = new Promise((resolve) => (arrive = resolve));
    const { press, fill, pick, has, button } = await open(nominations);
    await press('Mandar un clip');
    await fill('Título', 'El susto');
    await pick(aFile('susto.mp4', 'video/mp4'));
    await press('Mandar');
    expect(has('Subiendo… 50 %')).toBe(true);
    expect(button('Mandar').disabled).toBe(true);
    arrive();
    await vi.waitFor(() => expect(nominations.steps[0].chosen_names).toEqual(['El susto']));
    expect(nominations.requests).toHaveLength(1);
  });

  it('asks to wait, and finishes even if one goes to another category', async () => {
    const nominations = oneCategory();
    nominations.steps.push(aStep({ title: 'Otra' }));
    let arrive = () => {};
    nominations.delay = new Promise((resolve) => (arrive = resolve));
    const { press, fill, pick, has, follow } = await open(nominations);
    await press('Mandar un clip');
    await fill('Título', 'El susto');
    await pick(aFile('susto.mp4', 'video/mp4'));
    await press('Mandar');
    expect(has('No te vayas hasta que termine')).toBe(true);
    await follow('Siguiente');
    arrive();
    await vi.waitFor(() => expect(has('El susto')).toBe(true)); // in the list of all of them
  });

  it('keeps what was written and the previous choice when it fails', async () => {
    const nominations = oneCategory([{ id: 'x', title: 'Las tres' }], {
      chosen_ids: ['x'],
      chosen_names: ['Las tres'],
    });
    const { page, press, fill, pick, has } = await open(nominations);
    nominations.failure = new AppError('network');
    await press('Mandar un clip');
    await fill('Título', 'El susto');
    await pick(aFile('susto.mp4', 'video/mp4'));
    await press('Mandar');
    expect(has('No hay conexión')).toBe(true);
    expect(page.querySelector<HTMLInputElement>('form input')?.value).toBe('El susto');
    expect(has('Nominaste «Las tres».')).toBe(true);
  });

  it('sends several, and nominates them while there is room', async () => {
    const nominations = oneCategory();
    const { press, fill, has } = await open(nominations);
    const sendLink = async (title: string) => {
      await fill('Título', title);
      await fill('Enlace de YouTube', true);
      await fill('Pega el enlace', 'https://youtu.be/dQw4w9WgXcQ');
      await press('Mandar');
    };
    await press('Mandar un clip');
    expect(has('No listado')).toBe(true);
    expect(has('Queda nominado al mandarlo')).toBe(true);
    await sendLink('El susto');
    await press('Mandar otro clip');
    await sendLink('Las tres');
    expect(has('Nominaste «El susto» y «Las tres».')).toBe(true);
    for (const title of ['Tercero', 'Cuarto', 'Quinto']) {
      await press('Mandar otro clip');
      expect(has('no queda nominado')).toBe(title === 'Quinto');
      await sendLink(title);
    }
    expect(nominations.clips).toHaveLength(5);
    expect(nominations.steps[0].chosen_names).not.toContain('Quinto');
  });

  it('takes back a clip of mine after confirming, only while it waits', async () => {
    const nominations = oneCategory(
      [
        { id: 'w', title: 'Esperando', mine: true, status: 'pending' },
        { title: 'Aprobado', mine: true },
        { title: 'De otro' },
      ],
      { chosen_ids: ['w'], chosen_names: ['Esperando'] },
    );
    const { press, row, has } = await open(nominations);
    expect(has('Quitar', row('Aprobado'))).toBe(false);
    expect(has('Quitar', row('De otro'))).toBe(false);
    await press('Quitar', row('Esperando'));
    expect(nominations.clips).toHaveLength(3);
    await press('Sí, quitar', row('Esperando'));
    expect(nominations.clips).toHaveLength(2);
    expect(has('Esperando')).toBe(false);
    expect(has('Todavía no has escogido un clip aquí.')).toBe(true);
  });

  it('says why a clip could not be taken back', async () => {
    const nominations = oneCategory([{ title: 'Mío', mine: true, status: 'pending' }]);
    const { press, has } = await open(nominations);
    nominations.clips[0].status = 'approved';
    await press('Quitar');
    await press('Sí, quitar');
    expect(has('ya está aprobado')).toBe(true);
    expect(has('Quitar')).toBe(false);
  });

  it('offers no more at the limit, without counting the rejected ones', async () => {
    const mine = { mine: true, status: 'pending' } as const;
    const four = oneCategory([mine, mine, mine, mine, { mine: true, status: 'rejected' }]);
    expect((await open(four)).has('Mandar otro clip')).toBe(true);
  });

  it('says that the limit was reached', async () => {
    const mine = { mine: true, status: 'pending' } as const;
    const { has } = await open(oneCategory([mine, mine, mine, mine, mine]));
    expect(has('Mandar otro clip')).toBe(false);
    expect(has('Ya mandaste 5 clips aquí')).toBe(true);
  });

  it('says that the chosen clip was rejected', async () => {
    const nominations = oneCategory([{ title: 'Mío', mine: true, status: 'rejected' }], {
      gone_names: ['Mío'],
    });
    const { has, page } = await open(nominations);
    expect(has('Un admin rechazó «Mío»')).toBe(true);
    expect(has('Mandar un clip')).toBe(true);
    expect(page.querySelector('app-clip-player')).toBeNull();
  });
});
