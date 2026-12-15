import Joi from 'joi';

export const tariffsSchema = Joi.object({
  water: Joi.number().positive().required(),
  electricity: Joi.number().positive().required(),
  security: Joi.number().positive().required(),
  service: Joi.number().positive().required(),
});

export const updateUtilitySchema = Joi.object({
  water: Joi.number().min(0).required(),
  electricity: Joi.number().min(0).required(),
  heating: Joi.number().min(0).required(),
  tariffs: tariffsSchema.required(),
});
