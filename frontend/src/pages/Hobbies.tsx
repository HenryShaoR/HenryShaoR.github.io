import { PageHeader } from '../components/PageHeader';
import { PageContainer } from '../components/ui/PageContainer';
import { hobbies, type GalleryImage, type Hobby } from '../data/hobbies';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

function GalleryItem({ image, hobby, index }: { image: GalleryImage; hobby: Hobby; index: number }) {
  // Slightly vary placeholder hue per tile so the grid doesn't look flat.
  const h = hobby.hue + ((index * 17) % 40) - 20;

  return (
    <figure className="mb-4 break-inside-avoid">
      <div
        className="relative overflow-hidden rounded-xl border border-border bg-bg-alt"
        style={{ aspectRatio: image.aspect }}
      >
        {image.src ? (
          <img
            src={image.src}
            alt={image.alt}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            role="img"
            aria-label={image.alt}
            className="absolute inset-0 flex items-end p-3"
            style={{
              background: `linear-gradient(135deg, hsl(${h} 45% 90%), hsl(${h + 25} 35% 82%))`,
            }}
          >
            <span className="font-mono text-[11px] text-text-secondary/70">
              {hobby.title} · {String(index + 1).padStart(2, '0')}
            </span>
          </div>
        )}
      </div>
      {image.caption && (
        <figcaption className="mt-2 text-xs text-text-tertiary">{image.caption}</figcaption>
      )}
    </figure>
  );
}

export function Hobbies() {
  useDocumentTitle('Hobbies');

  return (
    <PageContainer>
      <PageHeader title="Hobbies" description="What I get up to when I'm away from the keyboard." />

      <div className="flex flex-col gap-20">
        {hobbies.map((hobby, i) => (
          <section
            key={hobby.slug}
            id={hobby.slug}
            aria-labelledby={`${hobby.slug}-title`}
            className={`scroll-mt-28 opacity-0 animate-fade-in-up stagger-${i + 1}`}
          >
            <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <h2
                id={`${hobby.slug}-title`}
                className="font-heading text-2xl font-semibold text-text"
              >
                {hobby.title}
              </h2>
              <p className="text-sm text-text-secondary sm:text-right max-w-md">{hobby.blurb}</p>
            </div>

            <div className="columns-2 md:columns-3 gap-4">
              {hobby.images.map((image, idx) => (
                <GalleryItem key={idx} image={image} hobby={hobby} index={idx} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </PageContainer>
  );
}
