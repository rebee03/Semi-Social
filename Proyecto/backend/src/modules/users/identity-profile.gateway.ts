import { env } from '../../config/env';
import { query } from '../../database/pool';
import { AppError } from '../../utils/http';
import { verifyPassword } from '../../utils/password';

export interface ProfileUpdate {
  fullName: string;
  dpi: string;
  currentPassword: string;
  profilePhotoKey?: string;
  profilePhotoUrl?: string;
}

export interface IdentityProfileGateway {
  validateAndSync(userId: string, update: ProfileUpdate): Promise<void>;
}

class LocalRdsIdentityProfileGateway implements IdentityProfileGateway {
  async validateAndSync(userId: string, update: ProfileUpdate): Promise<void> {
    const current = await query<{ password_md5: string }>(
      'SELECT password_md5 FROM users WHERE id = $1',
      [userId]
    );

    if (current.rowCount === 0 || !verifyPassword(update.currentPassword, current.rows[0].password_md5)) {
      throw new AppError(403, 'La contraseña actual es incorrecta', 'INVALID_CURRENT_PASSWORD');
    }
  }
}

class PendingCognitoIdentityProfileGateway implements IdentityProfileGateway {
  async validateAndSync(_userId: string, _update: ProfileUpdate): Promise<void> {
    throw new AppError(
      503,
      'La sincronizacion de perfil con Cognito esta pendiente del Integrante 4',
      'COGNITO_PROFILE_SYNC_PENDING'
    );
  }
}

export function getIdentityProfileGateway(): IdentityProfileGateway {
  return env.IDENTITY_PROFILE_PROVIDER === 'local-rds'
    ? new LocalRdsIdentityProfileGateway()
    : new PendingCognitoIdentityProfileGateway();
}
