import { json } from './_lib.js';

export function GET() {
  return json({ clientId: process.env.GOOGLE_CLIENT_ID || '' });
}
