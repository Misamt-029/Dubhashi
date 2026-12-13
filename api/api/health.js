import { key, send } from './_sarvam.js';

// Tells the app whether live voice is available (a key is set on the server).
export default function health(req, res) {
  send(res, 200, { live: Boolean(key()) });
}
