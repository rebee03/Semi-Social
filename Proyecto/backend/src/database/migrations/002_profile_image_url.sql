ALTER TABLE semi_social_i2.users
  ADD COLUMN IF NOT EXISTS profile_image_url VARCHAR(1000);
