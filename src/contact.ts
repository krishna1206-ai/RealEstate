import { Linking, Platform, Share } from 'react-native';
import { COMPANY } from './data';
import { notify } from './notify';

async function open(url: string, fallback: string) {
  try {
    await Linking.openURL(url);
  } catch {
    notify('Could not open', fallback);
  }
}

export const callUs = () => open(`tel:${COMPANY.phone.replace(/\s/g, '')}`, `Call us on ${COMPANY.phone}`);

export const whatsappUs = (text = 'Hi, I am looking for a home.') =>
  open(`https://wa.me/${COMPANY.whatsapp}?text=${encodeURIComponent(text)}`, `WhatsApp us on ${COMPANY.phone}`);

export const emailUs = (subject = 'Property enquiry') =>
  open(`mailto:${COMPANY.email}?subject=${encodeURIComponent(subject)}`, `Email us at ${COMPANY.email}`);

export const openMaps = (q: string) => open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`, q);

export const openUrl = (url: string) => open(url, url);

export async function shareText(message: string) {
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(message);
      notify('Copied', 'Listing details copied to the clipboard.');
      return;
    }
    await Share.share({ message });
  } catch {
    // user cancelled
  }
}
