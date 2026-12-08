const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const { requireUser } = require('../auth');
const { fail, absUrl, rateLimit } = require('../util');

const DIR = path.join(__dirname, '../../uploads');
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.diskStorage({
    destination: DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXT[file.mimetype]}`),
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => cb(null, !!EXT[file.mimetype]),
});

const r = express.Router();

// One photo per request. Returns the path to store on the listing and the full address to show it.
r.post('/', requireUser, rateLimit('upload', 200), upload.single('file'), (req, res) => {
  if (!req.file) fail(400, 'Photos must be JPEG, PNG or WebP, under 8 MB.');
  const url = `/uploads/${req.file.filename}`;
  res.status(201).json({ url, src: absUrl(req, url) });
});

module.exports = r;
