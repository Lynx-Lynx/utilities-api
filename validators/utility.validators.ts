import Joi from 'joi';

export const tariffsSchema = Joi.object({
  water: Joi.number().positive().required(),
  electricity: Joi.number().positive().required(),
  security: Joi.number().positive().required(),
  service: Joi.number().positive().required(),
});
