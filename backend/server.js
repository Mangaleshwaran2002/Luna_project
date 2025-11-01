import express from 'express';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './lib/auth.js';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import connectDB from './config/db.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Server } from 'socket.io';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import requireAuth from './middleware/auth_middleware.js'
import mongoose from 'mongoose';

// --- ES Module Fixes for __dirname and __filename ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Load env vars
dotenv.config();

// Create uploads directory
const uploadDir = path.join(__dirname, 'uploads');
try {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
    console.log('📁 Created uploads directory');
  }
} catch (error) {
  console.error('❌ Failed to create uploads directory:', error);
  process.exit(1);
}

// Initialize Express
const app = express();
app.use(cors({
    origin: [process.env.APP_URL || 'http://localhost:5173'],
    credentials: true,
}));  


// Mount the Better Auth handler for all /api/auth requests.
app.all('/api/auth/{*any}', toNodeHandler(auth));

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(helmet());
app.use(morgan('combined'));

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

const upload = multer({ storage: storage });

// Create HTTP server and attach socket.io
const httpServer = createServer(app); // ← Create server from Express app
const io = new Server(httpServer, {
    cors: {
        origin: [process.env.APP_URL || 'http://localhost:5173'],
        // origin :'*',
        methods: ['GET', 'POST'],
        credentials: true
    }
});

// Store io instance so controllers can access it
global.io = io;


// Routes - Change to dynamic import()
// This is necessary because CJS-style require() does not work in ESM for local files.
async function registerRoutes() {
    const AppointmentRoutes = await import('./routes/AppointmentRoutes.js');
    const RescheduleRoutes = await import('./routes/RescheduleRoutes.js');
    const ClientsRoutes = await import('./routes/clientRoutes.js');
    // const { requireAuth } = await import('./middlewares/auth_middleware.js'); 

    app.use('/api/appointments', requireAuth, AppointmentRoutes.default);
    app.use('/api/reschedule',requireAuth,  RescheduleRoutes.default);
    app.use('/api/clients', requireAuth, ClientsRoutes.default);
}
// registerRoutes();

// Centralized error handler (for sync and async errors)
app.use((err, req, res, next) => {
  console.error('🚨 Unhandled error:', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    timestamp: new Date().toISOString(),
  });

  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});




// Health check
app.get('/health', async (req, res) => {
  try {
    // Ping DB
    await mongoose.connection.db.admin().ping();
    res.status(200).json({
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      memory: process.memoryUsage(),
    });
  } catch (err) {
    console.error('Health check failed:', err);
    res.status(500).json({ status: 'unhealthy', error: JSON.stringify(err) });
  }
});

app.get('/api/profile', requireAuth, (req, res) => {
    // req.user is now available thanks to the middleware
    res.json({ 
        message: 'You are authenticated!', 
        user: req.user 
    });
});
// Profile route
app.get('/api/check-env', async (req, res) => {
    res.json({ 
        PORT: process.env.PORT, 
        APP_URL: process.env.APP_URL,
        BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
        MONGO_URI :process.env.MONGO_URI
    });
});

// Create-admin route
app.get('/create-admin', async (req, res) => {
    try{
    const newUser = await auth.api.createUser({
        body: {
            email: 'admin@example.com',
            password: process.env.ADMIN_PASS || 'admin1234',
            name: 'Krithika sk',
            role: 'admin',
            data: {
                username: 'admin',
                displayUsername: 'krithika sk'
            },
        },
    });
    if (newUser) {
        res.json({ message: 'admin account created', user: newUser, password: process.env.ADMIN_PASS || 'admin1234' });
    } else {
        res.status(401).send('Unauthorized');
    }
    }catch(err){
        res.status(500).json({ message: 'error while creating admin.', error: err });
    }
    
});

// Create-admin route
app.get('/create-superuser', async (req, res) => {
    try{
    const newUser = await auth.api.createUser({
        body: {
            email: 'superuser@example.com',
            password: process.env.SUPERUSER_PASS ||'admin1234',
            name: 'Mangal Dev',
            role: 'admin',
            data: {
                username: 'superuser',
                displayUsername: 'Mangal developer'
            },
        },
    });
    if (newUser) {
        res.json({ message: 'admin account created', user: newUser , password: process.env.SUPERUSER_PASS ||'admin1234' });
    } else {
        res.status(401).send('Unauthorized');
    }
    }catch(err){
        res.status(500).json({ message: 'error while creating admin.', error: err });
    }
    
});

// Root route
app.get('/', (req, res) => {
    res.json({ message: 'Appointment API is running' });
});



// Middleware: Join room based on date
io.on('connection', (socket) => {
    console.log('\n\n\nClient connected:', socket.id, '\n\n\n');

    socket.on('join-appointments-month', (monthYear) => {
        if (monthYear) {
            socket.join(`appointments:${monthYear}`);
            console.log(`\n\n\nClient ${socket.id} joined monthly room: appointments:${monthYear}\n\n\n`);
        }
    });

    socket.on('join-appointments-date', (date) => {
        if (date) {
            socket.join(`appointments:${date}`);
            console.log(`\n\n\nClient ${socket.id} joined daily room: appointments:${date}\n\n\n`);
        }
    });

    socket.on('disconnect', () => {
        console.log('\n\n\nClient disconnected:', socket.id, '\n\nn\n');
    });
});

// Port
const PORT = process.env.PORT || 5000;
let server;

const startServer = async () => {
  try {
    console.log('⏳ Connecting to MongoDB...');
    await connectDB();

    await registerRoutes();

    server = httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`✅ Server running on port http://localhost:${PORT}`);
      console.log(`🌐 Allowed origin: ${process.env.APP_URL || 'http://localhost:5173'}`);
    });
  } catch (startupError) {
    console.error('💥 Failed to start server:', startupError);
    process.exit(1);
  }
};

// Graceful shutdown function
async function gracefulShutdown(signal) {
  console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);

  // 1. Stop accepting new requests
  if (server) {
    server.close(async (err) => {
      if (err) {
        console.error('❌ Error closing HTTP server:', err);
        process.exit(1);
      }
      console.log('✅ HTTP server closed');
    });
  }

  // 2. Disconnect Socket.IO
  if (io) {
    io.close();
    console.log('🔌 Socket.IO server closed');
  }

  // 3. Close MongoDB connection
  try {
    await mongoose.connection.close();
    console.log('✅ MongoDB connection closed');
  } catch (err) {
    console.error('❌ Error closing MongoDB connection:', err);
  }

  // 4. Wait a bit for any final cleanup, then exit
  setTimeout(() => {
    console.log('⏳ Graceful shutdown completed. Exiting...');
    process.exit(0);
  }, 2000); // Give 2 seconds for final logs, then exit
}

// Handle termination signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT')); // Ctrl+C

// Handle unhandled promise rejections (log but don't exit immediately in prod)
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // In production, you might log to monitoring service
  // Do NOT exit here unless critical
});

// Handle uncaught exceptions (log and shut down gracefully)
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  // Trigger graceful shutdown even on uncaught errors
  gracefulShutdown('uncaughtException')
    .then(() => process.exit(1))
    .catch(() => process.exit(1));
});

// Start the server
startServer();

// Export app and upload using ES module syntax
export { app, upload };