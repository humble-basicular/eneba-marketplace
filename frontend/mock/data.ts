// DEV-ONLY fixtures for `npm run dev:mock`. Not imported by any file in src/,
// so none of this ends up in the production bundle.
import type { Named, Offer, ProductDetail, Seller } from '../src/api/types';

const steam = (id: number, file = 'header.jpg') => `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/${file}`;

export const TYPES: Record<string, Named> = {
  game: { slug: 'game', name: 'Game' },
  dlc: { slug: 'dlc', name: 'DLC' },
  'gift-card': { slug: 'gift-card', name: 'Gift Card' },
  subscription: { slug: 'subscription', name: 'Subscription' },
  software: { slug: 'software', name: 'Software' },
  'game-points': { slug: 'game-points', name: 'Game Points' },
};
export const PLATFORMS: Record<string, Named> = {
  steam: { slug: 'steam', name: 'Steam' },
  psn: { slug: 'psn', name: 'PSN' },
  xbox: { slug: 'xbox', name: 'Xbox Live' },
  nintendo: { slug: 'nintendo', name: 'Nintendo eShop' },
  'ea-app': { slug: 'ea-app', name: 'EA App' },
  'ubisoft-connect': { slug: 'ubisoft-connect', name: 'Ubisoft Connect' },
  rockstar: { slug: 'rockstar', name: 'Rockstar Games Launcher' },
  epic: { slug: 'epic', name: 'Epic Games' },
};
export const REGIONS: Record<string, Named> = {
  global: { slug: 'global', name: 'Global' },
  europe: { slug: 'europe', name: 'Europe' },
  'north-america': { slug: 'north-america', name: 'North America' },
  'united-kingdom': { slug: 'united-kingdom', name: 'United Kingdom' },
};
const G = (slug: string, name: string): Named => ({ slug, name });
const GENRES = {
  action: G('action', 'Action'), rpg: G('rpg', 'RPG'), adventure: G('adventure', 'Adventure'),
  openworld: G('open-world', 'Open World'), indie: G('indie', 'Indie'), strategy: G('strategy', 'Strategy'),
  shooter: G('shooter', 'Shooter'), racing: G('racing', 'Racing'), sim: G('simulation', 'Simulation'),
  coop: G('co-op', 'Co-op'), horror: G('horror', 'Horror'), sports: G('sports', 'Sports'),
};

export const SELLERS: Seller[] = [
  { id: 1, name: 'KeyNest', rating: 99, ratingsCount: 182340, country: 'LT' },
  { id: 2, name: 'PixelVault', rating: 97, ratingsCount: 45120, country: 'PL' },
  { id: 3, name: 'GameDrop', rating: 95, ratingsCount: 9876, country: 'DE' },
  { id: 4, name: 'CodeHarbor', rating: 92, ratingsCount: 2311, country: 'NL' },
  { id: 5, name: 'BudgetKeys', rating: 88, ratingsCount: 640, country: 'ES' },
];

type Seed = [name: string, appId: number | null, type: string, platform: string, region: string, msrpEur: number | null, priceEur: number | null, genres: Named[], popularity: number, released: string];

const SEEDS: Seed[] = [
  ['Elden Ring (PC) Steam Key', 1245620, 'game', 'steam', 'global', 59.99, 29.89, [GENRES.action, GENRES.rpg, GENRES.openworld], 98, '2022-02-25'],
  ['Elden Ring Nightreign (PC) Steam Key', 2622380, 'game', 'steam', 'global', 39.99, 27.49, [GENRES.action, GENRES.rpg, GENRES.coop], 90, '2025-05-30'],
  ['Cyberpunk 2077 (PC) Steam Key', 1091500, 'game', 'steam', 'global', 59.99, 19.79, [GENRES.rpg, GENRES.openworld, GENRES.shooter], 95, '2020-12-10'],
  ['Red Dead Redemption 2 (PC) Rockstar Key', 1174180, 'game', 'rockstar', 'global', 59.99, 12.21, [GENRES.action, GENRES.adventure, GENRES.openworld], 97, '2019-12-05'],
  ['Grand Theft Auto V Enhanced (PC) Rockstar Key', 271590, 'game', 'rockstar', 'global', 29.99, 8.12, [GENRES.action, GENRES.openworld], 99, '2015-04-14'],
  ["Baldur's Gate 3 (PC) Steam Key", 1086940, 'game', 'steam', 'europe', 59.99, 41.5, [GENRES.rpg, GENRES.strategy, GENRES.coop], 96, '2023-08-03'],
  ['Hogwarts Legacy (PC) Steam Key', 990080, 'game', 'steam', 'global', 59.99, 17.35, [GENRES.action, GENRES.rpg, GENRES.openworld], 89, '2023-02-10'],
  ['Sekiro: Shadows Die Twice (PC) Steam Key', 814380, 'game', 'steam', 'global', 59.99, 24.9, [GENRES.action, GENRES.adventure], 80, '2019-03-22'],
  ['Dark Souls III (PC) Steam Key', 374320, 'game', 'steam', 'global', 59.99, 15.39, [GENRES.action, GENRES.rpg], 78, '2016-04-11'],
  ['The Witcher 3: Wild Hunt GOTY (PC) Steam Key', 292030, 'game', 'steam', 'global', 49.99, 7.45, [GENRES.rpg, GENRES.openworld], 92, '2015-05-18'],
  ['Stardew Valley (PC) Steam Key', 413150, 'game', 'steam', 'global', 13.99, 9.44, [GENRES.indie, GENRES.sim, GENRES.coop], 88, '2016-02-26'],
  ['Hades (PC) Steam Key', 1145360, 'game', 'steam', 'global', 24.5, 9.99, [GENRES.action, GENRES.indie], 84, '2020-09-17'],
  ['Hollow Knight (PC) Steam Key', 367520, 'game', 'steam', 'global', 14.79, 5.62, [GENRES.action, GENRES.indie, GENRES.adventure], 86, '2017-02-24'],
  ['Terraria (PC) Steam Key', 105600, 'game', 'steam', 'global', 9.99, 4.25, [GENRES.indie, GENRES.adventure, GENRES.coop], 83, '2011-05-16'],
  ["Sid Meier's Civilization VI (PC) Steam Key", 289070, 'game', 'steam', 'global', 59.99, 3.99, [GENRES.strategy], 75, '2016-10-21'],
  ['Forza Horizon 5 (PC/Xbox) Xbox Live Key', 1551360, 'game', 'xbox', 'global', 59.99, 22.1, [GENRES.racing, GENRES.openworld], 85, '2021-11-09'],
  ['Starfield (PC/Xbox) Xbox Live Key', 1716740, 'game', 'xbox', 'europe', 69.99, 31.7, [GENRES.rpg, GENRES.openworld], 70, '2023-09-06'],
  ['Helldivers 2 (PS5) PSN Key', 553850, 'game', 'psn', 'europe', 39.99, 29.99, [GENRES.shooter, GENRES.coop], 87, '2024-02-08'],
  ['Palworld (PC) Steam Key', 1623730, 'game', 'steam', 'global', 28.99, 21.4, [GENRES.adventure, GENRES.coop, GENRES.openworld], 82, '2024-01-19'],
  ['Black Myth: Wukong (PC) Steam Key', 2358720, 'game', 'steam', 'global', 59.99, 44.9, [GENRES.action, GENRES.rpg], 91, '2024-08-20'],
  ['Lethal Company (PC) Steam Key', 1966720, 'game', 'steam', 'global', 9.75, 6.3, [GENRES.horror, GENRES.coop, GENRES.indie], 81, '2023-10-23'],
  ['Monster Hunter Wilds (PC) Steam Key', 2246340, 'game', 'steam', 'global', 69.99, 48.2, [GENRES.action, GENRES.coop], 88, '2025-02-28'],
  ['Resident Evil 4 Remake (PC) Steam Key', 2050650, 'game', 'steam', 'europe', 39.99, 16.8, [GENRES.horror, GENRES.action], 79, '2023-03-24'],
  ['Sea of Thieves (PC/Xbox) Xbox Live Key', 1172620, 'game', 'xbox', 'global', 39.99, 13.5, [GENRES.adventure, GENRES.coop], 74, '2020-06-03'],
  ['DOOM Eternal (PC) Steam Key', 782330, 'game', 'steam', 'global', 39.99, 6.9, [GENRES.shooter, GENRES.action], 77, '2020-03-20'],
  ['It Takes Two (PC) EA App Key', 1426210, 'game', 'ea-app', 'global', 39.99, 11.2, [GENRES.adventure, GENRES.coop], 80, '2021-03-26'],
  ['Disco Elysium - The Final Cut (PC) Steam Key', 632470, 'game', 'steam', 'global', 39.99, 8.7, [GENRES.rpg, GENRES.indie], 72, '2019-10-15'],
  ['EA SPORTS FC 25 (PC) EA App Key', 2669320, 'game', 'ea-app', 'global', 69.99, 18.6, [GENRES.sports], 86, '2024-09-27'],
  ["Assassin's Creed Valhalla (PC) Ubisoft Connect Key", 2208920, 'game', 'ubisoft-connect', 'europe', 59.99, 12.9, [GENRES.action, GENRES.openworld], 73, '2020-11-10'],
  ['Rust (PC) Steam Key', 252490, 'game', 'steam', 'global', 39.99, null, [GENRES.sim, GENRES.coop], 69, '2018-02-08'],
  ['Cyberpunk 2077: Phantom Liberty (DLC) Steam Key', 2138330, 'dlc', 'steam', 'global', 29.99, 17.9, [GENRES.rpg, GENRES.shooter], 76, '2023-09-26'],
  ['Elden Ring: Shadow of the Erdtree (DLC) Steam Key', 2778580, 'dlc', 'steam', 'global', 39.99, 26.5, [GENRES.action, GENRES.rpg], 83, '2024-06-21'],
  ['Steam Wallet Gift Card 20 EUR', null, 'gift-card', 'steam', 'europe', 20, 21.15, [], 94, '2015-01-01'],
  ['PlayStation Store Gift Card 25 EUR', null, 'gift-card', 'psn', 'europe', 25, 24.39, [], 85, '2015-01-01'],
  ['Xbox Gift Card 15 USD', null, 'gift-card', 'xbox', 'north-america', 13.9, 13.4, [], 70, '2015-01-01'],
  ['Nintendo eShop Card 25 GBP', null, 'gift-card', 'nintendo', 'united-kingdom', 29.5, 28.1, [], 66, '2015-01-01'],
  ['Xbox Game Pass Ultimate 1 Month', null, 'subscription', 'xbox', 'global', 17.99, 14.9, [], 93, '2019-06-01'],
  ['PlayStation Plus Essential 3 Months', null, 'subscription', 'psn', 'europe', 26.99, 22.5, [], 78, '2019-06-01'],
  ['Windows 11 Pro Key', null, 'software', 'epic', 'global', 259, 13.9, [], 68, '2021-10-05'],
  ['Fortnite 1000 V-Bucks', null, 'game-points', 'epic', 'global', 8.99, 7.6, [], 84, '2018-01-01'],
];

export type MockProduct = ProductDetail & { popularity: number; offers: Offer[] };

const DESC = (name: string) =>
  `${name} is delivered as a digital key. After payment the key appears instantly in your order, ready to redeem on the platform shown above.\n\nThis is mock data used while the real backend is being built, so the description is short on purpose.`;

let offerId = 1000;
export const PRODUCTS: MockProduct[] = SEEDS.map((s, i) => {
  const [name, appId, type, platform, region, msrp, price, genres, popularity, released] = s;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // 1–4 sellers, cheapest first; `price === null` → every offer has stock 0 (sold out).
  const offers: Offer[] = price === null
    ? [{ id: offerId++, seller: SELLERS[0]!, priceCents: 2999, stock: 0 }]
    : SELLERS.slice(0, 1 + ((i + 3) % 5)).map((seller, k) => ({
        id: offerId++, seller, priceCents: Math.round(price * 100 * (1 + k * 0.07)), stock: k === 1 ? 3 : 20 + k,
      }));
  const inStock = offers.filter((o) => o.stock > 0);
  const from = inStock.length ? Math.min(...inStock.map((o) => o.priceCents)) : null;
  const msrpCents = msrp === null ? null : Math.round(msrp * 100);
  return {
    id: i + 1, slug, name,
    type: TYPES[type]!, platform: PLATFORMS[platform]!, region: REGIONS[region]!,
    title: `${name} ${REGIONS[region]!.name.toUpperCase()}`,
    coverUrl: appId ? steam(appId, 'library_600x900.jpg') : null,
    fromPriceCents: from,
    msrpCents,
    discountPercent: from !== null && msrpCents && msrpCents > from ? Math.round(((msrpCents - from) / msrpCents) * 100) : null,
    offersCount: inStock.length,
    description: DESC(name), genres,
    developer: appId ? 'Studio ' + name.split(' ')[0] : null,
    publisher: appId ? 'Publisher Co.' : null,
    releaseDate: released, rating: appId ? 3.8 + (i % 12) / 10 : null, ratingsCount: 40 + i * 13,
    screenshots: appId ? [steam(appId, 'capsule_616x353.jpg'), steam(appId, 'library_hero.jpg'), steam(appId, 'page_bg_generated_v6b.jpg')] : [],
    popularity, offers,
  };
});

export const BANNERS = [
  { id: 1, variant: 'wide' as const, title: 'Elden Ring Nightreign', subtitle: 'Co-op roguelike in the Lands Between', imageUrl: steam(2622380, 'library_hero.jpg'), ctaLabel: 'Buy now', ctaHref: '/product/elden-ring-nightreign-pc-steam-key' },
  { id: 2, variant: 'tall' as const, title: 'Up to -90% on RPGs', subtitle: 'Keys from trusted sellers', imageUrl: steam(1086940, 'library_600x900.jpg'), ctaLabel: 'Shop RPGs', ctaHref: '/store?genre=rpg' },
  { id: 3, variant: 'tall' as const, title: 'Monster Hunter Wilds', subtitle: 'Hunt together, pay less', imageUrl: steam(2246340, 'library_600x900.jpg'), ctaLabel: 'See offers', ctaHref: '/product/monster-hunter-wilds-pc-steam-key' },
  { id: 4, variant: 'tall' as const, title: 'Gift cards', subtitle: 'Steam, PSN, Xbox and more', imageUrl: steam(1091500, 'library_600x900.jpg'), ctaLabel: 'Browse', ctaHref: '/store?type=gift-card' },
  { id: 5, variant: 'tall' as const, title: 'Black Myth: Wukong', subtitle: 'Action RPG of the year', imageUrl: steam(2358720, 'library_600x900.jpg'), ctaLabel: 'Buy now', ctaHref: '/product/black-myth-wukong-pc-steam-key' },
  { id: 6, variant: 'tall' as const, title: 'Red Dead Redemption 2', subtitle: 'Outlaws for life', imageUrl: steam(1174180, 'library_600x900.jpg'), ctaLabel: 'Buy now', ctaHref: '/product/red-dead-redemption-2-pc-rockstar-key' },
];
