const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config/appConfig');
const db = require('./config/db');
const cache = require('./utils/cache');
const requestContext = require('./middleware/requestContext');
const { apiLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const { notFoundHandler } = require('./middleware/errorHandler');
const apiRoutes = require('./routes');

const app = express();

// Reverse proxy / load balancer awareness (fixes client IP for rate limiting)
app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');

// Core security & context middleware
app.use(requestContext);
app.use(helmet());
app.use(
  cors({
    origin: config.corsOrigins,
    credentials: config.corsOrigins !== '*',
  })
);
app.use(express.json({ limit: '1mb' }));

// Health & Readiness Probes (excluded from rate limiting for load balancers)
app.get('/health', (req, res) => {
  res.json({
    ok: true,
    status: 'alive',
    instanceId: config.instanceId,
    uptimeSec: Math.floor(process.uptime()),
  });
});

app.get('/ready', async (req, res) => {
  try {
    await db.testConnection();
    res.json({
      ok: true,
      status: 'ready',
      instanceId: config.instanceId,
      db: 'connected',
      cache: cache.getStats(),
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      status: 'degraded',
      instanceId: config.instanceId,
      db: 'disconnected',
      message: err.message,
    });
  }
});

// Rate limit API traffic
app.use('/api', apiLimiter);

// Versioned REST API + backwards-compatible /api alias
app.use('/api/v1', apiRoutes);
app.use('/api', apiRoutes);

// 404 + Centralized Error Handler
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
