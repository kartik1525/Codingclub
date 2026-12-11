// Reviewed archive files. The cross-filed ML photo and the date-disputed Yukti set stay unpublished.
const workshopPhotos = [
  { src: '/assets/events/github2025/01.jpg', width: 1280, height: 960, alt: 'Students working at desktop computers in the BBS programming lab' },
  { src: '/assets/events/github2025/03.jpg', width: 960, height: 1280, alt: 'Two students looking at code on a lab monitor' },
  { src: '/assets/events/github2025/04.jpg', width: 960, height: 1280, alt: 'Workshop participants seated at a row of lab computers' },
];

const archiveMedia = {
  'github-workshop': {
    cover: workshopPhotos[0],
    files: ['01.jpg', '02.jpg', '03.jpg', '04.jpg'],
    previews: workshopPhotos,
  },
  'ML-STUDY-JAM': {
    cover: { src: '/assets/events/mljam2025/01.jpg', width: 1054, height: 1400, alt: 'A presenter speaking beside a projected slide at the ML Study Jam' },
    files: ['01.jpg', '03.jpg', '04.jpg'],
  },
};

export function getArchiveMedia(event) {
  const media = archiveMedia[event.id];
  if (!media || event.status !== 'completed' || event.dateConfirmed === false) return null;
  const folder = media.cover.src.slice(0, media.cover.src.lastIndexOf('/') + 1);
  const approved = media.files.map(file => folder + file);
  const gallery = event.gallery?.filter(src => approved.includes(src)) ?? [];
  const previews = (media.previews ?? [media.cover]).filter(photo => gallery.includes(photo.src));
  return {
    cover: gallery.includes(media.cover.src) ? media.cover : null,
    gallery,
    galleryAlt: gallery.map(src => previews.find(photo => photo.src === src)?.alt),
    previews,
  };
}
