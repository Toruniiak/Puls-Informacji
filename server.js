const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const path = require('path');
const fs = require('fs/promises');
const crypto = require('crypto');
require('dotenv').config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const DATA_FILE = path.join(__dirname, 'data', 'articles.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const production = process.env.NODE_ENV === 'production';

if (!process.env.ADMIN_LOGIN || !process.env.ADMIN_PASSWORD_HASH || !process.env.SESSION_SECRET) {
  console.error('Wymagane zmienne: ADMIN_LOGIN, ADMIN_PASSWORD_HASH oraz SESSION_SECRET. Skopiuj .env.example do .env i uzupełnij bezpieczne wartości.');
  process.exit(1);
}
if (!/^\$2[aby]\$\d{2}\$/.test(process.env.ADMIN_PASSWORD_HASH)) {
  console.error('ADMIN_PASSWORD_HASH musi być hashem bcrypt.');
  process.exit(1);
}

app.disable('x-powered-by');
if (production) app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(express.json({ limit: '2mb' }));
app.use(session({
  name: 'puls.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: production, sameSite: 'strict', maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(__dirname, { dotfiles: 'ignore', index: 'index.html', maxAge: production ? '1h' : 0 }));

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Zbyt wiele prób. Spróbuj ponownie później.' } });
const requireAuth = (req, res, next) => req.session?.authenticated ? next() : res.status(401).json({ error: 'Wymagane logowanie.' });
const upload = multer({
  storage: multer.diskStorage({ destination: async (_req, _file, cb) => { try { await fs.mkdir(UPLOAD_DIR, { recursive: true }); cb(null, UPLOAD_DIR); } catch (e) { cb(e); } }, filename: (_req, file, cb) => { const extension = ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' })[file.mimetype]; cb(null, `${crypto.randomUUID()}${extension}`); } }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype))
});

async function readArticles() {
  try { const result = JSON.parse(await fs.readFile(DATA_FILE, 'utf8')); return Array.isArray(result) ? result : []; }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}
app.post('/api/login', loginLimiter, async (req, res) => {
  const { login, password } = req.body || {};
  const loginOk = typeof login === 'string' && login === process.env.ADMIN_LOGIN;
  let passwordOk = false;
  if (typeof password === 'string' && password.length <= 1024) {
    try { passwordOk = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH); } catch (_) {}
  }
  if (!loginOk || !passwordOk) return res.status(401).json({ error: 'Nieprawidłowy login lub hasło.' });
  req.session.regenerate(error => {
    if (error) return res.status(500).json({ error: 'Nie udało się utworzyć sesji.' });
    req.session.authenticated = true;
    req.session.save(err => err ? res.status(500).json({ error: 'Nie udało się zapisać sesji.' }) : res.json({ authenticated: true }));
  });
});
app.get('/api/session', (req, res) => res.json({ authenticated: !!req.session?.authenticated }));
app.post('/api/logout', (req, res) => req.session.destroy(() => { res.clearCookie('puls.sid', { httpOnly: true, secure: production, sameSite: 'strict' }); res.status(204).end(); }));
app.get('/api/articles', async (_req, res, next) => { try { res.json(await readArticles()); } catch (e) { next(e); } });
app.put('/api/articles', requireAuth, async (req, res, next) => {
  try {
    if (!Array.isArray(req.body) || req.body.length > 500) return res.status(400).json({ error: 'Nieprawidłowa lista artykułów.' });
    const safe = req.body.map(a => ({
      id: String(a.id || crypto.randomUUID()).slice(0, 100), slug: String(a.slug || '').slice(0, 180), title: String(a.title || '').slice(0, 200), lead: String(a.lead || '').slice(0, 1000), category: String(a.category || '').slice(0, 100), template: String(a.template || 'standard').slice(0, 30), content: String(a.content || '').slice(0, 100000), date: String(a.date || ''), status: a.status === 'published' ? 'published' : 'draft', image: String(a.image || '').slice(0, 2000), alt: String(a.alt || '').slice(0, 500), tags: Array.isArray(a.tags) ? a.tags.slice(0, 30).map(x => String(x).slice(0, 100)) : [], metaTitle: String(a.metaTitle || '').slice(0, 60), metaDescription: String(a.metaDescription || '').slice(0, 155), keywords: Array.isArray(a.keywords) ? a.keywords.slice(0, 30).map(x => String(x).slice(0, 100)) : [], author: String(a.author || 'Redakcja Puls Informacji').slice(0, 120), featured: !!a.featured, updatedAt: new Date().toISOString()
    }));
    if (safe.some(a => !a.title || !a.slug || !a.date || Number.isNaN(Date.parse(a.date)))) return res.status(400).json({ error: 'Każdy artykuł musi zawierać tytuł, slug i prawidłową datę.' });
    if (new Set(safe.map(a => a.id)).size !== safe.length || new Set(safe.map(a => a.slug)).size !== safe.length) return res.status(400).json({ error: 'Identyfikatory i adresy slug muszą być unikalne.' });
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    const temp = `${DATA_FILE}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(temp, `${JSON.stringify(safe, null, 2)}\n`, { mode: 0o600 });
    await fs.rename(temp, DATA_FILE);
    res.json({ saved: safe.length });
  } catch (e) { next(e); }
});
app.post('/api/upload', requireAuth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Wybierz obraz JPG, PNG, WebP lub GIF do 5 MB.' });
  res.status(201).json({ url: `/uploads/${encodeURIComponent(req.file.filename)}` });
});
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use((error, _req, res, _next) => {
  console.error(error.message);
  res.status(error instanceof multer.MulterError ? 400 : 500).json({ error: error instanceof multer.MulterError ? 'Plik jest zbyt duży lub nieprawidłowy.' : 'Wystąpił błąd serwera.' });
});
app.listen(PORT, () => console.log(`Puls Informacji działa na porcie ${PORT}`));
