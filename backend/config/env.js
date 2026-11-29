require('dotenv').config();

const REQUIRED = ['MONGO_URI', 'JWT_SECRET'];
const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`[env] Missing required environment variables: ${missing.join(', ')}`);
  console.error('[env] Copy backend/.env.example to backend/.env and fill in the values.');
  process.exit(1);
}

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // CLIENT_URL may hold several comma-separated origins (e.g. Netlify URL + localhost).
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((url) => url.trim().replace(/\/$/, ''))
    .filter(Boolean),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  // 'cloudinary' (default) or 'local' (development only — Render's disk is wiped on every deploy).
  fileStorage: (process.env.FILE_STORAGE || 'cloudinary').toLowerCase() === 'local' ? 'local' : 'cloudinary',
  uploadMaxMb: Math.min(Math.max(Number(process.env.UPLOAD_MAX_MB) || 10, 1), 100),
  // Public URL of the frontend, used in invitation links. Defaults to the first CLIENT_URL.
  appUrl: (process.env.APP_URL || '').trim().replace(/\/$/, ''),
  inviteExpiryDays: Math.min(Math.max(Number(process.env.INVITE_EXPIRY_DAYS) || 7, 1), 30),
  email: {
    from: process.env.EMAIL_FROM || 'Overload <onboarding@resend.dev>',
    resendApiKey: process.env.RESEND_API_KEY || '',
    smtp: {
      host: process.env.SMTP_HOST || '',
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
  },
  admin: {
    name: process.env.ADMIN_NAME || 'Administrator',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  },
};

env.isProduction = env.nodeEnv === 'production';
if (!env.appUrl) env.appUrl = env.clientUrls[0];

module.exports = env;
