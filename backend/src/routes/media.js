const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const { requireUser } = require('../auth');
const { fail, absUrl, rateLimit } = require('../util');
const { saveMedia } = require('../media');

const MAX = 8 * 1024 * 1024;
const newName = ext => `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

// Held in memory, then stored in the database (see src/media.js).
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX, files: 1 } });

/** The image type from the file's first bytes, so the name a phone gives does not matter. */
function sniff(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return '.webp';
  return '';
}

/** Checks the photo, stores it and answers with its address. */
async function store(req, res, buf) {
  if (!buf?.length) fail(400, 'The photo was empty. Please pick it again.');
  if (buf.length > MAX) fail(400, 'Photos must be under 8 MB.');
  const ext = sniff(buf);
  if (!ext) fail(400, 'Photos must be JPEG, PNG or WebP.');
  const file = newName(ext);
  await saveMedia(file, buf);
  const url = `/uploads/${file}`;
  res.status(201).json({ url, src: absUrl(req, url) });
}

const r = express.Router();

// One photo per request, either as a form upload (browsers) or as JSON { data: base64 } (phones, where form uploads are unreliable).
r.post('/', requireUser, rateLimit('upload', 200), express.json({ limit: '12mb' }), async (req, res, next) => {
  if (!req.is('application/json')) return next();
  await store(req, res, Buffer.from(String(req.body?.data ?? '').replace(/^data:[^,]*,/, ''), 'base64'));
}, upload.single('file'), async (req, res) => {
  if (!req.file) fail(400, 'Choose a photo to upload.');
  await store(req, res, req.file.buffer);
});

module.exports = r;
