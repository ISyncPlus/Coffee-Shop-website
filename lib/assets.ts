/* The film and stills from the design brief. They are streamed from these links, so the page needs internet.
   To host them yourself, see "Moving the film" in README.md. */
const CDN = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';
const image = (file: string, width: number) => `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(CDN + file)}&w=${width}&q=85`;

/** The scroll film: 1920 × 1080, 25 fps, 130 frames, shot on flat green. */
export const FILM = `${CDN}hf_20261219_061652_a83848ad-f985-4d9f-a404-dc7ef760ee03.mp4`;
/** The film's first frame, shown until the film is ready. */
export const FILM_STILL = image('hf_20261219_061538_39776c38-ded0-41e8-b47f-e588d8ae75c7.png', 1920);
/** The pour, used for the splash drop and the loose beans. */
const POUR_FILE = 'hf_20261218_120031_f4dd9b2e-b4fd-4cba-a27c-e4a0f8d06a8d.png';
export const POUR_SMALL = image(POUR_FILE, 1280);
export const POUR_LARGE = image(POUR_FILE, 2688);
export const POUR_SIZE = [2688, 1520] as const;

export const BAG_MODEL = '/models/bag.glb';
export const CUP_MODEL = '/models/cup.glb';
