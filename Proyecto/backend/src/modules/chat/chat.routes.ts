import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { asyncHandler, requireParam } from '../../utils/http';
import { listDirectMessages, sendDirectMessage } from './chat.service';

const router = Router();
const messageSchema = z.object({ content: z.string().trim().min(1).max(2_000) });

router.get('/:friendId/messages', requireAuth, asyncHandler(async (request, response) => {
  const friendId = requireParam(request.params.friendId, 'friendId');
  const messages = await listDirectMessages(request.authUser?.id as string, friendId);
  response.json(messages);
}));

router.post('/:friendId/messages', requireAuth, asyncHandler(async (request, response) => {
  const friendId = requireParam(request.params.friendId, 'friendId');
  const { content } = messageSchema.parse(request.body);
  const message = await sendDirectMessage(request.authUser?.id as string, friendId, content);
  response.status(201).json(message);
}));

export { router as chatRouter };
