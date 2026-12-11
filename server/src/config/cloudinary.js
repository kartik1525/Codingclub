import { v2 as cloudinary } from 'cloudinary';
import { ApiError } from '../utils/api-response.js';

const CATEGORY_FOLDERS = {
  event: 'events',
  gallery: 'galleries',
  project: 'projects',
  team: 'team',
  campus: 'institutional',
  branding: 'institutional',
  other: 'general',
};

export function isCloudinaryConfigured(cfg) {
  return Boolean(cfg?.cloudName && cfg?.apiKey && cfg?.apiSecret);
}

export function getCloudinaryClient(cfg) {
  if (!isCloudinaryConfigured(cfg)) {
    throw new ApiError(503, 'MEDIA_STORAGE_UNAVAILABLE', 'Cloudinary media storage is not configured.');
  }
  cloudinary.config({
    cloud_name: cfg.cloudName,
    api_key: cfg.apiKey,
    api_secret: cfg.apiSecret,
    secure: true,
  });
  return cloudinary;
}

export function buildCloudinaryFolder(rootFolder = 'bbs-coding-club', nodeEnv = 'development', category = 'other') {
  const envFolder = nodeEnv === 'production' ? 'production' : 'development';
  const categoryFolder = CATEGORY_FOLDERS[category] ?? 'general';
  return `${rootFolder}/${envFolder}/${categoryFolder}`;
}
