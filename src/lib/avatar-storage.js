import { supabase } from './supabase';

// Avatars live in the public Supabase Storage bucket "avatars" as `<userId>.<ext>` (one file per user; the
// URL saved in users.avatar_url adds `?v=` to bust caches).
export const AVATAR_BUCKET = 'avatars';
export const AVATAR_EXTENSIONS = ['jpg', 'png', 'webp'];

export const avatarPath = (userId, ext) => `${userId}.${ext}`;

/**
 * Deletes the user's avatar files in every format except `keepExt`. Removing a path that doesn't exist is
 * not an error. Returns the Storage error (or null) so callers decide whether a failure matters.
 */
export async function removeAvatarFiles(userId, { keepExt = null } = {}) {
  const paths = AVATAR_EXTENSIONS.filter((ext) => ext !== keepExt).map((ext) => avatarPath(userId, ext));
  try {
    const { error } = await supabase.storage.from(AVATAR_BUCKET).remove(paths);
    return error ?? null;
  } catch (err) {
    return err;
  }
}
