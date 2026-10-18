import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { asyncHandler } from '../../utils/http';
import { localFacultyBot, localTranslator } from './local-adapters';

const router = Router();

const translateSchema = z.object({
  text: z.string().min(1).max(10_000),
  targetLanguage: z.enum(['en', 'fr', 'de', 'es'])
});

const botSchema = z.object({
  message: z.string().trim().min(1).max(1_000)
});

router.post('/translate', requireAuth, asyncHandler(async (request, response) => {
  const input = translateSchema.parse(request.body);
  const translatedText = await localTranslator.translate(input.text, input.targetLanguage);
  response.json({
    source: input.text,
    targetLanguage: input.targetLanguage,
    translatedText,
    provider: 'local-adapter'
  });
}));

router.post('/faculty-bot', requireAuth, asyncHandler(async (request, response) => {
  const input = botSchema.parse(request.body);
  const answer = await localFacultyBot.answer(input.message);
  response.json({ answer, provider: 'local-adapter' });
}));

export { router as integrationsRouter };
