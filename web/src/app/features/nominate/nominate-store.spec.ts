import { TestBed } from '@angular/core/testing';
import { EditionStore } from '../../core/edition-store';
import { AppError } from '../../data/app-error';
import { aPerson, aStep, FakeNominations } from '../../data/fakes/fake-nominations';
import { provideFakeData } from '../../data/fakes/provide-fake-data';
import { NominateStore } from './nominate-store';

describe('NominateStore', () => {
  it('keeps a choice made while the list was on its way', async () => {
    const nominations = new FakeNominations([
      aStep({ category_id: 'a' }),
      aStep({ category_id: 'b' }),
    ]);
    const luna = aPerson('Luna');
    nominations.people.push(luna);
    TestBed.configureTestingModule({
      providers: [provideFakeData({ nominations }), NominateStore],
    });
    const store = TestBed.inject(NominateStore);
    await TestBed.inject(EditionStore).reload();
    await store.choices.load();

    // The list is read before the choice is saved, and arrives after it is shown.
    const old = await nominations.list();
    let save = () => {};
    nominations.nominatePerson = () => new Promise((resolve) => (save = resolve));
    const choosing = store.setPerson('b', luna, true);
    nominations.list = async () => old;
    await store.choices.load();
    save();
    await choosing;
    expect(store.choices.steps()?.[1].chosen_names).toEqual(['Luna']);
  });

  it('undoes only the choice that failed', async () => {
    const nominations = new FakeNominations([aStep({ category_id: 'a' })]);
    TestBed.configureTestingModule({
      providers: [provideFakeData({ nominations }), NominateStore],
    });
    const store = TestBed.inject(NominateStore);
    await TestBed.inject(EditionStore).reload();
    await store.choices.load();
    const [luna, mengana] = nominations.people.slice(1);
    const save = nominations.nominatePerson.bind(nominations);
    nominations.nominatePerson = async (category, person) => {
      if (person === luna.id) throw new AppError('network');
      return save(category, person);
    };
    await Promise.all([store.setPerson('a', luna, true), store.setPerson('a', mengana, true)]);
    expect(store.choices.steps()?.[0].chosen_names).toEqual(['Mengana']);
    expect(store.choices.failure()).toContain('No hay conexión');
  });
});
