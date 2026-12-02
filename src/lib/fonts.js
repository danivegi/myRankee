import { Anton, Inter } from 'next/font/google';

// The site's two Google fonts, declared once (next/font self-hosts them). Pages and components import these
// instead of calling Anton()/Inter() themselves. Geist Mono (`font-mono`) is set up in the root layout.
export const anton = Anton({ weight: '400', subsets: ['latin'], display: 'swap' });
export const inter = Inter({ subsets: ['latin'], display: 'swap' });
