import Navbar from '@/app/components/Navbar';
import { ProfileSkeleton } from '@/app/components/Skeletons';

// Shown while the server loads the public profile (navigations and the first paint of a visit).
export default function ProfileLoading() {
  return (
    <>
      <Navbar />
      <ProfileSkeleton />
    </>
  );
}
