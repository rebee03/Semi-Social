import { useState } from 'react';
import { IconEye, IconEyeOff } from './icons';

/**
 * Campo de texto redondeado con ícono a la izquierda.
 * Si type="password", agrega el botón para mostrar u ocultar la contraseña.
 */
export default function Field({ icon: Icon, label, type = 'text', ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <label className="ifield">
      <span className="sr-only">{label}</span>
      {Icon && <Icon className="ifield-icon" />}
      <input
        type={isPassword && visible ? 'text' : type}
        placeholder={label}
        {...inputProps}
      />
      {isPassword && (
        <button
          type="button"
          className="ifield-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
          {visible ? <IconEyeOff /> : <IconEye />}
        </button>
      )}
    </label>
  );
}
