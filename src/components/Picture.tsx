/**
 * Renders an image with a WebP source and a JPG fallback when the WebP has a
 * sibling JPG in /images/site (all shipped site visuals do). Any other URL,
 * such as an admin-entered link, renders as a plain <img>.
 */
export function Picture({ src, alt, className, loading, width, height }: { src: string; alt: string; className?: string; loading?: "lazy" | "eager"; width?: number; height?: number }) {
  const local = src.startsWith("/images/site/") && src.endsWith(".webp");
  const img = <img className={className} src={local ? src.replace(/\.webp$/, ".jpg") : src} alt={alt} loading={loading} width={width} height={height} decoding="async" />;
  if (!local) return img;
  return (
    <picture>
      <source type="image/webp" srcSet={src} />
      {img}
    </picture>
  );
}

/** Wide editorial banner under a page heading (category, seasonal, listing pages). */
export function PageBanner({ src, alt, wide }: { src?: string | null; alt?: string | null; wide?: boolean }) {
  if (!src) return null;
  return (
    <div className={`page-banner mt-3${wide ? " page-banner-2x1" : ""}`}>
      <Picture src={src} alt={alt ?? ""} width={wide ? 1200 : 1600} height={600} />
    </div>
  );
}
