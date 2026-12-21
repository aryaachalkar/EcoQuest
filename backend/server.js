// ═══════════════════════════════════════════════════════════════
//  EcoQuest — server.js (Express App Factory & Entry Point)
// ═══════════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { connectDB, disconnectDB } = require('./config/db');
const { securityHeaders, createRateLimiter } = require('./middleware/security');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const ApiError = require('./utils/ApiError');
const { UPLOADS_DIR } = require('./utils/fileUtils');

function parseAllowedOrigins() {
  const configured = process.env.CORS_ORIGIN;
  if (!configured) {
    return ['http://localhost:5173', 'http://localhost:5000', 'http://127.0.0.1:5173', 'http://127.0.0.1:5000'];
  }
  return configured
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function createApp() {
  const app = express();
  const allowedOrigins = parseAllowedOrigins();

  app.disable('x-powered-by');
  app.use(securityHeaders);

  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin / server-to-server requests with no Origin header.
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new ApiError(403, `Origin '${origin}' is not allowed by CORS policy`));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Serve uploaded proof images safely without directory listing.
  app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: false }));

  // Rate limit authentication endpoints to deter brute-force attempts.
  const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  });

  // ─── Health Check ──────────────────────────────────────────
  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      status: 'ok',
      message: 'EcoQuest API is running',
      timestamp: new Date().toISOString(),
    });
  });

  // ─── API Routes ────────────────────────────────────────────
  app.use('/api/auth', authLimiter, require('./routes/auth'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/lessons', require('./routes/lessons'));
  app.use('/api/quizzes', require('./routes/quizzes'));
  app.use('/api/tasks', require('./routes/tasks'));

  // Unknown API routes always return JSON 404 (never fall through to SPA HTML).
  app.use('/api', notFoundHandler);

  // Serve React production build when present; otherwise keep legacy static frontend runnable.
  const reactDistDir = path.join(__dirname, '../client/dist');
  const legacyFrontendDir = path.join(__dirname, '../frontend');

  if (fs.existsSync(reactDistDir)) {
    app.use(express.static(reactDistDir));
    app.get('*', (req, res) => {
      res.sendFile(path.join(reactDistDir, 'index.html'));
    });
  } else if (fs.existsSync(legacyFrontendDir)) {
    app.use(express.static(legacyFrontendDir));
  }

  // ─── 404 & Global Error Handlers ───────────────────────────
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

async function startServer() {
  const PORT = process.env.PORT || 5000;

  try {
    await connectDB();
    console.log('MongoDB connected successfully');

    const app = createApp();
    const server = app.listen(PORT, () => {
      console.log(`EcoQuest server running on http://localhost:${PORT}`);
    });

    const shutdown = async (signal) => {
      console.log(`${signal} received — shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { createApp, startServer };
