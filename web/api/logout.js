import { clearCookie, json } from './_lib.js';

export function POST() {
  return json({}, 200, { 'Set-Cookie': clearCookie });
}
