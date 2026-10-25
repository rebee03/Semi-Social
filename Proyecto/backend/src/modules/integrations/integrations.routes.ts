import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';

const router = Router();

router.post('/translate', requireAuth, (_request, response) => {
  response.status(501).json({
    message: 'Amazon Translate esta pendiente del Integrante 3'
  });
});

router.post('/bot/message', requireAuth, (_request, response) => {
  response.status(501).json({
    message: 'Amazon Lex esta pendiente del Integrante 3'
  });
});

export { router as integrationsRouter };
