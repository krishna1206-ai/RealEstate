import { reportError } from './api';
import { whatsappUs } from './contact';
import { ask, notify } from './notify';
import { Sent } from './store';

/**
 * Sends a form to the server and tells the user what happened. When the server cannot be reached the form
 * is kept in the outbox, and the user can send the same text on WhatsApp instead of waiting.
 */
export async function deliver(send: () => Promise<Sent>, ok: [string, string], whatsapp: string, onOk?: () => void) {
  try {
    if ((await send()) === 'sent') return notify(ok[0], ok[1], onOk);
    ask('Saved on this phone', 'We could not send this to our team just now, so the app will send it automatically later. You can also send it on WhatsApp now.', 'Send on WhatsApp', () => whatsappUs(whatsapp));
  } catch (e) {
    reportError('send form', e instanceof Error ? e.message : String(e));
    notify('Could not send', e instanceof Error ? e.message : 'Please try again.');
  }
}
