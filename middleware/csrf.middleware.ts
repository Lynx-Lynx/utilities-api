import { type Request, type Response, type NextFunction } from 'express';

class CsrfMiddleware {
  public verify(req: Request, res: Response, next: NextFunction): void {
    const uiHost = process.env.UI_HOST || 'http://localhost:4200';

    const origin = req.get('origin');
    const referer = req.get('referer');

    const originOk = origin === uiHost;
    const refererOk = typeof referer === 'string' && referer.startsWith(uiHost);

    if (!originOk && !refererOk) {
      res.status(403).json({ message: 'Forbidden: invalid request origin' });
      return;
    }

    next();
  }
}

export default new CsrfMiddleware();
