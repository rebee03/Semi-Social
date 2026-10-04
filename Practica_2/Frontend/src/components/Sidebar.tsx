import React from 'react';
import { NavLink } from 'react-router-dom';
import { CheckSquare, FolderArchive, User } from 'lucide-react';

export const Sidebar: React.FC = () => {
  const navItems = [
    {
      to: '/tasks',
      label: 'Tareas',
      icon: <CheckSquare size={18} />
    },
    {
      to: '/files',
      label: 'Archivos',
      icon: <FolderArchive size={18} />
    },
    {
      to: '/profile',
      label: 'Mi Perfil',
      icon: <User size={18} />
    }
  ];

  return (
    <aside
      style={{
        width: '230px',
        borderRight: '1px solid var(--border-color)',
        backgroundColor: 'var(--bg-sidebar)',
        display: 'flex',
        flexDirection: 'column',
        padding: '1.25rem 0.75rem'
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              padding: '0.65rem 0.85rem',
              borderRadius: 'var(--radius-md)',
              textDecoration: 'none',
              fontWeight: 500,
              fontSize: '0.9rem',
              transition: 'var(--transition)',
              backgroundColor: isActive ? 'var(--c-accent-light)' : 'transparent',
              color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
              borderLeft: isActive ? '3px solid var(--c-accent)' : '3px solid transparent'
            })}
          >
            <span style={{ color: 'inherit' }}>{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </aside>
  );
};
