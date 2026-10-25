import { randomInt, randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { query, withTransaction } from "../../database/pool";
import { requireAuth } from "../../middleware/auth";
import { AppError, asyncHandler } from "../../utils/http";
import { createAccessToken } from "../../utils/jwt";
import { hashPassword, verifyPassword } from "../../utils/password";

import {
  CognitoIdentityProviderClient,
  SignUpCommand,
  ConfirmSignUpCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import {
  RekognitionClient,
  CompareFacesCommand,
} from "@aws-sdk/client-rekognition";

// Instancias de los clientes de AWS
const cognitoClient = new CognitoIdentityProviderClient({
  region: process.env.AWS_REGION || "us-east-1",
});
const rekognitionClient = new RekognitionClient({
  region: process.env.AWS_REGION || "us-east-1",
});

const router = Router();

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9_.-]+$/)
    .optional(),
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(320),
  dpi: z.string().trim().min(4).max(30),
  password: z.string().min(8).max(128),
  profilePhotoKey: z.string().trim().max(500),
  profilePhotoUrl: z.string().trim().url().max(1_000),
});

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1).max(128),
});

const verifySchema = z.object({
  username: z.string().trim().min(1),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
});

const faceLoginSchema = z.object({
  username: z.string().trim().min(1),
  image: z.string().trim().min(1), // base64
});

const resendSchema = z.object({ username: z.string().trim().min(1) });

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function usernameFromEmail(email: string): string {
  const localPart = email.split("@")[0] ?? "usuario";
  const normalized = localPart.toLowerCase().replace(/[^a-z0-9_.-]/g, "-");
  return normalized.slice(0, 50) || `usuario-${randomUUID().slice(0, 8)}`;
}

async function chooseUsername(
  requested: string | undefined,
  email: string,
): Promise<string> {
  const preferred = requested ?? usernameFromEmail(email);
  const existing = await query("SELECT 1 FROM users WHERE username = $1", [
    preferred,
  ]);

  if (existing.rowCount === 0) {
    return preferred;
  }

  if (requested) {
    throw new AppError(
      409,
      "El nombre de usuario ya existe",
      "USERNAME_EXISTS",
    );
  }

  return `${preferred.slice(0, 40)}-${randomUUID().slice(0, 8)}`;
}

function publicUser(user: {
  id: string;
  username: string;
  email: string;
  full_name: string;
  dpi: string;
  profile_image_key: string | null;
  profile_image_url?: string | null;
  email_verified: boolean;
  created_at?: Date;
}) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.full_name,
    dpi: user.dpi,
    photoUrl: user.profile_image_url ?? null,
  };
}

// router.post(
//   "/register",
//   asyncHandler(async (request, response) => {
//     const input = registerSchema.parse(request.body);
//     const email = normalizeEmail(input.email);
//     const username = await chooseUsername(input.username, email);
//     const userId = randomUUID();
//     const verificationCode = String(randomInt(0, 1_000_000)).padStart(6, "0");

//     const result = await withTransaction(async (client) => {
//       const inserted = await client.query<{
//         id: string;
//         username: string;
//         email: string;
//         full_name: string;
//         dpi: string;
//         profile_image_key: string | null;
//         email_verified: boolean;
//         created_at: Date;
//       }>(
//         `INSERT INTO users
//         (id, username, email, full_name, dpi, password_md5, profile_image_key, profile_image_url)
//        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
//        RETURNING id, username, email, full_name, dpi, profile_image_key, profile_image_url,
//                  email_verified, created_at`,
//         [
//           userId,
//           username,
//           email,
//           input.fullName.trim(),
//           input.dpi.trim(),
//           hashPassword(input.password),
//           input.profilePhotoKey,
//           input.profilePhotoUrl,
//         ],
//       );

//       await client.query(
//         `INSERT INTO email_verifications (id, user_id, code, expires_at)
//        VALUES ($1, $2, $3, NOW() + INTERVAL '15 minutes')`,
//         [randomUUID(), userId, verificationCode],
//       );

//       return inserted.rows[0];
//     });

//     response.status(201).json({
//       message:
//         process.env.NODE_ENV !== "production"
//           ? `Usuario registrado. Codigo local: ${verificationCode}`
//           : "Usuario registrado. Revisa tu correo para verificar la cuenta.",
//     });
//   }),
// );

router.post(
  "/register",
  asyncHandler(async (request, response) => {
    const input = registerSchema.parse(request.body);
    const email = normalizeEmail(input.email);
    const username = await chooseUsername(input.username, email);

    // 1. Registrar al usuario en Amazon Cognito
    const signUpCommand = new SignUpCommand({
      ClientId: process.env.COGNITO_CLIENT_ID,
      Username: email, // Usamos el correo porque lo configuraste como identificador de login
      Password: input.password,
      UserAttributes: [
        { Name: "name", Value: input.fullName.trim() },
        { Name: "custom:dpi", Value: input.dpi.trim() }, // Atributo personalizado creado en consola
      ],
    });

    // AWS lanzará un error si el correo ya existe o la contraseña es muy débil
    const cognitoResponse = await cognitoClient.send(signUpCommand);

    // Usamos el 'sub' (UUID único de Cognito) como ID en nuestra base de datos local
    const userId = cognitoResponse.UserSub || randomUUID();

    // 2. Guardar el reflejo del usuario en Amazon RDS (Base de datos del Integrante 2)
    const result = await withTransaction(async (client) => {
      const inserted = await client.query<{
        id: string;
        username: string;
        email: string;
        full_name: string;
        dpi: string;
        profile_image_key: string | null;
        email_verified: boolean;
        created_at: Date;
      }>(
        `INSERT INTO users 
        (id, username, email, full_name, dpi, password_md5, profile_image_key, profile_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, username, email, full_name, dpi, profile_image_key, profile_image_url, 
                 email_verified, created_at`,
        [
          userId,
          username,
          email,
          input.fullName.trim(),
          input.dpi.trim(),
          hashPassword(input.password), // RDS sigue guardando el hash local por seguridad
          input.profilePhotoKey,
          input.profilePhotoUrl,
        ],
      );

      return inserted.rows[0];
    });

    response.status(201).json({
      message:
        "Usuario registrado exitosamente en Cognito y RDS. Revisa tu correo para verificar la cuenta.",
    });
  }),
);

// router.post(
//   "/confirm",
//   asyncHandler(async (request, response) => {
//     const input = verifySchema.parse(request.body);

//     const result = await withTransaction(async (client) => {
//       const verification = await client.query<{ user_id: string }>(
//         `SELECT ev.user_id
//        FROM email_verifications ev
//        INNER JOIN users u ON u.id = ev.user_id
//        WHERE LOWER(u.username) = LOWER($1)
//          AND ev.code = $2
//          AND ev.consumed_at IS NULL
//          AND ev.expires_at > NOW()
//        ORDER BY ev.created_at DESC
//        LIMIT 1
//        FOR UPDATE OF ev`,
//         [input.username, input.code],
//       );

//       if (verification.rowCount === 0) {
//         throw new AppError(
//           400,
//           "Codigo de verificacion invalido o vencido",
//           "INVALID_VERIFICATION_CODE",
//         );
//       }

//       await client.query(
//         "UPDATE email_verifications SET consumed_at = NOW() WHERE user_id = $1 AND code = $2",
//         [verification.rows[0].user_id, input.code],
//       );
//       const updated = await client.query<{
//         id: string;
//         username: string;
//         email: string;
//         full_name: string;
//         dpi: string;
//         profile_image_key: string | null;
//         profile_image_url: string | null;
//         email_verified: boolean;
//       }>(
//         `UPDATE users SET email_verified = TRUE, updated_at = NOW()
//        WHERE id = $1
//        RETURNING id, username, email, full_name, dpi, profile_image_key,
//                  profile_image_url, email_verified`,
//         [verification.rows[0].user_id],
//       );

//       return updated.rows[0];
//     });

//     response.json({ message: "Correo verificado" });
//   }),
// );
router.post(
  "/confirm",
  asyncHandler(async (request, response) => {
    const input = verifySchema.parse(request.body);

    // 1. Enviar el código a Amazon Cognito para verificar
    const confirmCommand = new ConfirmSignUpCommand({
      ClientId: process.env.COGNITO_CLIENT_ID,
      Username: input.username, // El frontend enviará el correo aquí
      ConfirmationCode: input.code,
    });

    await cognitoClient.send(confirmCommand);

    // 2. Si Cognito acepta el código, actualizamos nuestra base de datos local
    const result = await query(
      `UPDATE users SET email_verified = TRUE, updated_at = NOW()
     WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1)
     RETURNING id, username, email, full_name, dpi, profile_image_key, profile_image_url, email_verified`,
      [input.username],
    );

    if (result.rowCount === 0) {
      throw new AppError(
        404,
        "Usuario verificado en AWS, pero no encontrado localmente",
        "USER_NOT_FOUND",
      );
    }

    response.json({ message: "Correo verificado exitosamente." });
  }),
);

// router.post(
//   "/resend-code",
//   asyncHandler(async (request, response) => {
//     const { username } = resendSchema.parse(request.body);
//     const user = await query<{ id: string }>(
//       "SELECT id FROM users WHERE LOWER(username) = LOWER($1)",
//       [username],
//     );
//     if (user.rowCount === 0) {
//       throw new AppError(404, "Usuario no encontrado", "USER_NOT_FOUND");
//     }

//     const verificationCode = String(randomInt(0, 1_000_000)).padStart(6, "0");
//     await query(
//       `INSERT INTO email_verifications (id, user_id, code, expires_at)
//      VALUES ($1, $2, $3, NOW() + INTERVAL '15 minutes')`,
//       [randomUUID(), user.rows[0].id, verificationCode],
//     );
//     response.json({
//       message: `Codigo reenviado. Codigo local: ${verificationCode}`,
//     });
//   }),
// );
router.post(
  "/resend-code",
  asyncHandler(async (request, response) => {
    const { username } = resendSchema.parse(request.body);

    // Le decimos a Cognito que vuelva a enviar el correo
    const resendCommand = new ResendConfirmationCodeCommand({
      ClientId: process.env.COGNITO_CLIENT_ID,
      Username: username,
    });

    await cognitoClient.send(resendCommand);
    response.json({ message: "Código reenviado exitosamente a tu correo." });
  }),
);

// router.post(
//   "/login",
//   asyncHandler(async (request, response) => {
//     const input = loginSchema.parse(request.body);
//     const identifier = input.username.trim().toLowerCase();
//     const result = await query<{
//       id: string;
//       username: string;
//       email: string;
//       full_name: string;
//       dpi: string;
//       profile_image_key: string | null;
//       profile_image_url: string | null;
//       password_md5: string;
//       email_verified: boolean;
//     }>(
//       `SELECT id, username, email, full_name, dpi, profile_image_key, profile_image_url,
//             password_md5, email_verified
//      FROM users
//      WHERE LOWER(email) = $1 OR LOWER(username) = $1
//      LIMIT 1`,
//       [identifier],
//     );

//     if (
//       result.rowCount === 0 ||
//       !verifyPassword(input.password, result.rows[0].password_md5)
//     ) {
//       throw new AppError(401, "Credenciales invalidas", "INVALID_CREDENTIALS");
//     }

//     if (!result.rows[0].email_verified) {
//       throw new AppError(
//         403,
//         "La cuenta debe verificarse por correo",
//         "EMAIL_NOT_VERIFIED",
//       );
//     }

//     const user = result.rows[0];
//     response.json({
//       token: createAccessToken({
//         id: user.id,
//         username: user.username,
//         email: user.email,
//       }),
//       user: publicUser(user),
//     });
//   }),
// );

// router.post("/face-login", (_request, response) => {
//   response.status(501).json({
//     message:
//       "El login facial con Rekognition esta pendiente de los Integrantes 3 y 4",
//   });
// });

router.post(
  "/login",
  asyncHandler(async (request, response) => {
    const input = loginSchema.parse(request.body);

    // 1. Pedirle a Amazon Cognito que autentique al usuario de forma segura
    const loginCommand = new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      AuthParameters: {
        USERNAME: input.username, // Cognito validará si es el correo o usuario
        PASSWORD: input.password,
      },
      ClientId: process.env.COGNITO_CLIENT_ID,
    });

    let cognitoResponse;
    try {
      cognitoResponse = await cognitoClient.send(loginCommand);
    } catch (error: any) {
      // Si Cognito detecta que el usuario no ha verificado su correo, lanzamos el error que el frontend espera
      if (error.name === "UserNotConfirmedException") {
        throw new AppError(
          403,
          "Debes verificar tu correo antes de iniciar sesión",
          "EMAIL_NOT_VERIFIED",
        );
      }
      // Para cualquier otro error (contraseña incorrecta, usuario no existe)
      throw new AppError(401, "Credenciales inválidas", "INVALID_CREDENTIALS");
    }

    // 2. Traer los datos públicos del usuario desde RDS para mandarlos al frontend
    const identifier = input.username.trim().toLowerCase();
    const result = await query<{
      id: string;
      username: string;
      email: string;
      full_name: string;
      dpi: string;
      profile_image_key: string | null;
      profile_image_url: string | null;
      password_md5: string;
      email_verified: boolean;
    }>(
      `SELECT id, username, email, full_name, dpi, profile_image_key, profile_image_url,
            password_md5, email_verified
     FROM users
     WHERE LOWER(email) = $1 OR LOWER(username) = $1
     LIMIT 1`,
      [identifier],
    );

    if (result.rowCount === 0) {
      throw new AppError(
        404,
        "Usuario autenticado en Cognito pero no encontrado en la base de datos local",
        "USER_NOT_FOUND",
      );
    }

    // 3. Extraer el JWT oficial que nos generó Amazon Cognito
    const token =
      cognitoResponse.AuthenticationResult?.IdToken ||
      cognitoResponse.AuthenticationResult?.AccessToken;

    // 4. Enviar el token de Cognito y los datos del usuario al frontend
    const user = result.rows[0];
    response.json({
      token: token,
      user: publicUser(user),
    });
  }),
);

router.post(
  "/face-login",
  asyncHandler(async (request, response) => {
    const input = faceLoginSchema.parse(request.body);

    // 1. Buscar al usuario en la BD para saber cuál es su foto de perfil
    const result = await query(
      `SELECT id, username, email, full_name, dpi, profile_image_key, profile_image_url, email_verified
     FROM users
     WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1)
     LIMIT 1`,
      [input.username],
    );

    if (result.rowCount === 0)
      throw new AppError(404, "Usuario no encontrado", "USER_NOT_FOUND");
    const user = result.rows[0];
    if (!user.profile_image_key)
      throw new AppError(
        400,
        "El usuario no tiene foto de perfil registrada",
        "NO_PROFILE_PHOTO",
      );

    // Limpiamos el string base64 que manda el frontend y lo convertimos a Bytes
    const base64Data = input.image.replace(/^data:image\/\w+;base64,/, "");
    const imageBuffer = Buffer.from(base64Data, "base64");

    // 2. Enviar a Amazon Rekognition
    const compareCommand = new CompareFacesCommand({
      SourceImage: {
        S3Object: {
          Bucket: "semi1proyecto-g#", // NOTA: Cambia el # por tu número de grupo cuando lo sepas
          Name: user.profile_image_key,
        },
      },
      TargetImage: { Bytes: imageBuffer },
      SimilarityThreshold: 90, // Debe ser 90% igual o superior para dejarlo entrar
    });

    try {
      const rekognitionResponse = await rekognitionClient.send(compareCommand);

      if (
        !rekognitionResponse.FaceMatches ||
        rekognitionResponse.FaceMatches.length === 0
      ) {
        throw new AppError(
          401,
          "El rostro no coincide con la foto de perfil",
          "FACE_NOT_MATCHED",
        );
      }

      // 3. Generar token. (El contrato permite usar el JWT local propio para el face-login)
      const token = createAccessToken({
        id: user.id,
        username: user.username,
        email: user.email,
      });

      response.json({
        token: token,
        user: publicUser(user),
      });
    } catch (error: any) {
      console.error("Error en Rekognition:", error);
      throw new AppError(
        401,
        "Error al verificar el rostro. Asegúrate de estar en un lugar iluminado.",
        "FACE_VERIFICATION_FAILED",
      );
    }
  }),
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (request, response) => {
    const result = await query<{
      id: string;
      username: string;
      email: string;
      full_name: string;
      dpi: string;
      profile_image_key: string | null;
      profile_image_url: string | null;
      email_verified: boolean;
      created_at: Date;
    }>(
      `SELECT id, username, email, full_name, dpi, profile_image_key, profile_image_url,
            email_verified, created_at
     FROM users WHERE id = $1`,
      [request.authUser?.id],
    );

    if (result.rowCount === 0) {
      throw new AppError(404, "Usuario no encontrado", "USER_NOT_FOUND");
    }

    response.json(publicUser(result.rows[0]));
  }),
);

export { router as authRouter };
