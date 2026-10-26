CREATE UNIQUE INDEX IF NOT EXISTS users_cognito_sub_unique
  ON semi_social_g12.users (cognito_sub)
  WHERE cognito_sub IS NOT NULL;
