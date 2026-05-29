-- Migration 013: Normalize user roles to admin/regular

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS role text;

UPDATE profiles
SET role = 'regular'
WHERE role IS NULL OR role = '';

UPDATE profiles
SET role = 'admin', tier = 'pro'
WHERE lower(email) = 'goyalharshit79@gmail.com';
