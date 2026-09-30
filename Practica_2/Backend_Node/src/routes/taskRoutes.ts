import { Router } from 'express';
import {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  toggleTaskComplete,
  deleteTask
} from '../controllers/taskController';

const router = Router();

router.get('/', getTasks);
router.get('/:id', getTaskById);
router.post('/', createTask);
router.put('/:id', updateTask);
router.patch('/:id/complete', toggleTaskComplete);
router.patch('/:id/toggle', toggleTaskComplete);
router.delete('/:id', deleteTask);

export default router;
