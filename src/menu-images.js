import sources from './menu-photo-sources.json';

const files = import.meta.glob('../img/menu/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const menuImages = Object.fromEntries(sources.map((photo) => [
  photo.id, files[`../img/menu/${photo.file}`],
]));

export const photoSources = sources;
