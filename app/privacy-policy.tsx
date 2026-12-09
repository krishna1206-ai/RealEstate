import React from 'react';
import Legal, { Section } from '../src/components/Legal';
import { COMPANY } from '../src/data';

const UPDATED = '9 December 2026';

// Written from what the app and its server actually do. Update it when that changes.
const SECTIONS: Section[] = [
  {
    h: 'What we collect',
    body: [
      'We only collect what you give us in the app, and a few technical details needed to run it:',
      [
        'Your account: username, name, email, mobile number and the type of account (buyer, owner, agent or builder). Your password is stored only in a scrambled (hashed) form that we cannot read.',
        'Requirements you post: your name, mobile number, the city and areas, budget, bedrooms, size, possession and amenities you want.',
        'Enquiries, site visits and contact messages: your name, mobile number, email if you give it, your message, the day and time you choose, and the property you asked about.',
        'Listings you add: the property details, address and photos.',
        'Technical details: when the app talks to our server, the server records the time, the address of your device on the internet (IP address), what was requested, and error messages the app shows. We use these to keep the service working and safe.',
      ],
      'Your favourites, compare list and saved requirements are also kept on your own phone so the app works offline.',
    ],
  },
  {
    h: 'How we use it',
    body: [[
      'To call, message or email you about the requirement, enquiry or site visit you sent.',
      'To match properties to your requirement and tell you about new ones that fit.',
      'To check listings before they go live, and to show them in the app.',
      'To run your account, and to keep the service secure and stop misuse.',
    ]],
  },
  {
    h: 'Who can see it',
    body: [
      'We do not sell your personal information. It is seen by:',
      [
        `${COMPANY.name} staff, who manage listings and follow up on requirements, contact messages and enquiries about listings we manage.`,
        'The owner or agent who added a listing in the app: when you send an enquiry or book a site visit for their listing, they see your name, mobile number, email (if given), message and chosen time, so they can contact you. These go only to them, not to our team.',
        'Everyone using the app: the details and photos of a listing once it is live. Your contact details are not shown on listings.',
        'Companies that host our server and database for us, who store the data on our behalf.',
      ],
      'When you tap Call, WhatsApp or Email, the app opens that service, and its own privacy terms apply. We may also share information when the law requires it.',
    ],
  },
  {
    h: 'How long we keep it',
    body: ['We keep your account while it is open. We keep requirements, enquiries and site visits for as long as we need them to help you and for our records, and listings until they are removed. When you ask us to delete your information, we delete it unless the law requires us to keep it.'],
  },
  {
    h: 'Your choices',
    body: [[
      'See and correct your details in Account > My profile.',
      'Edit or delete your listings in Account > My listings.',
      `Ask us for a copy of your information, or to delete your account and information, by writing to ${COMPANY.email}.`,
      'Tell us if you do not want to be contacted about new properties.',
    ]],
  },
  {
    h: 'Security',
    body: ['Passwords are stored hashed, and the app signs you in with a token that expires after 30 days. Only staff accounts can open the admin panel. No system is perfectly secure, so please use a password you do not use elsewhere, and tell us at once if you think your account has been used by someone else.'],
  },
  {
    h: 'Children',
    body: ['The app is meant for adults buying, selling or renting property. Please do not use it if you are under 18.'],
  },
  {
    h: 'Changes to this policy',
    body: ['If we change how we handle your information, we will update this page and the date at the top. For important changes we will tell you in the app.'],
  },
];

export default function PrivacyPolicy() {
  return (
    <Legal title="Privacy policy" updated={UPDATED} sections={SECTIONS} other={{ label: 'terms of use', href: '/terms' }}
      intro={`This policy explains what information the ${COMPANY.name} app collects, how we use it, and the choices you have. If you have a question or a complaint about your information, contact us using the details at the end.`} />
  );
}
