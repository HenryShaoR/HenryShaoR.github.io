/**
 * Hobbies gallery data.
 *
 * To use real photos: drop image files into `public/images/hobbies/<hobby>/` and set
 * `src` to e.g. '/images/hobbies/photography/sunset.jpg'. Items without `src` render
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
  /** Hue (0-360) for placeholder gradients. */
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
      { src: '/images/hobbies/photography/01.webp', alt: 'Photography 01', aspect: 1.5 },
      { src: '/images/hobbies/photography/02.webp', alt: 'Photography 02', aspect: 0.6667 },
      { src: '/images/hobbies/photography/03.webp', alt: 'Photography 03', aspect: 1.5 },
      { src: '/images/hobbies/photography/04.webp', alt: 'Photography 04', aspect: 1.5 },
      { src: '/images/hobbies/photography/05.webp', alt: 'Photography 05', aspect: 1.5 },
      { src: '/images/hobbies/photography/06.webp', alt: 'Photography 06', aspect: 1.5 },
      { src: '/images/hobbies/photography/07.webp', alt: 'Photography 07', aspect: 1.5 },
      { src: '/images/hobbies/photography/08.webp', alt: 'Photography 08', aspect: 1.5 },
      { src: '/images/hobbies/photography/09.webp', alt: 'Photography 09', aspect: 1.5 },
    ],
  },
  {
    slug: 'travelling',
    title: 'Travelling',
    blurb: 'Exploring new cities, cultures, and food.',
    hue: 190,
    images: [
      { src: '/images/hobbies/travelling/01.webp', alt: 'Travelling 01', aspect: 1.5 },
      { src: '/images/hobbies/travelling/02.webp', alt: 'Travelling 02', aspect: 1.3333 },
      { src: '/images/hobbies/travelling/03.webp', alt: 'Travelling 03', aspect: 0.6667 },
      { src: '/images/hobbies/travelling/04.webp', alt: 'Travelling 04', aspect: 1.5 },
      { src: '/images/hobbies/travelling/05.webp', alt: 'Travelling 05', aspect: 1.5 },
      { src: '/images/hobbies/travelling/06.webp', alt: 'Travelling 06', aspect: 1.5 },
      { src: '/images/hobbies/travelling/07.webp', alt: 'Travelling 07', aspect: 1.5 },
      { src: '/images/hobbies/travelling/08.webp', alt: 'Travelling 08', aspect: 0.6667 },
      { src: '/images/hobbies/travelling/09.webp', alt: 'Travelling 09', aspect: 0.6667 },
      { src: '/images/hobbies/travelling/10.webp', alt: 'Travelling 10', aspect: 0.6667 },
    ],
  },
  {
    slug: 'racing',
    title: 'Racing',
    blurb: 'Sim racing and go-karting.',
    hue: 12,
    images: [
      { src: '/images/hobbies/racing/01.webp', alt: 'Racing 01', aspect: 1.5 },
      { src: '/images/hobbies/racing/02.webp', alt: 'Racing 02', aspect: 1.5 },
      { src: '/images/hobbies/racing/03.webp', alt: 'Racing 03', aspect: 1.5 },
      { src: '/images/hobbies/racing/04.webp', alt: 'Racing 04', aspect: 1.5 },
      { src: '/images/hobbies/racing/05.webp', alt: 'Racing 05', aspect: 1.5 },
    ],
  },
];
