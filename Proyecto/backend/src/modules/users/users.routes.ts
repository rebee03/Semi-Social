import { Router } from "express";
import { z } from "zod";
import { query } from "../../database/pool";
import { requireAuth } from "../../middleware/auth";
import { AppError, asyncHandler } from "../../utils/http";
// import { getIdentityProfileGateway } from './identity-profile.gateway';
import { verifyPassword } from "../../utils/password";
import {
  CognitoIdentityProviderClient,
  AdminUpdateUserAttributesCommand,
} from "@aws-sdk/client-cognito-identity-provider";

const router = Router();
const cognitoClient = new CognitoIdentityProviderClient({
  region: process.env.AWS_REGION || "us-east-1",
});

const router = Router();
const identityProfile = getIdentityProfileGateway();

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  dpi: z.string().trim().min(4).max(30),
  currentPassword: z.string().min(1).max(128),
  profilePhotoKey: z.string().trim().max(500).optional(),
  profilePhotoUrl: z.string().trim().url().max(1_000).optional(),
});

interface UserRow {
  id: string;
  username: string;
  email: string;
  full_name: string;
  dpi: string;
  profile_image_key: string | null;
  profile_image_url: string | null;
}

function fullUser(user: UserRow) {
  return {
    id: user.id,
    fullName: user.full_name,
    username: user.username,
    email: user.email,
    dpi: user.dpi,
    photoUrl: user.profile_image_url,
  };
}

function publicUser(
  user: Pick<UserRow, "id" | "username" | "full_name" | "profile_image_url">,
) {
  return {
    id: user.id,
    fullName: user.full_name,
    username: user.username,
    photoUrl: user.profile_image_url,
  };
}

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (request, response) => {
    const result = await query<UserRow>(
      `SELECT id, username, email, full_name, dpi, profile_image_key, profile_image_url
     FROM users WHERE id = $1`,
      [request.authUser?.id],
    );

    if (result.rowCount === 0) {
      throw new AppError(404, "Usuario no encontrado", "USER_NOT_FOUND");
    }

    response.json(fullUser(result.rows[0]));
  }),
);

// router.put(
//   "/me",
//   requireAuth,
//   asyncHandler(async (request, response) => {
//     const input = updateProfileSchema.parse(request.body);
//     const userId = request.authUser?.id as string;
//     await identityProfile.validateAndSync(userId, input);

//     const result = await query<UserRow>(
//       `UPDATE users
//      SET full_name = $1,
//          dpi = $2,
//          profile_image_key = COALESCE($3, profile_image_key),
//          profile_image_url = COALESCE($4, profile_image_url),
//          updated_at = NOW()
//      WHERE id = $5
//      RETURNING id, username, email, full_name, dpi, profile_image_key, profile_image_url`,
//       [
//         input.fullName,
//         input.dpi,
//         input.profilePhotoKey,
//         input.profilePhotoUrl,
//         userId,
//       ],
//     );

//     response.json(fullUser(result.rows[0]));
//   }),
// );
router.put(
  "/me",
  requireAuth,
  asyncHandler(async (request, response) => {
    const input = updateProfileSchema.parse(request.body);
    const userId = request.authUser?.id as string;

    // 1. Obtener la contraseña actual encriptada y el correo desde la base de datos
    const currentUser = await query<{ password_md5: string; email: string }>(
      `SELECT password_md5, email FROM users WHERE id = $1`,
      [userId],
    );

    if (currentUser.rowCount === 0) {
      throw new AppError(404, "Usuario no encontrado", "USER_NOT_FOUND");
    }

    // 2. Verificar que la contraseña ingresada coincida con la guardada
    if (
      !verifyPassword(input.currentPassword, currentUser.rows[0].password_md5)
    ) {
      throw new AppError(
        403,
        "La contraseña actual es incorrecta",
        "INVALID_PASSWORD",
      );
    }

    // 3. Sincronizar los nuevos datos (Nombre y DPI) hacia Amazon Cognito
    const updateCognitoCommand = new AdminUpdateUserAttributesCommand({
      UserPoolId: process.env.COGNITO_USER_POOL_ID,
      Username: currentUser.rows[0].email,
      UserAttributes: [
        { Name: "name", Value: input.fullName.trim() },
        { Name: "custom:dpi", Value: input.dpi.trim() },
      ],
    });

    try {
      await cognitoClient.send(updateCognitoCommand);
    } catch (error) {
      console.error("Error al actualizar Cognito:", error);
      throw new AppError(
        500,
        "Error al sincronizar el perfil con el servidor de autenticación",
        "COGNITO_SYNC_ERROR",
      );
    }

    // 4. Actualizar los datos en la base de datos relacional (Amazon RDS)
    const result = await query<UserRow>(
      `UPDATE users
     SET full_name = $1,
         dpi = $2,
         profile_image_key = COALESCE($3, profile_image_key),
         profile_image_url = COALESCE($4, profile_image_url),
         updated_at = NOW()
     WHERE id = $5
     RETURNING id, username, email, full_name, dpi, profile_image_key, profile_image_url`,
      [
        input.fullName,
        input.dpi,
        input.profilePhotoKey,
        input.profilePhotoUrl,
        userId,
      ],
    );

    response.json(fullUser(result.rows[0]));
  }),
);

router.get(
  "/",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (request.query.scope !== "non-friends") {
      throw new AppError(
        400,
        "El scope solicitado no es valido",
        "INVALID_SCOPE",
      );
    }

    const result = await query<
      UserRow & { request_status: "none" | "sent" | "received" }
    >(
      `SELECT u.id, u.username, u.email, u.full_name, u.dpi,
            u.profile_image_key, u.profile_image_url,
            CASE
              WHEN sent.id IS NOT NULL THEN 'sent'
              WHEN received.id IS NOT NULL THEN 'received'
              ELSE 'none'
            END AS request_status
     FROM users u
     LEFT JOIN friend_requests sent
       ON sent.requester_id = $1 AND sent.addressee_id = u.id AND sent.status = 'pending'
     LEFT JOIN friend_requests received
       ON received.requester_id = u.id AND received.addressee_id = $1 AND received.status = 'pending'
     WHERE u.id <> $1
       AND u.email_verified = TRUE
       AND NOT EXISTS (
         SELECT 1 FROM friendships f
         WHERE f.user_a_id = LEAST($1::uuid, u.id)
           AND f.user_b_id = GREATEST($1::uuid, u.id)
       )
     ORDER BY u.full_name ASC`,
      [request.authUser?.id],
    );

    response.json(
      result.rows.map((user) => ({
        ...publicUser(user),
        requestStatus: user.request_status,
      })),
    );
  }),
);

export { router as usersRouter };
