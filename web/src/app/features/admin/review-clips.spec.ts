import { AppError } from '../../data/app-error';
import { anEdition } from '../../data/fakes/fake-editions';
import { aClip, FakeNominations } from '../../data/fakes/fake-nominations';
import { renderScreen } from '../../testing/render-screen';
import { ReviewClips } from './review-clips';

const edition = anEdition({ stage: 'nominations' });

function withClips() {
  const nominations = new FakeNominations();
  nominations.clips = [
    aClip({ id: 'a', title: 'El susto', status: 'pending', category_title: 'Grito más duro' }),
    aClip({ id: 'b', title: 'La caída', author_name: 'Mengana' }),
  ];
  return nominations;
}

describe('ReviewClips', () => {
  it('approves a clip, saying who sent it and where it goes', async () => {
    const nominations = withClips();
    const { row, press, has } = await renderScreen(ReviewClips, { nominations, edition });
    expect(row('El susto').closest('section')?.textContent).toContain('Por revisar');
    expect(has('Lo mandó Luna', row('El susto'))).toBe(true);
    await press('Aprobar', row('El susto'));
    expect(nominations.clips[0].status).toBe('approved');
    expect(row('El susto').closest('section')?.textContent).toContain('Aprobados');
    expect(has('No queda ninguno por revisar')).toBe(true);
  });

  it('groups them by category', async () => {
    const nominations = new FakeNominations();
    nominations.clips = [
      aClip({ id: 'a', title: 'La caída', category_title: 'Clip del año' }),
      aClip({ id: 'b', title: 'La remontada', category_title: 'Clip del año' }),
      aClip({ id: 'c', title: 'A las tres', category_title: 'Grito más duro' }),
    ];
    const { page } = await renderScreen(ReviewClips, { nominations, edition });
    const lists = [...page.querySelectorAll('ul')].map((list) => [
      list.previousElementSibling?.textContent?.trim(),
      ...[...list.querySelectorAll('h4')].map((title) => title.textContent?.trim()),
    ]);
    expect(lists).toEqual([
      ['Clip del año', 'La caída', 'La remontada'],
      ['Grito más duro', 'A las tres'],
    ]);
  });

  it('rejects after confirming, also what was approved', async () => {
    const nominations = withClips();
    const { row, press, has } = await renderScreen(ReviewClips, { nominations, edition });
    await press('Rechazar', row('La caída'));
    expect(has('no se puede deshacer', row('La caída'))).toBe(true);
    expect(nominations.clips[1].status).toBe('approved');
    await press('Sí, rechazar', row('La caída'));
    expect(nominations.clips[1].status).toBe('rejected');
    expect(has('La caída')).toBe(false);
  });

  it('says why it could not be reviewed', async () => {
    const nominations = withClips();
    const { row, press, has } = await renderScreen(ReviewClips, { nominations, edition });
    nominations.failure = new AppError('clip_not_found');
    await press('Aprobar', row('El susto'));
    expect(has('Ese clip ya no se puede elegir', row('El susto'))).toBe(true);
  });

  it('changes nothing once the vote starts', async () => {
    const { has } = await renderScreen(ReviewClips, {
      nominations: withClips(),
      edition: anEdition({ stage: 'voting' }),
    });
    expect(has('La caída')).toBe(true);
    expect(has('Rechazar')).toBe(false);
    expect(has('Aprobar')).toBe(false);
  });

  it('says that there are none yet', async () => {
    const { has } = await renderScreen(ReviewClips, { edition });
    expect(has('Nadie ha mandado clips todavía')).toBe(true);
  });
});
