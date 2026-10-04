import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchTasks, createTask, updateTask, toggleTaskCompleted, deleteTask } from '../services/api';
import { Task } from '../types';
import { Modal } from '../components/Modal';
import {
  CheckSquare,
  Square,
  Plus,
  Search,
  Calendar,
  Clock,
  Edit2,
  Trash2,
  CheckCircle2,
  ListTodo,
  AlertCircle
} from 'lucide-react';

export const TasksPage: React.FC = () => {
  const { user, showToast } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');

  // Create / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Confirm State
  const [deletingTaskId, setDeletingTaskId] = useState<number | null>(null);

  const loadTasks = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const data = await fetchTasks(user.id);
      setTasks(data);
    } catch (err: any) {
      showToast(err.message || 'Error al cargar las tareas', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [user]);

  const handleOpenCreateModal = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setIsModalOpen(true);
  };

  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;

    setIsSubmitting(true);
    try {
      if (editingTask) {
        const res = await updateTask(editingTask.id, {
          userId: user.id,
          title: title.trim(),
          description: description.trim(),
          completed: editingTask.completed
        });
        setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? res.task : t)));
        showToast('Tarea actualizada correctamente', 'success');
      } else {
        const res = await createTask({
          userId: user.id,
          title: title.trim(),
          description: description.trim(),
          completed: false
        });
        setTasks((prev) => [res.task, ...prev]);
        showToast('Tarea creada exitosamente', 'success');
      }
      setIsModalOpen(false);
    } catch (err: any) {
      showToast(err.message || 'Error al guardar la tarea', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleComplete = async (task: Task) => {
    if (!user) return;
    const targetStatus = !task.completed;

    // Optimistic Update
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, completed: targetStatus } : t))
    );

    try {
      await toggleTaskCompleted(task.id, user.id, targetStatus);
    } catch (err: any) {
      // Rollback
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, completed: !targetStatus } : t))
      );
      showToast(err.message || 'Error al actualizar el estado', 'error');
    }
  };

  const handleDeleteTask = async (id: number) => {
    if (!user) return;
    try {
      await deleteTask(id, user.id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      showToast('Tarea eliminada correctamente', 'success');
      setDeletingTaskId(null);
    } catch (err: any) {
      showToast(err.message || 'Error al eliminar la tarea', 'error');
    }
  };

  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;
    if (statusFilter === 'pending') return !t.completed;
    if (statusFilter === 'completed') return t.completed;
    return true;
  });

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const pendingTasks = totalTasks - completedTasks;

  return (
    <div className="page-container animate-fade">
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.75rem'
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.2rem' }}>Gestor de Tareas</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Administra tus tareas y actividades pendientes
          </p>
        </div>

        <button onClick={handleOpenCreateModal} className="btn btn-primary">
          <Plus size={16} />
          Nueva Tarea
        </button>
      </div>

      {/* Stat Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem'
        }}
      >
        <div className="card" style={{ padding: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total</span>
              <h3 style={{ fontSize: '1.5rem', marginTop: '0.2rem' }}>{totalTasks}</h3>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
              }}
            >
              <ListTodo size={20} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Pendientes</span>
              <h3 style={{ fontSize: '1.5rem', marginTop: '0.2rem', color: 'var(--warning)' }}>
                {pendingTasks}
              </h3>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--warning-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--warning)'
              }}
            >
              <Clock size={20} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Completadas</span>
              <h3 style={{ fontSize: '1.5rem', marginTop: '0.2rem', color: 'var(--success)' }}>
                {completedTasks}
              </h3>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--success-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--success)'
              }}
            >
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        className="panel"
        style={{
          padding: '0.75rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.25rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: '220px' }}>
          <Search size={16} color="var(--text-muted)" />
          <input
            type="text"
            className="form-input"
            placeholder="Buscar tarea..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ border: 'none', background: 'transparent', padding: '0.35rem 0.5rem' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <button
            onClick={() => setStatusFilter('all')}
            className={`btn ${statusFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
          >
            Todas ({totalTasks})
          </button>
          <button
            onClick={() => setStatusFilter('pending')}
            className={`btn ${statusFilter === 'pending' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
          >
            Pendientes ({pendingTasks})
          </button>
          <button
            onClick={() => setStatusFilter('completed')}
            className={`btn ${statusFilter === 'completed' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
          >
            Completadas ({completedTasks})
          </button>
        </div>
      </div>

      {/* Task List */}
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
          Cargando tareas...
        </div>
      ) : filteredTasks.length === 0 ? (
        <div
          className="panel"
          style={{
            textAlign: 'center',
            padding: '3.5rem 1.5rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem'
          }}
        >
          <CheckSquare size={32} color="var(--text-muted)" />
          <h3 style={{ fontSize: '1.15rem' }}>No hay tareas registradas</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            {searchQuery
              ? 'No se encontraron resultados para la búsqueda.'
              : 'Empieza creando una nueva tarea para llevar el control de tus actividades.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {filteredTasks.map((task) => (
            <div
              key={task.id}
              className="card"
              style={{
                padding: '1rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                opacity: task.completed ? 0.7 : 1,
                borderLeft: task.completed ? '3px solid var(--success)' : '3px solid var(--c-accent)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem', flex: 1 }}>
                <button
                  onClick={() => handleToggleComplete(task)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: task.completed ? 'var(--success)' : 'var(--text-muted)',
                    marginTop: '2px'
                  }}
                  title={task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}
                >
                  {task.completed ? <CheckSquare size={20} /> : <Square size={20} />}
                </button>

                <div>
                  <h4
                    style={{
                      fontSize: '0.975rem',
                      fontWeight: 600,
                      textDecoration: task.completed ? 'line-through' : 'none',
                      color: task.completed ? 'var(--text-muted)' : 'var(--text-primary)',
                      marginBottom: '0.2rem'
                    }}
                  >
                    {task.title}
                  </h4>
                  {task.description && (
                    <p
                      style={{
                        fontSize: '0.85rem',
                        color: 'var(--text-secondary)',
                        marginBottom: '0.4rem',
                        lineHeight: 1.4
                      }}
                    >
                      {task.description}
                    </p>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      fontSize: '0.75rem',
                      color: 'var(--text-muted)'
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Calendar size={12} />
                      {new Date(task.created_at).toLocaleDateString()}
                    </span>
                    <span className={`badge ${task.completed ? 'badge-success' : 'badge-warning'}`}>
                      {task.completed ? 'Completada' : 'Pendiente'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <button
                  onClick={() => handleOpenEditModal(task)}
                  className="btn btn-secondary btn-icon"
                  title="Editar tarea"
                >
                  <Edit2 size={15} />
                </button>
                <button
                  onClick={() => setDeletingTaskId(task.id)}
                  className="btn btn-danger btn-icon"
                  title="Eliminar tarea"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTask ? 'Editar Tarea' : 'Nueva Tarea'}
      >
        <form onSubmit={handleSubmitTask}>
          <div className="form-group">
            <label className="form-label">Título de la Tarea *</label>
            <input
              type="text"
              className="form-input"
              placeholder="Escribe el título..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label">Descripción (Opcional)</label>
            <textarea
              className="form-input"
              rows={3}
              placeholder="Detalles de la tarea..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando...' : editingTask ? 'Guardar Cambios' : 'Crear Tarea'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deletingTaskId !== null}
        onClose={() => setDeletingTaskId(null)}
        title="Confirmar Eliminación"
        maxWidth="400px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: '#f87171' }}>
            <AlertCircle size={24} />
            <span style={{ fontWeight: 600 }}>¿Deseas eliminar esta tarea?</span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Esta acción no se puede deshacer.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '0.5rem' }}>
            <button className="btn btn-secondary" onClick={() => setDeletingTaskId(null)}>
              Cancelar
            </button>
            <button
              className="btn btn-danger"
              onClick={() => deletingTaskId && handleDeleteTask(deletingTaskId)}
            >
              Eliminar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
