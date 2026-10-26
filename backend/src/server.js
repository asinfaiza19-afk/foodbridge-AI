import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { db, initDb } from './config/db.js';
import { seedDatabase } from './seed.js';
import { scheduler } from './services/scheduler.js';

import authRoutes from './routes/auth.js';
import donationRoutes from './routes/donations.js';
import requestRoutes from './routes/requests.js';
import matchRoutes from './routes/matches.js';
import reservationRoutes from './routes/reservations.js';
import notificationRoutes from './routes/notifications.js';
import impactRoutes from './routes/impact.js';
import reportRoutes from './routes/reports.js';
import aiRoutes from './routes/ai.js';
import rescueFlowRoutes from './routes/rescueFlow.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize SQLite Schema
initDb();

// Auto-seed initial community demo accounts if demo records are missing
try {
  const demoCheck = db.prepare('SELECT count(*) as cnt FROM users WHERE is_demo = 1').get();
  if (!demoCheck || demoCheck.cnt === 0) {
    console.log('No demo community accounts found. Seeding initial demo data...');
    seedDatabase();
  }
} catch (err) {
  console.warn('Initial seed check notice:', err.message);
}

const app = express();
const PORT = process.env.PORT || 5000;

// Dynamic CORS configuration (supports localhost, Netlify, Render, and custom domains)
const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  process.env.CLIENT_URL,
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // allow requests with no origin (like mobile apps, curl, or same-origin)
    if (!origin) return callback(null, true);
    if (
      allowedOrigins.includes(origin) ||
      origin.endsWith('.netlify.app') ||
      origin.endsWith('.onrender.com') ||
      process.env.NODE_ENV !== 'production'
    ) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true
}));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded donation images statically
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'FoodBridge AI',
    timestamp: new Date().toISOString()
  });
});

// Seed demo data endpoint for hosted deployments
app.post('/api/seed', (req, res) => {
  try {
    seedDatabase();
    res.json({ message: 'Database successfully seeded with demo data!' });
  } catch (err) {
    console.error('Seed error:', err);
    res.status(500).json({ error: err.message });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/impact', impactRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/rescueflow', rescueFlowRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'An internal server error occurred.'
  });
});

// Start scheduler background job
scheduler.start();

// Start Server
const server = app.listen(PORT, () => {
  console.log(`FoodBridge AI Backend running on http://localhost:${PORT}`);
});

export default app;
