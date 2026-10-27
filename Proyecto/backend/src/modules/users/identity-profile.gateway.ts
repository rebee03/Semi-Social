import {
  AdminUpdateUserAttributesCommand,
  CognitoIdentityProviderClient,
  InitiateAuthCommand
} from '@aws-sdk/client-cognito-identity-provider';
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
  validateAndSync(userId: string, update: ProfileUpdate): Promise<(() => Promise<void>) | undefined>;
}

class LocalRdsIdentityProfileGateway implements IdentityProfileGateway {
  async validateAndSync(
    userId: string,
    update: ProfileUpdate
  ): Promise<(() => Promise<void>) | undefined> {
    const current = await query<{ password_md5: string }>(
      'SELECT password_md5 FROM users WHERE id = $1',
      [userId]
    );

    if (
      current.rowCount === 0
      || !verifyPassword(update.currentPassword, current.rows[0].password_md5)
    ) {
      throw new AppError(403, 'La contraseña actual es incorrecta', 'INVALID_CURRENT_PASSWORD');
    }
    return undefined;
  }
}

class CognitoIdentityProfileGateway implements IdentityProfileGateway {
  private client = new CognitoIdentityProviderClient({ region: env.AWS_REGION });

  async validateAndSync(
    userId: string,
    update: ProfileUpdate
  ): Promise<(() => Promise<void>) | undefined> {
    const result = await query<{ email: string; full_name: string; dpi: string }>(
      'SELECT email, full_name, dpi FROM users WHERE id = $1',
      [userId]
    );
    if (result.rowCount === 0) {
      throw new AppError(404, 'Usuario no encontrado', 'USER_NOT_FOUND');
    }

    const email = result.rows[0].email;
    try {
      await this.client.send(new InitiateAuthCommand({
        AuthFlow: 'USER_PASSWORD_AUTH',
        ClientId: env.COGNITO_CLIENT_ID,
        AuthParameters: { USERNAME: email, PASSWORD: update.currentPassword }
      }));
    } catch {
      throw new AppError(403, 'La contraseña actual es incorrecta', 'INVALID_CURRENT_PASSWORD');
    }

    try {
      await this.client.send(new AdminUpdateUserAttributesCommand({
        UserPoolId: env.COGNITO_USER_POOL_ID,
        Username: email,
        UserAttributes: [
          { Name: 'name', Value: update.fullName.trim() },
          { Name: 'custom:DPI', Value: update.dpi.trim() }
        ]
      }));
    } catch {
      throw new AppError(
        502,
        'No se pudo sincronizar el perfil con Cognito',
        'COGNITO_PROFILE_SYNC_FAILED'
      );
    }

    const previous = result.rows[0];
    return async () => {
      await this.client.send(new AdminUpdateUserAttributesCommand({
        UserPoolId: env.COGNITO_USER_POOL_ID,
        Username: email,
        UserAttributes: [
          { Name: 'name', Value: previous.full_name },
          { Name: 'custom:DPI', Value: previous.dpi }
        ]
      }));
    };
  }
}

export function getIdentityProfileGateway(): IdentityProfileGateway {
  return env.IDENTITY_PROFILE_PROVIDER === 'local-rds'
    ? new LocalRdsIdentityProfileGateway()
    : new CognitoIdentityProfileGateway();
}
