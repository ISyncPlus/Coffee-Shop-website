# First Rain, a coffee shop website

Next.js, React and TypeScript. The shop is made up: the name, address, menu and prices are all dummy details for you to replace.

## Run it

You need Node 22 or newer.

    npm install
    npm run dev

Then open http://127.0.0.1:3000. The film and pictures come from the web, so you need to be online.

## Before you launch

Everything you would change for a real shop is in one file, `lib/shop.ts`. Search it for `PLACEHOLDER` to find the lines that need your real details:

1. **`street`**: the big heading in the Visit section, on two lines. Keep the quotes and the comma: `['12 Your Street,', 'Ikoyi']`.
2. **`address`**: the full address on one line. It is shown in the footer and used for directions.
3. **`mapLink`**: open Google Maps, find your shop, press **Share**, then **Copy link**, and paste it between the quotes. If you leave it empty, "Get directions" searches Google Maps for the address.
4. **`phone`**: as you want it shown, starting with the country code, like `+234 803 123 4567`. The Call buttons use it too.
5. **`whatsapp`**: the number orders are sent to. Digits only, country code first, no plus sign and no first zero. So 0803 123 4567 becomes `2348031234567`.
6. **`instagram`**: your handle, and the full link to your profile.
7. **`website`**: your live address, like `https://firstrain.ng`, with nothing after it. Shared links use it to find their picture. On Vercel you can leave it empty.

To check it, add something to an order, press the WhatsApp button and make sure the message goes to your number.

## Change the shop

Also in `lib/shop.ts`:

- **Opening hours**: 24-hour times, like `['7:00', '21:00']`, or `null` for a day you're closed. The page works out open or closed, today's ring and the pickup times from these, always in the shop's own time zone.
- **Menu and prices**: `espresso` and `lists`. Prices are plain numbers, so ₦5,500 is `5500`. For the espresso drinks, the numbers in ml decide how full each glass is drawn.
- **Coffees**: the six bags on the ring, with their colours. Keep it at six.
- **Words**: the headline, the four bars that fly out of the coffee, the big outlined word, and the lines on the loading screen.

The story in the About section is in `components/about/About.tsx`. The colours of the page are at the top of `app/globals.css`.

## How it loads

The film is the only big download (about 7 MB). While the opening plays, it is unpacked in the background, and the 3D bags are built too, so nothing is left to do once you start scrolling.

If the page needs longer than that, on a slow connection, it rains coffee until it's ready. The pointer, or a finger, is an umbrella, and a click brings a shower. Nobody waits much more than 14 seconds.

You'll rarely see it on a fast connection. To watch it, open http://127.0.0.1:3000/?rain

## The link preview

When someone shares your link, apps show `app/opengraph-image.jpg` with the shop's name and its `summary` line from `lib/shop.ts`.

- **To change the picture**, replace that file with another JPG of 1200 by 630 pixels, and describe it in `app/opengraph-image.alt.txt`. The shop's name is part of the picture, so a new name needs a new one.
- **To check it**, put the site online first, then paste your link into https://www.linkedin.com/post-inspector/ or send it to yourself on WhatsApp.
- **If an app shows an old picture**, it has saved a copy. Running the link through the page above refreshes LinkedIn's. For the others, add `?1` to the end of the link.

## Moving the film

The film and pictures load from the links in the original design brief. Before a real launch it's safer to host them yourself:

1. Open `lib/assets.ts`. Paste each link it builds into your browser and save the file. (Easiest way to get them: open the site, open the browser's developer tools, choose Network, reload, and look for the `.mp4` and the two `images.higgs.ai` pictures.)
2. Put them in `public/film/`, for example as `pour.mp4`, `still.webp`, `pour-small.webp` and `pour-large.webp`.
3. In `lib/assets.ts`, change the four lines to match: `export const FILM = '/film/pour.mp4';` and so on. Keep `POUR_SIZE` as the real size of the large picture.

If you have ffmpeg, this makes the film a good deal lighter, which is the best thing you can do for slow connections:

    ffmpeg -i pour.mp4 -an -vf scale=1600:-2 -c:v libx264 -crf 23 -preset slow -g 65 -bf 0 -movflags +faststart public/film/pour.mp4

If you ever replace a font or a 3D model, give the new file a new name. Visitors' browsers keep the old ones for a week.

## Put it online

It's a normal Next.js site. On Vercel: **Add New**, **Project**, pick the GitHub repo, **Deploy**. There are no settings or secret keys to fill in.

To try it on your phone first, run `npm run build`, then `npx next start`, and open `http://YOUR-COMPUTER'S-IP:3000` on the same Wi-Fi. Expect a longer wait there than on the real site: browsers only unpack the film the fast way on `https`.

## Where things are

    app/            the page, fonts, colours, icon
    components/     one folder for each part of the page, styles next to the code
      film/         the splash, the scroll film, the flying bars
      ring/         the six bags in 3D
      menu/ visit/ about/ order/ nav/ shared/
    lib/
      shop.ts       all the shop's details
      reel.ts       the scroll timeline: what happens at which point
      stage.ts      reads the scroll once a frame and tells everything that moves
      film*.ts      unpacks and draws the film
      splash.ts     the opening, and rain.ts for the wait
      assets.ts     where the film, pictures and 3D models are
    public/         fonts and 3D models
    tests/          run with npm test

## Checks

    npm run check   finds type mistakes
    npm test        runs the tests
    npm run build   makes the version you put online
