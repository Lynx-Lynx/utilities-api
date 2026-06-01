import express from 'express';
import authController from '../controllers/auth.controller.js';
import csrfMiddleware from '../middleware/csrf.middleware.js';

class AuthRoutes {
  public readonly router = express.Router();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.get('/google', (req, res) => authController.getAuthUrl(req, res));
    this.router.get('/google/callback', (req, res) => authController.verifyToken(req, res));
    this.router.post(
      '/logout',
      (req, res, next) => csrfMiddleware.verify(req, res, next),
      (req, res) => authController.logout(req, res),
    );
  }
}

export default new AuthRoutes().router;
