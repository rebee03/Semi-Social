import { env } from "../config/env";
import { AppError } from "../utils/http";
import { type AuthUser, verifyAccessToken } from "../utils/jwt";
import { CognitoJwtVerifier } from "aws-jwt-verify";

export interface TokenVerifier {
  verify(token: string): Promise<AuthUser>;
}

class LocalJwtTokenVerifier implements TokenVerifier {
  async verify(token: string): Promise<AuthUser> {
    return verifyAccessToken(token);
  }
}

// Nueva clase que reemplaza a PendingCognitoTokenVerifier
class CognitoTokenVerifier implements TokenVerifier {
  // Inicializamos el verificador de AWS con tus credenciales
  private verifier = CognitoJwtVerifier.create({
    userPoolId: process.env.COGNITO_USER_POOL_ID || "TU_POOL_ID",
    tokenUse: "id", // Usamos "id" para tener acceso a los atributos del perfil (email, dpi, etc.)
    clientId: process.env.COGNITO_CLIENT_ID || "TU_CLIENT_ID",
  });

  async verify(token: string): Promise<AuthUser> {
    try {
      // Esta función descarga las llaves públicas de AWS automáticamente
      // y verifica la firma criptográfica y la fecha de expiración.
      const payload = await this.verifier.verify(token);

      // Mapeamos los datos de Cognito a la interfaz AuthUser que espera el Integrante 2
      return {
        id: payload.sub, // 'sub' es el ID único del usuario en Cognito
        username: (payload["cognito:username"] || payload.email) as string,
      } as AuthUser;
    } catch (error) {
      console.error("Error validando token de Cognito:", error);
      throw new AppError(
        401,
        "Token de Cognito inválido o expirado",
        "COGNITO_VERIFIER_FAILED",
      );
    }
  }
}

export function getTokenVerifier(): TokenVerifier {
  // Si en el archivo .env el proveedor es local, usa el JWT normal,
  // de lo contrario, ¡usa Amazon Cognito!
  return env.AUTH_TOKEN_PROVIDER === "local-jwt"
    ? new LocalJwtTokenVerifier()
    : new CognitoTokenVerifier();
}

export function bearerToken(header: string | undefined): string {
  if (!header?.startsWith("Bearer ")) {
    throw new AppError(401, "Se requiere un token Bearer", "AUTH_REQUIRED");
  }

  return header.slice("Bearer ".length);
}
