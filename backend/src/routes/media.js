const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { requireUser } = require('../auth');
const { fail, absUrl, rateLimit } = require('../util');

const DIR = path.join(__dirname, '../../uploads');
const MAX = 8 * 1024 * 1024;
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const newName = ext => `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

const upload = multer({
  storage: multer.diskStorage({ destination: DIR, filename: (req, file, cb) => cb(null, newName(EXT[file.mimetype])) }),
  limits: { fileSize: MAX, files: 1 },
  fileFilter: (req, file, cb) => cb(null, !!EXT[file.mimetype]),
});

/** The image type from the file's first bytes, so the name a phone gives does not matter. */
function sniff(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return '.webp';
  return '';
}

const r = express.Router();
const done = (req, res, file) => {
  const url = `/uploads/${file}`;
  res.status(201).json({ url, src: absUrl(req, url) });
};

// One photo per request, either as a form upload (browsers) or as JSON { data: base64 } (phones, where form uploads are unreliable).
r.post('/', requireUser, rateLimit('upload', 200), express.json({ limit: '12mb' }), (req, res, next) => {
  if (!req.is('application/json')) return next();
  const data = String(req.body?.data ?? '').replace(/^data:[^,]*,/, '');
  const buf = Buffer.from(data, 'base64');
  if (!buf.length) fail(400, 'The photo was empty. Please pick it again.');
  if (buf.length > MAX) fail(400, 'Photos must be under 8 MB.');
  const ext = sniff(buf);
  if (!ext) fail(400, 'Photos must be JPEG, PNG or WebP.');
  const file = newName(ext);
  fs.writeFileSync(path.join(DIR, file), buf);
  done(req, res, file);
}, upload.single('file'), (req, res) => {
  if (!req.file) fail(400, 'Photos must be JPEG, PNG or WebP, under 8 MB.');
  done(req, res, req.file.filename);
});

module.exports = r;
