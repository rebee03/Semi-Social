import { config } from '../config';
import * as real from './real';
import * as mock from './mock';

// Toda la app importa `api` desde aquí. Cambiar VITE_USE_MOCK alterna entre datos simulados y AWS.
export const api = config.useMock ? mock : real;
export { mock };
