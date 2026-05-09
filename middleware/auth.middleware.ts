import { type Request, type Response, type NextFunction } from 'express';

class AuthMiddleware {
  public checkAuth(req: Request, res: Response, next: NextFunction): void {
    if (req.session && req.session.userId) return next();
    res.status(401).json({ message: 'Authentication failed' });
  }
}

export default new AuthMiddleware();
