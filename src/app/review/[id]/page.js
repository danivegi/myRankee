import { cache } from 'react';
import { notFound } from 'next/navigation';
import { inter } from '@/lib/fonts';
import Navbar from '@/app/components/Navbar';
import { loadReview, publicReview, reviewExcerpt, reviewTitle } from '@/lib/review-detail';
import { parseDbDate } from '@/lib/dateUtils';
import ReviewView from './ReviewView';

// Public page: rendered with no viewer (nothing personal in the HTML); the client adds the viewer's like state,
// blocking and the comment box. Shared by generateMetadata and the page (one query per request).
const getReview = cache((id) => loadReview(id));

const DATE_FORMAT = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Madrid',
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const review = await getReview(id).catch(() => null);
  if (!review) return { title: 'Reseña no encontrada' };

  const title = `${reviewTitle(review)} · myRankee`;
  const description = reviewExcerpt(review.content);
  // The image is ./opengraph-image.js (Next adds og:image itself); X falls back to og:image.
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/review/${review.id}` },
    openGraph: {
      type: 'article',
      title,
      description,
      url: `/review/${review.id}`,
      siteName: 'myRankee',
      publishedTime: parseDbDate(review.created_at)?.toISOString(),
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function ReviewPage({ params }) {
  const { id } = await params;
  const review = await getReview(id);
  if (!review) notFound();

  const created = parseDbDate(review.created_at);
  return (
    <div className={`${inter.className} min-h-screen bg-[#0A0A0A] w-full`}>
      <Navbar />
      <ReviewView
        initialReview={publicReview(review)}
        dateLabel={created ? DATE_FORMAT.format(created) : ''}
      />
    </div>
  );
}
