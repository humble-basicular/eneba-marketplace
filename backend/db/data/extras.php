<?php

/**
 * Non-game catalogue: DLC, gift cards, subscriptions and in-game currency,
 * plus a few extra store/region listings of games from games.php.
 *
 * Gift cards, subscriptions and points have no Steam art: coverUrl is null
 * and the frontend draws a branded tile.
 */
return [
    // [steamAppId|null, name, type, platform, region, genres, developer, publisher, releaseDate, msrpCents, popularity, rating, ratingsCount, description]
    'products' => [
        [2778580, 'Elden Ring: Shadow of the Erdtree', 'dlc', 'steam', 'global', 'action,rpg', 'FromSoftware', 'Bandai Namco Entertainment', '2024-06-21', 3999, 820, 4.6, 6120,
            'Follow Miquella into the Land of Shadow in the largest expansion FromSoftware has made. New weapons, spells and some of the hardest bosses in the game. Requires Elden Ring.'],
        [2138330, 'Cyberpunk 2077: Phantom Liberty', 'dlc', 'steam', 'global', 'action,rpg', 'CD PROJEKT RED', 'CD PROJEKT RED', '2023-09-26', 2999, 760, 4.7, 5340,
            'A spy-thriller expansion set in the walled-off district of Dogtown, with Idris Elba as agent Solomon Reed. Requires Cyberpunk 2077.'],
        [378649, 'The Witcher 3: Hearts of Stone', 'dlc', 'steam', 'global', 'rpg', 'CD PROJEKT RED', 'CD PROJEKT RED', '2015-10-13', 999, 380, 4.8, 4120,
            'Geralt makes a deal with the mysterious Man of Glass and an immortal bandit. Ten-plus hours of new story for The Witcher 3.'],
        [1118010, 'Monster Hunter World: Iceborne', 'dlc', 'steam', 'global', 'action,rpg,co-op', 'CAPCOM', 'CAPCOM', '2020-01-09', 3999, 420, 4.7, 3870,
            'A massive expansion that adds the frozen Hoarfrost Reach, Master Rank and new monsters. Requires Monster Hunter: World.'],

        [null, 'Steam Gift Card 20 EUR', 'gift-card', 'steam', 'europe', '', null, 'Valve', null, 2000, 900, null, 0,
            'Adds 20 EUR to a Steam Wallet. Works only on accounts with EUR as the wallet currency.'],
        [null, 'Steam Gift Card 50 EUR', 'gift-card', 'steam', 'europe', '', null, 'Valve', null, 5000, 780, null, 0,
            'Adds 50 EUR to a Steam Wallet for games, DLC and in-game items. Works on EUR wallets.'],
        [null, 'PlayStation Store Gift Card 50 EUR', 'gift-card', 'psn', 'europe', '', null, 'Sony Interactive Entertainment', null, 5000, 760, null, 0,
            'Top up your PlayStation Network wallet with 50 EUR. For accounts registered in eurozone countries.'],
        [null, 'PlayStation Store Gift Card 20 GBP', 'gift-card', 'psn', 'united-kingdom', '', null, 'Sony Interactive Entertainment', null, 2350, 420, null, 0,
            'Adds 20 GBP to a UK PlayStation Network wallet.'],
        [null, 'Xbox Gift Card 25 EUR', 'gift-card', 'xbox', 'europe', '', null, 'Microsoft', null, 2500, 640, null, 0,
            'Adds 25 EUR to your Microsoft account for games, apps and add-ons on Xbox and Windows.'],
        [null, 'Xbox Gift Card 50 USD', 'gift-card', 'xbox', 'north-america', '', null, 'Microsoft', null, 4700, 380, null, 0,
            'Adds 50 USD to a US Microsoft account.'],
        [null, 'Nintendo eShop Card 35 EUR', 'gift-card', 'nintendo', 'europe', '', null, 'Nintendo', null, 3500, 520, null, 0,
            'Adds 35 EUR to a Nintendo Account for games and DLC on Nintendo Switch.'],
        [null, 'Battle.net Gift Card 20 EUR', 'gift-card', 'battle-net', 'europe', '', null, 'Blizzard Entertainment', null, 2000, 360, null, 0,
            'Adds 20 EUR to your Battle.net balance for games, expansions and in-game items.'],

        [null, 'Xbox Game Pass Ultimate 1 Month', 'subscription', 'xbox', 'global', '', null, 'Microsoft', null, 2699, 880, null, 0,
            'One month of Game Pass Ultimate: hundreds of games on console, PC and cloud, plus online multiplayer.'],
        [null, 'Xbox Game Pass Ultimate 3 Months', 'subscription', 'xbox', 'turkey', '', null, 'Microsoft', null, 8097, 600, null, 0,
            'Three months of Game Pass Ultimate for Turkish Microsoft accounts.'],
        [null, 'PlayStation Plus Essential 12 Months', 'subscription', 'psn', 'europe', '', null, 'Sony Interactive Entertainment', null, 7199, 720, null, 0,
            'A year of PlayStation Plus Essential: online multiplayer, monthly games and cloud saves.'],
        [null, 'PlayStation Plus Extra 3 Months', 'subscription', 'psn', 'united-kingdom', '', null, 'Sony Interactive Entertainment', null, 4199, 380, null, 0,
            'Three months of PlayStation Plus Extra with a catalogue of hundreds of PS4 and PS5 games. UK accounts only.'],
        [null, 'Nintendo Switch Online 12 Months', 'subscription', 'nintendo', 'europe', '', null, 'Nintendo', null, 1999, 480, null, 0,
            'Twelve months of online play, cloud saves and the classic NES and SNES library.'],
        [null, 'EA Play 1 Month', 'subscription', 'ea-app', 'global', '', null, 'Electronic Arts', null, 499, 340, null, 0,
            'One month of EA Play: a library of EA games, early trials of new releases and member discounts.'],
        [null, 'Ubisoft+ Premium 1 Month', 'subscription', 'ubisoft-connect', 'global', '', null, 'Ubisoft', null, 1799, 300, null, 0,
            'One month of Ubisoft+ Premium with new releases on day one and a catalogue of Ubisoft classics.'],

        [null, 'Fortnite 1,000 V-Bucks', 'game-points', 'epic', 'global', '', null, 'Epic Games', null, 899, 820, null, 0,
            'One thousand V-Bucks for the Fortnite Item Shop and Battle Pass.'],
        [null, 'EA Sports FC 25 2,800 FC Points', 'game-points', 'ea-app', 'global', '', null, 'Electronic Arts', null, 2499, 600, null, 0,
            'FC Points for Ultimate Team packs and cosmetics in EA Sports FC 25.'],
        [null, 'Call of Duty Points 2,400', 'game-points', 'battle-net', 'global', '', null, 'Activision', null, 1999, 520, null, 0,
            'COD Points for Battle Pass and bundles in Black Ops 6 and Warzone.'],
        [null, 'Rainbow Six Siege 2,670 R6 Credits', 'game-points', 'ubisoft-connect', 'global', '', null, 'Ubisoft', null, 1999, 360, null, 0,
            'R6 Credits for operators, skins and the battle pass in Rainbow Six Siege.'],
    ],

    // Same game sold as a key for another store or region: [steamAppId, platform, region, msrpCents].
    'variants' => [
        [1245620, 'psn', 'europe', 6999],
        [1245620, 'xbox', 'north-america', 5999],
        [1091500, 'steam', 'turkey', 5999],
        [990080, 'epic', 'global', 5999],
        [413150, 'nintendo', 'europe', 1399],
        [2669320, 'psn', 'united-kingdom', 6999],
    ],
];
