import express from 'express';
import authController from '../controllers/auth.controller.js';

class AuthRoutes {
  public readonly router = express.Router();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.get('/', (req, res) => authController.getAuthUrl(req, res));
    this.router.get('/callback', (req, res) => authController.verifyToken(req, res));
  }
}

export default new AuthRoutes().router;