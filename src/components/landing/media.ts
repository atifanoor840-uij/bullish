/** Landing page photos (files in /public/landing). Replace a file, or point its entry at another one, to change a photo. */
const file = (name: string) => `/landing/${name}.webp`;

/** Transparent cut-out, 1200 x 2000, person centred. */
export const HERO_IMG = file("hero");

export const PHOTOS = {
  centre: file("focus"),
  left: file("desk"),
  right: file("keyboard"),
  video: file("team-desk"),
  avatar1: file("face-1"),
  avatar2: file("face-2"),
  avatar3: file("face-3"),
  look1: file("team"),
  look2: file("tablet"),
  look3: file("laptop"),
  look4: file("phone"),
};

export type PhotoName = keyof typeof PHOTOS;

export const ARCHIVO_URL = "https://fonts.gstatic.com/s/archivo/v25/k3kQo8UDI-1M0wlSfdnoLg.woff2";
