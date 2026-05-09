import 'express-session';

declare module 'express-session' {
  interface SessionData {
    name?: string;
    picture?: string;
    userId?: string;
    oauthState?: string;
  }
}
