/**
 * Renders a <picture> element with a WebP <source> (and optional responsive srcSet)
 * backed by the optimized JPEG/PNG <img> fallback.
 */
export default function ResponsivePicture({
  src,
  widths,
  maxWidth,
  sizes,
  alt = '',
  className,
  style,
  ...imgProps
}) {
  const base = src.replace(/\.(jpe?g|png)$/i, '');
  const webpSrcSet = widths?.length && maxWidth
    ? [...widths.map(w => `${base}-${w}w.webp ${w}w`), `${base}.webp ${maxWidth}w`].join(', ')
    : `${base}.webp`;

  return (
    <picture>
      <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />
      <img src={src} alt={alt} className={className} style={style} {...imgProps} />
    </picture>
  );
}
