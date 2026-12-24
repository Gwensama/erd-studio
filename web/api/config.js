import { googleClientId, json } from './_lib.js';

export function GET() {
  return json({ clientId: googleClientId() });
}
