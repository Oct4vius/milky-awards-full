import { TestBed } from '@angular/core/testing';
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
    await store.load();

    // The list is read before the choice is saved, and arrives after it is shown.
    const old = await nominations.list();
    let save = () => {};
    nominations.nominatePerson = () => new Promise((resolve) => (save = resolve));
    const choosing = store.choosePerson('b', luna);
    nominations.list = async () => old;
    await store.load();
    save();
    await choosing;
    expect(store.steps()?.[1].choice).toBe('Luna');
  });
});
