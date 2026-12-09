import React from 'react';
import Legal, { Section } from '../src/components/Legal';
import { COMPANY } from '../src/data';

const UPDATED = '9 December 2026';

const SECTIONS: Section[] = [
  {
    h: 'Using the app',
    body: [`The ${COMPANY.name} app shows residential properties for sale (apartments, independent houses, villas and plots), lets you post your requirement and contact us, and lets owners, agents and builders list properties. By using the app you agree to these terms. If you do not agree, please do not use it.`],
  },
  {
    h: 'Property information',
    body: [
      'Listings are provided by builders, owners, agents and our team. We check listings before they go live, but we cannot guarantee every detail.',
      [
        'Prices, sizes, availability and possession dates can change, and some are approximate. A listing is not an offer to sell.',
        'Match scores and the EMI calculator are estimates to help you compare, not advice or a loan offer.',
        'Before you pay or sign anything, check the documents, approvals (such as RERA and DTCP) and the property yourself, and take legal advice where needed.',
      ],
    ],
  },
  {
    h: 'Your account',
    body: [[
      'Give accurate details, and keep them up to date in My profile.',
      'Keep your password private. You are responsible for what is done with your account.',
      'We may suspend or close accounts that break these terms.',
    ]],
  },
  {
    h: 'Listings you add',
    body: [
      'When you add a listing you confirm that:',
      [
        'You own the property or are allowed by the owner to list it.',
        'The details and price are true and not misleading.',
        'You have the right to use the photos you upload.',
      ],
      'You allow us to show your listing and photos in the app and on our website, and to edit their presentation. Listings from owners and agents are reviewed before they go live; we may refuse, change or remove any listing. You can edit or delete your listings in My listings.',
    ],
  },
  {
    h: 'Enquiries and site visits',
    body: ['When you send a requirement, enquiry or site visit request, you agree that the owner or agent who added the listing you asked about (or our team, for listings we manage) may contact you by phone, WhatsApp or email about it. Enquiries about a listing an owner or agent added go to them, not to us. A site visit time is a request until it is confirmed.'],
  },
  {
    h: 'What you must not do',
    body: [[
      'Post false, duplicate or fraudulent listings, or listings for property you cannot sell.',
      'Send spam, or contact other users for anything unrelated to a property.',
      'Copy listings or data from the app in bulk, or try to break into or overload the service.',
      'Use someone else\'s account or details.',
    ]],
  },
  {
    h: 'Our responsibility',
    body: [`We work to keep the app accurate and available, but it is provided as it is, and it may sometimes be unavailable or contain mistakes. ${COMPANY.name} is not responsible for agreements made between buyers, sellers and agents, or for losses that come from relying on a listing without checking it. Nothing in these terms limits rights you have by law.`],
  },
  {
    h: 'Changes',
    body: ['We may update these terms. We will change the date at the top, and tell you in the app about important changes. Using the app after a change means you accept the new terms.'],
  },
  {
    h: 'Law',
    body: ['These terms are governed by the laws of India.'],
  },
];

export default function Terms() {
  return (
    <Legal title="Terms of use" updated={UPDATED} sections={SECTIONS} other={{ label: 'privacy policy', href: '/privacy-policy' }}
      intro={`These terms apply to the ${COMPANY.name} app on Android, iPhone and the web. Please read them with our privacy policy, which explains how we handle your information.`} />
  );
}
