import express from 'express';
import AuthMiddleware from '../middleware/auth.middleware.js';
import utilityController from '../controllers/utility.controller.js';

class UtilityRoutes {
	public readonly router = express.Router();

	constructor() {
		this.router.use(AuthMiddleware.checkAuth);
		this.initializeRoutes();
	}

	private initializeRoutes(): void {
		this.router.get('/', utilityController.getAllUtilities);
		this.router.post('/', utilityController.createUtility);
	}
}

export default new UtilityRoutes().router;