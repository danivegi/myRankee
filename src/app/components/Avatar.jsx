import Image from 'next/image';
import { inter } from '@/lib/fonts';
import { avatarInitials } from '@/lib/avatar-initials';

/** Share of the avatar's size used by the initials (the app uses the same ratio). */
const INITIALS_SCALE = 0.4;

/**
 * A user's photo, or a solid purple circle with their initials (white Inter bold, two letters: see
 * `avatarInitials`). Same look as the mobile app's Avatar. `loading="eager"` for avatars in the first viewport
 * (profile header); lazy elsewhere.
 */
export default function Avatar({ user, size = 40, className = '', loading }) {
  const px = `${size}px`;

  if (user?.avatar_url) {
    return (
      <div
        className={`rounded-full overflow-hidden flex-shrink-0 relative ${className}`}
        style={{ width: px, height: px }}
      >
        <Image
          src={user.avatar_url}
          alt={user.username ?? ''}
          fill
          className="object-cover"
          sizes={px}
          loading={loading}
        />
      </div>
    );
  }

  return (
    <div
      className={`${inter.className} rounded-full bg-[#A855F7] flex items-center justify-center font-bold text-white leading-none flex-shrink-0 select-none ${className}`}
      style={{ width: px, height: px, fontSize: `${Math.round(size * INITIALS_SCALE)}px` }}
      aria-hidden="true"
    >
      {avatarInitials(user ?? {})}
    </div>
  );
}
