import { reportError } from './api';
import { notify } from './notify';
import { Sent } from './store';

/**
 * Sends a form to the server. Returns 'sent', or 'queued' when the server could not be reached (the app keeps it and
 * sends it later). On a real error (for example an invalid number) it shows the reason and returns null, so the form stays.
 * Screens show the result in place of the form with <Done>.
 */
export async function sendForm(send: () => Promise<Sent>): Promise<Sent | null> {
  try {
    return await send();
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Please try again.';
    reportError('send form', msg);
    notify('Could not send', msg);
    return null;
  }
}
