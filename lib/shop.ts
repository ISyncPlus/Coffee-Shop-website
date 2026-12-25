/* ==================================================================================
   SHOP DETAILS: everything you would change for a real shop is in this one file.
   Every detail is made up. Lines marked PLACEHOLDER need your real value before launch.
   README.md goes through them one by one.
   ================================================================================== */

export type Day = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type Coffee = { name: string; country: string; notes: string; grown: string; price: number; bag: string; label: string; ink: string; labelInk: string };
/** What goes in the glass, in ml. The glasses on the menu are drawn to this scale. */
export type EspressoDrink = { name: string; price: number; coffee: number; chocolate?: number; water?: number; milk?: number; foam?: number };
export type MenuItem = { name: string; price: number; about: string };
export type MenuList = { title: string; items: MenuItem[] };
export type Shop = typeof shop;

export const shop = {
  /* ---- Brand ---- */
  name: 'First Rain',
  logo: ['FIRST', 'RAIN'],                 // two short words: the logo, also printed on every bag
  headline: ['THEN IT', 'POURS.'],         // the big opening line, 8 letters a line at most
  bigWord: 'CREMA',                        // the big outlined word over the film, capitals only
  loader: { title: ['First,', 'rain.'], hints: ['Hold on to your umbrella.', 'Nice umbrella.', 'Nearly pouring.'] },   // only seen on slow connections
  tags: ['ROASTED ON TUESDAYS', 'GROWN IN AFRICA', 'TIGER NUT MILK', 'NO SYRUPS'],   // the four bars that fly out of the crema

  /* ---- Links to the site: what shows in WhatsApp, LinkedIn, X and Google ---- */
  website: '',                             // PLACEHOLDER: your live address, like 'https://firstrain.ng'. On Vercel you can leave it empty
  summary: 'African coffee roasted every Tuesday, espresso, slow brews and a small kitchen.',

  /* ---- Where you are ---- */
  area: 'Ikoyi',
  city: 'Lagos',
  street: ['14 Harmattan', 'Close, Ikoyi'],                  // PLACEHOLDER: the big heading in Visit, on two lines
  address: '14 Harmattan Close, Ikoyi, Lagos',               // PLACEHOLDER: used in the footer and for directions
  mapLink: '',                                               // PLACEHOLDER: your Google Maps share link (empty = search for the address)
  findUs: 'The yellow building with the almond tree in front, two gates after the pharmacy. There are six parking spaces inside the gate.',

  /* ---- Contact ---- */
  phone: '+234 800 000 0000',              // PLACEHOLDER
  whatsapp: '2348000000000',               // PLACEHOLDER: digits only, country code first. Orders are sent here
  instagram: { handle: '@firstrain.lagos', url: 'https://www.instagram.com/' },   // PLACEHOLDER: handle and full profile link

  /* ---- Opening hours: 24-hour clock, or null for a day you're closed ---- */
  timeZone: 'Africa/Lagos',
  hours: {
    mon: ['7:00', '21:00'],
    tue: ['7:00', '21:00'],
    wed: ['7:00', '21:00'],
    thu: ['7:00', '21:00'],
    fri: ['7:00', '21:00'],
    sat: ['8:00', '22:00'],
    sun: ['9:00', '18:00'],
  } as Record<Day, [open: string, close: string] | null>,
  roastDay: 'tue' as Day,                  // the bag caption works out the latest roast date from this
  readyIn: 15,                             // minutes to make an order

  /* ---- Good to know, in Visit ---- */
  goodToKnow: [
    ['Power', 'Inverter first, then the generator. The lights stay on.'],
    ['Wi-Fi', 'Free and fast. The password is on your receipt.'],
    ['Seats', '32 inside and 10 on the veranda, with sockets along the wall.'],
    ['Paying', 'Card, transfer or cash.'],
  ],

  /* ---- Beans: the six bags on the ring. The third one opens at the front ---- */
  bagSize: '250 g',
  coffees: [
    { name: 'Nyeri',       country: 'Kenya',    notes: 'Blackcurrant',       grown: 'Washed, grown at 1,800 m',  price: 26000, bag: '#4A3427', label: '#C9A27E', ink: '#F2E6D6', labelInk: '#2F2219' },
    { name: 'Yirgacheffe', country: 'Ethiopia', notes: 'Bergamot',           grown: 'Washed, grown at 2,000 m',  price: 24000, bag: '#6B4A35', label: '#A8613A', ink: '#F2E4D2', labelInk: '#F6EADB' },
    { name: 'Mambilla',    country: 'Nigeria',  notes: 'Cocoa / Honey',      grown: 'Washed, grown at 1,600 m',  price: 15000, bag: '#EDE3D3', label: '#5C5B42', ink: '#2F2219', labelInk: '#EFE7DA' },
    { name: 'Huye',        country: 'Rwanda',   notes: 'Orange / Black tea', grown: 'Washed, grown at 1,900 m',  price: 21000, bag: '#D9C6B2', label: '#9A5A35', ink: '#2F2219', labelInk: '#F3E6D6' },
    { name: 'Sipi Falls',  country: 'Uganda',   notes: 'Fig / Brown sugar',  grown: 'Natural, grown at 1,900 m', price: 19000, bag: '#B9946F', label: '#4F3424', ink: '#2F2219', labelInk: '#F2E4D2' },
    { name: 'Kivu',        country: 'DR Congo', notes: 'Red berries',        grown: 'Washed, grown at 1,700 m',  price: 20000, bag: '#E3D3BF', label: '#7A4B30', ink: '#2F2219', labelInk: '#F3E6D6' },
  ] as Coffee[],

  /* ---- Menu: prices in naira ---- */
  espresso: [
    { name: 'Espresso',   price: 3500, coffee: 36 },
    { name: 'Cortado',    price: 4500, coffee: 36, milk: 60 },
    { name: 'Long black', price: 4000, coffee: 36, water: 110 },
    { name: 'Flat white', price: 5500, coffee: 36, milk: 124 },
    { name: 'Cappuccino', price: 5500, coffee: 36, milk: 100, foam: 44 },
    { name: 'Mocha',      price: 6500, coffee: 36, chocolate: 24, milk: 170 },
    { name: 'Latte',      price: 6000, coffee: 36, milk: 202, foam: 12 },
  ] as EspressoDrink[],
  lists: [
    { title: 'Slow bar', items: [
      { name: 'Batch brew',         price: 4000,  about: 'Ready when you walk in. Refills are free until noon.' },
      { name: 'V60',                price: 7000,  about: 'One cup from any bag on the shelf. Takes four minutes.' },
      { name: 'Three side by side', price: 9500,  about: 'Small cups of three coffees, so you can pick a favourite.' },
      { name: 'Chemex for two',     price: 12000, about: 'Mambilla, unless you ask for something else.' },
    ] },
    { title: 'Over ice', items: [
      { name: 'Cold brew',         price: 6500, about: 'Eighteen hours in the fridge, served black.' },
      { name: 'Iced latte',        price: 6500, about: 'A double shot, cold milk and a lot of ice.' },
      { name: 'Zobo and espresso', price: 6500, about: 'Hibiscus, orange and clove with a shot on top.' },
      { name: 'Kunun aya',         price: 5000, about: 'Cold tiger nut milk, dates and ginger. No coffee in it.' },
    ] },
    { title: 'Kitchen', items: [
      { name: 'Butter croissant',      price: 3500, about: 'Out of the oven at seven and again at eleven.' },
      { name: 'Banana bread',          price: 4000, about: 'Toasted, with salted butter.' },
      { name: 'Akara and Agege bread', price: 5500, about: 'Bean fritters and pepper sauce, until they run out.' },
      { name: 'Suya egg toast',        price: 9000, about: 'Beef suya, soft eggs and red onion on sourdough.' },
    ] },
  ] as MenuList[],
  menuNote: 'Oat or tiger nut milk costs nothing extra, and any espresso drink can be decaf. Prices include VAT.',
};
