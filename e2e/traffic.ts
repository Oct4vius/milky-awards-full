import { Page } from '@playwright/test';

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
