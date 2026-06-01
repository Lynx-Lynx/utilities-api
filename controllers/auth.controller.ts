import { type Request, type Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import crypto from 'node:crypto';

class AuthController {
  #oauth2Client: OAuth2Client | null = null;

  private get client(): OAuth2Client {
    if (!this.#oauth2Client) {
      this.#oauth2Client = new OAuth2Client(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI,
      );
    }
    return this.#oauth2Client;
  }

  public getAuthUrl = (req: Request, res: Response): void => {
    const state = crypto.randomBytes(32).toString('hex');
    req.session.oauthState = state;
    const url = this.client.generateAuthUrl({
      access_type: 'offline',
      include_granted_scopes: true,
      scope: 'https://www.googleapis.com/auth/userinfo.profile',
      state,
    });
    
    res.redirect(url);
  };

  public verifyToken = async (req: Request, res: Response): Promise<void> => {
    const { code, state } = req.query as { code: string; state: string };

    if (!state || state !== req.session.oauthState) {
      res.status(403).send('Invalid state parameter');
      return;
    }

    try {
      const { tokens } = await this.client.getToken(code);
      this.client.setCredentials(tokens);

      const ticket = await this.client.verifyIdToken({
        idToken: tokens.id_token as string,
        audience: process.env.GOOGLE_CLIENT_ID as string,
      });
      const payload = ticket.getPayload();

      if (!payload?.sub) {
        res.status(401).send('Authentication failed');
        return;
      }

      delete req.session.oauthState;
      Object.assign(req.session, {
        picture: payload.picture,
        name: payload.name,
        userId: payload.sub,
      });

      req.session.save((saveError) => {
        if (saveError) {
          console.error('Error saving session:', saveError);
          res.status(500).send('Authentication failed');
          return;
        }

        res.redirect(`${process.env.UI_HOST}/current`);
      });
    } catch (error) {
      console.error('Error obtaining token:', error);
      res.status(401).send('Authentication failed');
    }
  };

  public logout = (req: Request, res: Response): void => {
    req.session.destroy((error) => {
      if (error) {
        console.error('Error destroying session:', error);
        res.status(500).json({ message: 'Logout failed' });
        return;
      }

      res.clearCookie('connect.sid');
      res.sendStatus(204);
    });
  };
}

export default new AuthController();
