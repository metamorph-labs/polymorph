/** The words of the page that adds pictures. */
export const UPLOAD = {
  title: 'Add pictures',
  description:
    'Choose pictures from your disk or drop them here. Fernlight reads them in this browser and keeps them here. Nothing is uploaded.',
  back: 'Library',
  files: {
    card: 'Files',
    label: 'Pictures to add',
    title: 'Drop pictures here, or press to choose',
    hint: (megabytes: number) =>
      `PNG, JPEG, WebP, GIF or SVG. Up to ${megabytes} MB each, twenty at a time.`,
    required: 'Add at least one picture first.',
    retry: 'Try again',
    remove: (name: string) => `Remove ${name}`,
    progress: (name: string) => `Reading ${name}`,
    announceDone: (name: string) => `${name} is ready to add`,
    announceError: (name: string, message: string) => `${name} was refused: ${message}`,
    announceReading: (name: string) => `Reading ${name}`,
  },
  refused: {
    type: 'Not a picture. The library takes PNG, JPEG, WebP, GIF and SVG files.',
    size: (size: string, limit: number) =>
      `${size} is over the ${limit} MB limit. You can raise the limit in Settings.`,
    count: 'Only twenty files at a time. Add this one in the next batch.',
    decode: 'The browser could not open this file as a picture. It may be damaged.',
    read: 'The file could not be read from your disk.',
  },
  samples: {
    about: 'No pictures to hand?',
    action: 'Try it with four sample files',
    note: 'One is a good picture. The others are a text file, a damaged picture and a file over the limit, so you can see how each is handled.',
    failed: 'The sample files could not be made.',
  },
  where: {
    card: 'Where they go',
    album: 'Album',
    albumHelp: 'Leave it empty to sort them later.',
    albumPlaceholder: 'No album',
    albumEmpty: 'No album has that name.',
    tags: 'Tags',
    tagsHelp: 'Added to every picture in this batch.',
    tagPlaceholder: 'Add a tag',
    star: 'Star them all',
    count: (count: number) => (count === 1 ? '1 picture' : `${count} pictures`),
  },
  storage: {
    card: 'Room in this browser',
    label: 'Space used by pictures and recordings you added',
    value: (used: string, limit: string) => `${used} of ${limit}`,
    about: 'A demo allowance, so a full browser never surprises you.',
    warning: 'Getting full',
    danger: 'Nearly full',
  },
  actions: {
    add: (count: number) =>
      count === 0 ? 'Add to the library' : count === 1 ? 'Add 1 picture' : `Add ${count} pictures`,
    cancel: 'Cancel',
    clear: 'Clear the list',
  },
  errors: {
    title: 'Nothing was added yet',
    wait: 'Wait for the files to finish reading.',
  },
  toasts: {
    added: (count: number) =>
      count === 1 ? '1 picture added to the library.' : `${count} pictures added to the library.`,
    view: 'View',
    full: 'There is no room left in this browser for that file.',
  },
}
