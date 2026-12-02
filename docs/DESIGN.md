# Eneba design reference

Measured from eneba.com on 2 Dec 2026 (headless Chrome, computed styles). Screenshots: `docs/design-ref/*-d.png` (1440 px desktop, full page) and `*-m.png` (390 px mobile).

## Tokens

| Token | Value | Where |
|---|---|---|
| `--bg` | `#4618AC` rgb(70,24,172) | page background |
| `--bg-dark` | `#1F0A4D` rgb(31,10,77) | product cards, alternating sections, inputs |
| `--bg-nav` | `#351183` rgb(53,17,131) | second header row (category links) |
| `--bg-panel` | `#5A2BD0`-ish (lighter purple) | filter sidebar, right buy box |
| `--accent` | `#FAD318` rgb(250,211,24) | primary buttons ("Add to cart", "Register"), links like "Read more", "3 more" |
| `--text` | `#FFFFFF` | |
| `--text-muted` | `#B3AAC9` rgb(179,170,201) | "From", meta text |
| `--text-soft` | `#DCD8E6` | secondary text |
| `--green` | `#84E916` rgb(132,233,22) | "-49%" discount, cashback text |
| `--teal` | `#63E3C2` rgb(99,227,194) | region label (GLOBAL), "CASHBACK" badge bg, card border highlight |
| `--teal-dark` | `#23C299` | |
| `--violet` | `#7A4EDF` rgb(122,78,223) | hover / borders |
| `--pink` | `#E76A8C` | non-global region label (EUROPE, UNITED KINGDOM) |
| `--red` | Giveaway button bg ≈ `#E23A5E` | |
| radius | **0 everywhere** (square buttons, cards, inputs) | |
| font | `metropolis, Arial, Helvetica, sans-serif` (Metropolis = SIL OFL font) | |

Typography: body 16/400; section titles 30/700 ("Recommended for you" + small ⓘ); card title 13–14/700 two lines clamp; price 22/700; buttons 15/800; nav links 16/400; header search placeholder 18/600.

## Layout
- Container ~1200 px centered (120 px side margins at 1440).
- Header row 1 (~96 px, `--bg`): logo left, wide search input (transparent bg, 1px white/40% border, magnifier icon left, placeholder "Search for games, top-ups and more"), language/currency, wishlist heart, cart icon, "Log in | Register".
- Header row 2 (~50 px, `--bg-nav`): hamburger "Categories", text links, red outlined "Giveaway" pill-ish button (radius small).
- Homepage: hero = row of tall promo tiles (banners), then icon category rail (Games, Gaming eCards, eGift Cards, Steam, PSN, Xbox… white line icons + label), then sections "Recommended for you", "Top games", "Best selling…" each a horizontal row of 5–6 cards + outlined "Show all" button centred; sections alternate `--bg` / `--bg-dark` full-width bands.
- Product card (~224 px wide, `--bg-dark`): cover image (top ~210 px) with green-teal "CASHBACK"/badge at bottom-left and a thin black strip with platform logo + name; then title (2 lines, bold 13 px), region label (teal for GLOBAL, pink otherwise, uppercase 12 px bold), "From €29.99 -49%" (strikethrough muted + green %), big price "€15.39", then full-width yellow "Add to cart" and outlined white "View offers" buttons. Highlighted cards have 1px teal border.
- Store page: title H1 30/700; left sidebar (~220 px, `--bg-panel` sections): Price range (two inputs), Country select, Product type checkboxes with counts, Genres, Regions, Operating system, each collapsible with chevron and "3 more" yellow link; right: "Results found: 1000+" and sort dropdown "Popularity: Most popular"; 4-column grid; pagination (square boxes, current page yellow).
- Product page: breadcrumb; left cover (~224×314) + title H1 26/700 + 2×2 feature list (Global / Steam / Digital key / Instant refunds with outlined icons, small muted text with yellow links); screenshots strip; right column buy box (`--bg-panel`) with price, "Buy now"/"Add to cart" yellow, and offers ("Other offers" list with seller name, rating %, price, Add to cart); reviews and description below in `--bg-dark` panels with tabs.
- Mobile: header collapses to logo + icons, search below; grid becomes 2 columns; filters in a drawer.

## Our rules
- Recreate the look with our own code; do not copy Eneba's logo file or images. Use a text wordmark "eneba"-style in Metropolis + a simple own mark, and a footer line saying this is a homework clone, not affiliated.
- Product art: Steam CDN capsule images of real games (`https://cdn.cloudflare.steamstatic.com/steam/apps/<appid>/header.jpg`), stored as URLs in the DB.
