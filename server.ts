import express from 'express';
import type { Application, Request, Response } from 'express';
import cors from 'cors';
import session from 'express-session';
import * as dotenv from 'dotenv';
import mongoose from 'mongoose';
import authRouter from './routes/auth-routes.js';
import userRoute from './routes/user.route.js';
import utilitiesRouter from './routes/utility-routes.js';

dotenv.config();

class App {
  private readonly app: Application;
  private readonly port: string | number;

  constructor() {
    this.app = express();
    this.port = process.env.PORT || 3000;

    this.initializeMiddleware();
    this.initializeRoutes();
    this.initializeHealthRoute();
  }

  private initializeMiddleware(): void {
    const corsOrigin = process.env.CORS_ORIGIN || process.env.UI_HOST || 'http://localhost:4200';
    const corsOptions = {
      origin: corsOrigin,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
      preflightContinue: false,
    };

    this.app.use(cors(corsOptions));
    this.app.options(/(.*)/,  cors(corsOptions));
    this.app.use(session({
      secret: process.env.SESSION_SECRET || 'default_secret',
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
      },
    }));
    this.app.use(express.json());
  }

  private initializeRoutes(): void {
    this.app.use('/auth', authRouter);
    this.app.use('/api/me', userRoute);
    this.app.use('/api/utilities', utilitiesRouter);
  }

  private initializeHealthRoute(): void {
    this.app.get('/health', (_req: Request, res: Response) => {
      res.status(200).send('System Operational');
    });
  }

  private async connectDatabase(): Promise<void> {
    const url = process.env.MONGO_URI;
    if (!url) {
      throw new Error('Environment variables are incorrect or unset.');
    }

    await mongoose.connect(url, {
      dbName: process.env.MONGO_DB_NAME || 'data',
    });
    console.log('✅ Connected to MongoDB');
  }

  private startServer(): void {
    this.app.listen(this.port, () => {
      console.log(`🚀 Server running on http://localhost:${this.port}`);
    });
  }

  public async start(): Promise<void> {
    try {
      await this.connectDatabase();
      this.startServer();
    } catch (error: unknown) {
      console.error('❌ MongoDB Connection Error:', error);
      process.exit(1);
    }
  }
}

const server = new App();
void server.start();
