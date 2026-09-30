import { Request, Response } from 'express';
import db from '../config/db';
import { getUserId } from './authController';

// 1. Get All Tasks for a user
export const getTasks = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const { completed } = req.query;
    let query = 'SELECT * FROM tasks WHERE user_id = $1';
    const params: any[] = [userId];

    if (completed !== undefined) {
      const isCompleted = completed === 'true' || completed === '1';
      query += ' AND completed = $2 ORDER BY created_at DESC, id DESC';
      params.push(isCompleted);
    } else {
      query += ' ORDER BY created_at DESC, id DESC';
    }

    const result = await db.query(query, params);
    return res.status(200).json(result.rows);
  } catch (error: any) {
    console.error('Error in getTasks controller:', error);
    return res.status(500).json({ error: 'Error al obtener las tareas', details: error.message });
  }
};

// 2. Get Task by ID
export const getTaskById = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const result = await db.query('SELECT * FROM tasks WHERE id = $1 AND user_id = $2', [id, userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Tarea no encontrada o no pertenece al usuario' });
    }

    return res.status(200).json(result.rows[0]);
  } catch (error: any) {
    console.error('Error in getTaskById controller:', error);
    return res.status(500).json({ error: 'Error al obtener la tarea', details: error.message });
  }
};

// 3. Create Task
export const createTask = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { title, description, completed, created_at } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    if (!title || typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({ error: 'El título de la tarea es obligatorio' });
    }

    const isCompleted = completed === true || completed === 'true';
    const taskDescription = description || '';

    let result;
    if (created_at) {
      result = await db.query(
        'INSERT INTO tasks (user_id, title, description, completed, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [userId, title.trim(), taskDescription, isCompleted, created_at]
      );
    } else {
      result = await db.query(
        'INSERT INTO tasks (user_id, title, description, completed) VALUES ($1, $2, $3, $4) RETURNING *',
        [userId, title.trim(), taskDescription, isCompleted]
      );
    }

    return res.status(201).json({
      message: 'Tarea creada exitosamente',
      task: result.rows[0]
    });
  } catch (error: any) {
    console.error('Error in createTask controller:', error);
    return res.status(500).json({ error: 'Error al crear la tarea', details: error.message });
  }
};

// 4. Update Task
export const updateTask = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { title, description, completed } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    // Verify task exists and belongs to user
    const existing = await db.query('SELECT * FROM tasks WHERE id = $1 AND user_id = $2', [id, userId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Tarea no encontrada' });
    }

    const currentTask = existing.rows[0];
    const newTitle = title !== undefined ? title.trim() : currentTask.title;
    const newDescription = description !== undefined ? description : currentTask.description;
    const newCompleted = completed !== undefined ? (completed === true || completed === 'true') : currentTask.completed;

    const result = await db.query(
      'UPDATE tasks SET title = $1, description = $2, completed = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4 AND user_id = $5 RETURNING *',
      [newTitle, newDescription, newCompleted, id, userId]
    );

    return res.status(200).json({
      message: 'Tarea actualizada exitosamente',
      task: result.rows[0]
    });
  } catch (error: any) {
    console.error('Error in updateTask controller:', error);
    return res.status(500).json({ error: 'Error al actualizar la tarea', details: error.message });
  }
};

// 5. Toggle / Mark Task as Completed
export const toggleTaskComplete = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { completed } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const existing = await db.query('SELECT * FROM tasks WHERE id = $1 AND user_id = $2', [id, userId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Tarea no encontrada' });
    }

    const currentTask = existing.rows[0];
    const targetStatus = completed !== undefined ? (completed === true || completed === 'true') : !currentTask.completed;

    const result = await db.query(
      'UPDATE tasks SET completed = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND user_id = $3 RETURNING *',
      [targetStatus, id, userId]
    );

    return res.status(200).json({
      message: 'Estado de la tarea actualizado exitosamente',
      task: result.rows[0]
    });
  } catch (error: any) {
    console.error('Error in toggleTaskComplete controller:', error);
    return res.status(500).json({ error: 'Error al modificar estado de la tarea', details: error.message });
  }
};

// 6. Delete Task
export const deleteTask = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const result = await db.query('DELETE FROM tasks WHERE id = $1 AND user_id = $2 RETURNING id', [id, userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Tarea no encontrada' });
    }

    return res.status(200).json({
      message: 'Tarea eliminada exitosamente',
      id: result.rows[0].id
    });
  } catch (error: any) {
    console.error('Error in deleteTask controller:', error);
    return res.status(500).json({ error: 'Error al eliminar la tarea', details: error.message });
  }
};
