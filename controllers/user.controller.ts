import { type Request, type Response } from 'express';

class UserController {
  public getUserInfo = (req: Request, res: Response): void => {
    if (req.session) {
      const { name, picture } = req.session;
      res.json({ name, picture });
    } else {
      res.status(401).json({ message: 'User is not authorized' });
    }
  }
}  
  
export default new UserController();