import { googleClientId, json } from './_lib.js';
import { mailer } from './_mail.js';

export function GET() {
  return json({ clientId: googleClientId(), email: mailer.ready() });
}
