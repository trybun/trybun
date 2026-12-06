import { expect } from '@playwright/test';

/**
 * The e-mails the E2E environment sends land in Mailpit (§15.1), whose REST API the tests read
 * (#685): a new pattern, approved on #685. The environment publishes it on `localhost:8025`, in CI
 * as locally (`compose.dev.yaml`), like the other services the E2E environment reaches.
 */
const MAILPIT_URL = 'http://localhost:8025';

/** An e-mail as Mailpit stores it: the parts a test checks. */
export interface Email {
  subject: string;
  html: string;
  text: string;
}

interface Summary {
  ID: string;
  Subject: string;
  Created: string;
}

/**
 * The newest e-mail to `to` that arrived after `since`, waiting for it up to `timeout` ms. Use an
 * address no other worker sends to: then the newest e-mail is the test's own, as Keycloak sends an
 * e-mail before it shows the page that says so and the tests of one worker run one after another.
 */
export async function waitForEmail(
  to: string,
  { since, timeout = 15_000 }: { since: Date; timeout?: number },
): Promise<Email> {
  let found: Summary | undefined;
  await expect
    .poll(
      async () => {
        const query = new URLSearchParams({ query: `to:"${to}"` });
        const response = await fetch(`${MAILPIT_URL}/api/v1/search?${query.toString()}`);
        const { messages } = (await response.json()) as { messages: Summary[] };
        found = messages.find((message) => new Date(message.Created) >= since);
        return found !== undefined;
      },
      { message: `an e-mail to ${to} in Mailpit`, timeout },
    )
    .toBe(true);
  const response = await fetch(`${MAILPIT_URL}/api/v1/message/${found?.ID ?? ''}`);
  const message = (await response.json()) as { Subject: string; HTML: string; Text: string };
  return { subject: message.Subject, html: message.HTML, text: message.Text };
}

/** The address of the first link of an e-mail's plain text, e.g. an action link of Keycloak. */
export function firstLink(email: Email): string {
  const link = /https?:\/\/\S+/.exec(email.text)?.[0];
  expect(link, 'a link in the e-mail').toBeDefined();
  return link ?? '';
}
