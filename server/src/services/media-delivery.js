import { v2 as cloudinary } from 'cloudinary';
import { isCloudinaryConfigured } from '../config/cloudinary.js';

export const IMAGE_PRESETS = Object.freeze({
  thumbnail: 160,
  libraryPreview: 320,
  portrait: 400,
  eventCard: 640,
  galleryPreview: 800,
  largeContent: 1024,
  hero: 1400,
  galleryFull: 1920,
});

const SIGNED_PREVIEW_TTL_SECONDS = 15 * 60;

export function buildDeliveryUrl(media, presetName = 'largeContent', { cloudinaryCfg = null, allowPrivate = false } = {}) {
  if (!media) return null;
  if (media.storageProvider !== 'cloudinary') {
    return media.url ?? null;
  }

  const isAuthenticated = media.accessMode === 'authenticated';
  if (isAuthenticated && !allowPrivate) {
    return null;
  }

  const requestedWidth = IMAGE_PRESETS[presetName] ?? IMAGE_PRESETS.largeContent;
  const targetWidth = media.width ? Math.min(requestedWidth, media.width) : requestedWidth;
  const publicId = media.cloudinaryPublicId || media.storageKey;

  if (!publicId || !isCloudinaryConfigured(cloudinaryCfg)) {
    return isAuthenticated ? null : (media.url ?? null);
  }

  cloudinary.config({
    cloud_name: cloudinaryCfg.cloudName,
    api_key: cloudinaryCfg.apiKey,
    api_secret: cloudinaryCfg.apiSecret,
    secure: true,
  });

  const options = {
    resource_type: 'image',
    type: isAuthenticated ? 'authenticated' : 'upload',
    secure: true,
    version: media.cloudinaryVersion || undefined,
    transformation: [
      { width: targetWidth, crop: 'limit' },
      { fetch_format: 'auto', quality: 'auto' },
    ],
  };

  if (isAuthenticated) {
    options.sign_url = true;
    options.expires_at = Math.floor(Date.now() / 1000) + SIGNED_PREVIEW_TTL_SECONDS;
  }

  return cloudinary.url(publicId, options);
}

export function buildDeliveryVariants(media, options = {}) {
  const variants = {};
  for (const preset of Object.keys(IMAGE_PRESETS)) {
    variants[preset] = buildDeliveryUrl(media, preset, options);
  }
  return variants;
}
