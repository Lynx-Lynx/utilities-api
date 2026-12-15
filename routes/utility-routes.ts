import express from 'express';
import AuthMiddleware from '../middleware/auth.middleware.js';
import utilityController from '../controllers/utility.controller.js';
import { validate } from '../middleware/validate.middleware.js';
import { tariffsSchema, updateUtilitySchema } from '../validators/utility.validators.js';

class UtilityRoutes {
	public readonly router = express.Router();

	constructor() {
		this.router.use(AuthMiddleware.checkAuth);
		this.initializeRoutes();
	}

	private initializeRoutes(): void {
		this.router.get('/', utilityController.getAllUtilities);
		this.router.get('/latest', utilityController.getLatestRecord);
		this.router.post('/', utilityController.createUtility);
		this.router.post('/tariffs', validate(tariffsSchema), utilityController.setTariffs);
		// Registered after '/latest' so that path isn't read as an id.
		this.router.get('/:id', utilityController.getUtilityById);
		this.router.put('/:id', validate(updateUtilitySchema), utilityController.updateUtility);
	}
}

export default new UtilityRoutes().router;