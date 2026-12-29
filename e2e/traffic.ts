import { expect, Page } from '@playwright/test';

export interface Answer {
  /** What was asked for: the function, table or file. */
  source: string;
  body: string;
}

/** Everything the servers tell a page from now on, whether or not it ends up on screen. */
export function listen(page: Page): () => Promise<Answer[]> {
  const answers: Promise<Answer>[] = [];
  page.on('response', (response) => {
    const { pathname } = new URL(response.url());
    if (!/^\/(rest|storage)\//.test(pathname)) return;
    const headers = JSON.stringify(response.headers());
    const body = response.text().catch(() => ''); // a page that leaves drops some answers
    answers.push(body.then((text) => ({ source: pathname, body: `${headers}\n${text}` })));
  });
  return () => Promise.all(answers);
}

/** Lists of people name everyone, and say nothing about what they did. */
const PEOPLE = /\/(members|claim_membership|admin_save_member|admin_list_members)$/;

/** Every way to tell who someone is: their name, their account and their number in the list. */
export function identityOf(heard: Answer[], name: string, account: string): string[] {
  const claim = heard.find(({ source }) => source.endsWith('/claim_membership'))!;
  const id = claim.body.match(/"id"\s*:\s*"([0-9a-f-]{36})"/)![1];
  return [name, account, id];
}

/** No answer, apart from the lists of people, may tell who they are. */
export function expectSilenceAbout(identity: string[], heard: Answer[]) {
  const others = heard.filter(({ source }) => !PEOPLE.test(source));
  expect(others.length).toBeGreaterThan(0);
  for (const mark of identity) {
    const telling = others.filter(({ body }) => body.includes(mark));
    expect(telling.map(({ source }) => source)).toEqual([]);
  }
}
