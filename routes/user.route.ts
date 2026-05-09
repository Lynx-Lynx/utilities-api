import express from 'express';
import AuthMiddleware from '../middleware/auth.middleware.js';
import userController from '../controllers/user.controller.js';

class UserRoute {
  public readonly router = express.Router();

  constructor() {
    this.router.use(AuthMiddleware.checkAuth);
    this.initializeRoute();
  }

  private initializeRoute(): void {
    this.router.get('/', (req, res) => userController.getUserInfo(req, res));
  }
}

export default new UserRoute().router;
