import { useState } from 'react';

const VARIANT_WIDTHS = [
  ['thumbnail', 160],
  ['libraryPreview', 320],
  ['portrait', 400],
  ['eventCard', 640],
  ['galleryPreview', 800],
  ['largeContent', 1024],
  ['hero', 1400],
  ['galleryFull', 1920],
];

/**
 * Renders a <picture> element supporting both local optimized WebP assets
 * and API-provided responsive media variant maps, with graceful error fallback.
 */
export default function ResponsivePicture({
  src,
  media,
  widths,
  maxWidth,
  sizes,
  alt = '',
  className,
  style,
  fallback = null,
  onError,
  ...imgProps
}) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = media?.src || src;
  const resolvedAlt = alt || media?.alt || '';
  const variants = media?.variants;

  if (!resolvedSrc || failed) {
    return fallback;
  }

  const handleError = (event) => {
    setFailed(true);
    onError?.(event);
  };

  if (variants && typeof variants === 'object') {
    const srcSetParts = VARIANT_WIDTHS
      .filter(([key]) => Boolean(variants[key]))
      .map(([key, width]) => `${variants[key]} ${width}w`);

    return (
      <picture>
        {srcSetParts.length > 0 && <source srcSet={srcSetParts.join(', ')} sizes={sizes} />}
        <img
          src={resolvedSrc}
          alt={resolvedAlt}
          width={imgProps.width ?? media?.width ?? undefined}
          height={imgProps.height ?? media?.height ?? undefined}
          className={className}
          style={style}
          onError={handleError}
          {...imgProps}
        />
      </picture>
    );
  }

  const isLocalRaster = resolvedSrc.startsWith('/') && /\.(jpe?g|png)$/i.test(resolvedSrc);
  if (!isLocalRaster) {
    return (
      <img
        src={resolvedSrc}
        alt={resolvedAlt}
        className={className}
        style={style}
        onError={handleError}
        {...imgProps}
      />
    );
  }

  const base = resolvedSrc.replace(/\.(jpe?g|png)$/i, '');
  const webpSrcSet = widths?.length && maxWidth
    ? [...widths.map(w => `${base}-${w}w.webp ${w}w`), `${base}.webp ${maxWidth}w`].join(', ')
    : `${base}.webp`;

  return (
    <picture>
      <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />
      <img
        src={resolvedSrc}
        alt={resolvedAlt}
        className={className}
        style={style}
        onError={handleError}
        {...imgProps}
      />
    </picture>
  );
}
