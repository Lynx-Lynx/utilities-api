import { type Request, type Response, type NextFunction } from 'express';

class AuthMiddleware {
  public checkAuth(req: Request, res: Response, next: NextFunction): void {
    if (req.session && req.session.userId) return next();

    if (req.session) {
      req.session.destroy((error) => {
        if (error) console.error('Failed to destroy session on auth failure:', error);
      });
    }

    res.clearCookie('connect.sid', { path: '/' });
    res.status(401).json({ message: 'Authentication failed' });
  }
}

export default new AuthMiddleware();
