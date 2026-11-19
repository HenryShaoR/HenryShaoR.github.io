/**
 * Hobbies gallery data.
 *
 * To use real photos: drop image files into `public/hobbies/<hobby>/` and set
 * `src` to e.g. '/hobbies/photography/sunset.jpg'. Items without `src` render
 * as neutral gradient placeholders using `aspect` (width / height).
 */
export type GalleryImage = {
  src?: string;
  alt: string;
  caption?: string;
  /** Width / height ratio, used for placeholders and to reserve layout space. */
  aspect: number;
};

export type Hobby = {
  slug: string;
  title: string;
  blurb: string;
  /** Hue (0–360) for placeholder gradients. */
  hue: number;
  images: GalleryImage[];
};

export const hobbies: Hobby[] = [
  {
    slug: 'photography',
    title: 'Photography',
    blurb: 'Capturing places and landscape.',
    hue: 228,
    images: [
      { alt: 'Photography placeholder 1', aspect: 4 / 3 },
      { alt: 'Photography placeholder 2', aspect: 3 / 4 },
      { alt: 'Photography placeholder 3', aspect: 1 },
      { alt: 'Photography placeholder 4', aspect: 3 / 2 },
      { alt: 'Photography placeholder 5', aspect: 4 / 5 },
      { alt: 'Photography placeholder 6', aspect: 16 / 9 },
    ],
  },
  {
    slug: 'travelling',
    title: 'Travelling',
    blurb: 'Exploring new cities, cultures, and food.',
    hue: 190,
    images: [
      { alt: 'Travelling placeholder 1', aspect: 3 / 2 },
      { alt: 'Travelling placeholder 2', aspect: 4 / 5 },
      { alt: 'Travelling placeholder 3', aspect: 16 / 9 },
      { alt: 'Travelling placeholder 4', aspect: 1 },
      { alt: 'Travelling placeholder 5', aspect: 3 / 4 },
    ],
  },
  {
    slug: 'racing',
    title: 'Racing',
    blurb: 'Sim racing and go-karting.',
    hue: 12,
    images: [
      { alt: 'Racing placeholder 1', aspect: 16 / 9 },
      { alt: 'Racing placeholder 2', aspect: 1 },
      { alt: 'Racing placeholder 3', aspect: 3 / 4 },
      { alt: 'Racing placeholder 4', aspect: 3 / 2 },
      { alt: 'Racing placeholder 5', aspect: 4 / 3 },
    ],
  },
];
