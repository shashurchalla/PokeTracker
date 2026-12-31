import type { Region, Spot } from './atlas';
import { blob, hill, smooth } from './shapes';

const PLACES: [string, number, number][] = [
  ['starter', 4.15, 11.95], ['littleroot-town', 4.5, 11.5], ['route-101', 4.5, 10.5], ['oldale-town', 4.5, 9.5], ['route-103', 6, 8.5], ['altering-cave', 7.2, 8.9],
  ['route-102', 3, 9.5], ['petalburg-city', 1.5, 9.5], ['petalburg-gym', 1.75, 8.95], ['route-104-south', 0.55, 9.1], ['route-104', 0.45, 8.45], ['petalburg-woods', 0.6, 7.6],
  ['rustboro-city', 0.5, 6], ['rustboro-gym', 0.95, 6.45], ['route-116', 2.9, 5.5], ['rusturf-tunnel', 4.3, 5.7], ['verdanturf-town', 4.5, 6.5], ['route-117', 6.5, 6.5],
  ['mauville-city', 8.55, 6.5], ['mauville-gym', 9.05, 6.2], ['route-110', 8.5, 8.4], ['new-mauville', 9.1, 8.9], ['slateport-city', 8.5, 11], ['route-109', 8.5, 13.3],
  ['route-115', 0.5, 3.6], ['meteor-falls', 1.2, 2.7], ['route-114', 2, 1.5], ['fallarbor-town', 3.5, 0.5], ['desert-underpass', 2.6, 0.75], ['route-113', 6, 0.5],
  ['route-111', 8.5, 2.9], ['mirage-tower', 7.95, 2.2], ['route-112', 7.3, 3.9], ['route-112-south', 7.6, 4.5], ['fiery-path', 7.1, 3.1], ['jagged-pass', 6.35, 3.2],
  ['team-magma-hideout', 6.35, 2.3], ['lavaridge-town', 5.5, 3.5], ['lavaridge-gym', 5.1, 3.05],
  ['route-118', 11, 6.5], ['route-119', 11.5, 3], ['fortree-city', 12.5, 0.5], ['fortree-gym', 13, 0.15], ['route-120', 13.5, 2], ['scorched-slab', 13.95, 2.7],
  ['route-121', 15.6, 3.5], ['safari-zone', 16.5, 2.6], ['lilycove-city', 19, 3.5], ['team-aqua-hideout', 19.75, 3.1], ['route-122', 16.5, 5.65], ['mt-pyre', 16.5, 4.85], ['route-123', 14.5, 6.7],
  ['route-105', 0.5, 11.6], ['route-106', 1, 13.9], ['granite-cave', 1.7, 13.75], ['dewford-town', 2.5, 14.5], ['dewford-gym', 2.95, 14.15], ['route-107', 4.5, 14.6],
  ['route-108', 6.5, 14.6], ['abandoned-ship', 6.75, 14.05], ['sea-mauville', 5.9, 14.05], ['ss-tidal', 11, 12.2], ['southern-island', 12.5, 14.6],
  ['route-124', 22, 4.5], ['mossdeep-city', 25, 5.5], ['mossdeep-gym', 25.45, 5.15], ['route-125', 25.4, 4], ['shoal-cave', 24.6, 3.4], ['route-126', 20.4, 8.3],
  ['sootopolis-city', 21.5, 7.55], ['sootopolis-gym', 21.95, 7.3], ['cave-of-origin', 21.35, 7.1], ['route-127', 24.5, 7.5], ['route-128', 25.4, 9.5], ['seafloor-cavern', 24.3, 9.2],
  ['ever-grande-city', 27.4, 9.6], ['victory-road', 27.6, 8.95], ['pokemon-league', 27.45, 8.3], ['route-129', 25, 10.6], ['route-130', 22.5, 10.6], ['mirage-island', 22.3, 9.95],
  ['route-131', 19.5, 10.6], ['sky-pillar', 19.7, 9.9], ['pacifidlog-town', 17.5, 10.5], ['route-132', 15.7, 10.6], ['route-133', 13.5, 10.6], ['route-134', 11.1, 10.6],
  ['battle-frontier', 22.4, 13], ['artisan-cave', 22.95, 12.65], ['battle-resort', 24.6, 13.6],
  // Places in the sea and sky that move about in the games
  ['soaring', 22.6, 1.4], ['edge-of-space', 24.6, 0.6], ['pathless-plain', 13.1, 12.6], ['mirage-forest', 14.2, 8.9], ['mirage-cave', 20.2, 6.3], ['nameless-cavern', 18.6, 13.1],
  ['fabled-cave', 15.7, 13.4], ['gnarled-den', 10.4, 14], ['trackless-forest', 27.6, 3.2], ['crescent-isle', 27.6, 12.6], ['mirage-mountain', 20.6, 12.1],
];

const SAME: [string, string][] = [
  ['foretree-city', 'fortree-city'], ['foretree-gym', 'fortree-gym'], ['cave-of-origins', 'cave-of-origin'], ['magma-hideout', 'team-magma-hideout'],
];

const ROADS: [string, string][] = [
  ['starter', 'littleroot-town'], ['littleroot-town', 'route-101'], ['route-101', 'oldale-town'], ['oldale-town', 'route-103'], ['route-103', 'altering-cave'], ['altering-cave', 'route-110'],
  ['oldale-town', 'route-102'], ['route-102', 'petalburg-city'], ['petalburg-city', 'petalburg-gym'], ['petalburg-city', 'route-104-south'], ['route-104-south', 'route-104'],
  ['route-104', 'petalburg-woods'], ['petalburg-woods', 'rustboro-city'], ['rustboro-city', 'rustboro-gym'], ['rustboro-city', 'route-116'], ['route-116', 'rusturf-tunnel'],
  ['rusturf-tunnel', 'verdanturf-town'], ['verdanturf-town', 'route-117'], ['route-117', 'mauville-city'], ['mauville-city', 'mauville-gym'], ['mauville-city', 'route-110'],
  ['route-110', 'new-mauville'], ['route-110', 'slateport-city'], ['slateport-city', 'route-109'], ['rustboro-city', 'route-115'], ['route-115', 'meteor-falls'],
  ['meteor-falls', 'route-114'], ['route-114', 'desert-underpass'], ['desert-underpass', 'fallarbor-town'], ['fallarbor-town', 'route-113'], ['route-113', 'route-111'],
  ['route-111', 'mirage-tower'], ['route-111', 'route-112-south'], ['route-112-south', 'mauville-city'], ['route-112-south', 'route-112'], ['route-112', 'fiery-path'], ['fiery-path', 'mirage-tower'],
  ['route-112', 'jagged-pass'], ['jagged-pass', 'team-magma-hideout'], ['jagged-pass', 'lavaridge-town'], ['lavaridge-town', 'lavaridge-gym'],
  ['mauville-city', 'route-118'], ['route-118', 'route-119'], ['route-119', 'fortree-city'], ['fortree-city', 'fortree-gym'], ['fortree-city', 'route-120'], ['route-120', 'scorched-slab'],
  ['scorched-slab', 'route-121'], ['route-121', 'safari-zone'], ['route-121', 'lilycove-city'], ['lilycove-city', 'team-aqua-hideout'], ['route-118', 'route-123'],
  ['route-106', 'granite-cave'], ['granite-cave', 'dewford-town'], ['dewford-town', 'dewford-gym'], ['mossdeep-city', 'mossdeep-gym'], ['sootopolis-city', 'sootopolis-gym'],
  ['sootopolis-city', 'cave-of-origin'], ['ever-grande-city', 'victory-road'], ['victory-road', 'pokemon-league'], ['battle-frontier', 'artisan-cave'],
];

const CROSSINGS: [string, string][] = [
  ['route-104-south', 'route-105'], ['route-105', 'route-106'], ['dewford-town', 'route-107'], ['route-107', 'sea-mauville'], ['sea-mauville', 'route-108'], ['route-107', 'route-108'], ['route-108', 'abandoned-ship'],
  ['route-108', 'route-109'], ['route-109', 'gnarled-den'], ['gnarled-den', 'southern-island'], ['slateport-city', 'ss-tidal'], ['ss-tidal', 'pathless-plain'], ['pathless-plain', 'southern-island'],
  ['slateport-city', 'route-134'], ['route-134', 'route-133'], ['route-133', 'mirage-forest'], ['route-133', 'route-132'], ['route-132', 'pacifidlog-town'], ['pacifidlog-town', 'route-131'],
  ['route-131', 'sky-pillar'], ['route-131', 'route-130'], ['route-130', 'mirage-island'], ['route-130', 'route-129'], ['route-129', 'route-128'], ['route-128', 'seafloor-cavern'], ['route-128', 'ever-grande-city'],
  ['route-128', 'route-127'], ['route-127', 'mossdeep-city'], ['route-127', 'route-126'], ['route-126', 'sootopolis-city'], ['route-126', 'route-124'], ['route-124', 'lilycove-city'],
  ['route-124', 'mossdeep-city'], ['mossdeep-city', 'route-125'], ['route-125', 'shoal-cave'], ['route-121', 'mt-pyre'], ['mt-pyre', 'route-122'], ['route-122', 'route-123'],
  ['route-126', 'mirage-cave'], ['lilycove-city', 'soaring'], ['soaring', 'edge-of-space'], ['route-125', 'trackless-forest'], ['route-129', 'crescent-isle'], ['route-130', 'mirage-mountain'],
  ['mirage-mountain', 'battle-frontier'], ['battle-frontier', 'battle-resort'], ['mirage-mountain', 'nameless-cavern'], ['nameless-cavern', 'fabled-cave'], ['fabled-cave', 'route-132'],
];

const MAINLAND = smooth([
  [-0.6, -0.3], [2.4, -0.7], [6, -0.6], [10, -0.8], [13.4, -0.7], [15, 0.7], [17, 1.6], [19.6, 2.2], [20.6, 3.2], [20.1, 4.2], [18.8, 4.25], [17.5, 3.95], [16, 3.85], [15.1, 4.2], [14.9, 5.1],
  [15.4, 5.95], [16.9, 6.15], [18, 5.6], [18.9, 5.6], [19, 6.3], [17.8, 7.2], [16.2, 7.6], [13.8, 7.5], [12.2, 7.4], [11.3, 6.95], [10.7, 6.95], [10.2, 7.7], [9.8, 9], [9.6, 10.6], [9.5, 12], [8.6, 12.6], [7.6, 12], [7.4, 10.8], [7.5, 9.7], [6.4, 9.3], [5.7, 10.2],
  [5.5, 11.6], [4.9, 12.6], [3.9, 12.7], [3.1, 11.9], [2.6, 10.7], [1.6, 10.3], [0.5, 9.9], [-0.2, 9.1], [-0.4, 7.6], [-0.5, 5.6], [-0.2, 3.8], [-0.7, 1.6],
]);
const isle = (x: number, y: number, wide: number, tall = wide * 0.8): Spot[] => blob(x, y, wide, tall, x + y);

export const HOENN: Region = {
  edge: { left: -2.4, top: -2.4, right: 30, bottom: 16.8 },
  land: [
    MAINLAND, isle(2.2, 14.25, 1.5, 0.9), isle(16.5, 4.85, 0.48, 0.42), isle(25.1, 5.4, 1, 0.75), isle(21.55, 7.4, 0.95, 0.75), isle(27.5, 9, 0.75, 1.35), isle(17.5, 10.5, 0.5, 0.36), isle(24.6, 3.35, 0.45, 0.34),
    isle(19.7, 9.8, 0.4, 0.32), isle(22.3, 9.85, 0.4, 0.3), isle(12.5, 14.6, 0.5, 0.4), isle(22.6, 12.9, 1, 0.65), isle(24.6, 13.6, 0.6, 0.45), isle(13.1, 12.6, 0.5, 0.36), isle(14.2, 8.9, 0.5, 0.36),
    isle(20.2, 6.3, 0.36, 0.28), isle(11.9, 9.1, 0.75, 0.45), isle(18.6, 13.1, 0.45, 0.35), isle(15.7, 13.4, 0.45, 0.35), isle(10.4, 14, 0.42, 0.34), isle(27.6, 3.2, 0.55, 0.42), isle(27.6, 12.6, 0.55, 0.36), isle(20.6, 12.1, 0.5, 0.36),
  ],
  hills: [hill(6.4, 2.4, 1.1, 0.8, 0), hill(3.2, 3.6, 1.2, 0.9, 1), hill(10, 4.6, 0.8, 0.7, 2), hill(14.8, 1.9, 0.8, 0.6, 3), hill(6.6, 7.5, 0.7, 0.4, 4), hill(2.4, 7.5, 0.9, 0.6, 5), hill(12.8, 4.8, 0.9, 0.7, 6), hill(21.55, 7.4, 0.78, 0.6, 7), hill(17, 6.75, 0.9, 0.3, 8)].flat(),
  waves: [[-1.4, 7], [-1.3, 12.6], [3.4, 13.2], [5.4, 15.6], [8, 15.7], [12.9, 10], [12.4, 11.4], [16.6, 12], [18.7, 8.8], [21.4, 5.5], [23.2, 6.1], [23.5, 11.8], [26.6, 7.3], [28.9, 6], [29, 11.2], [19.8, 1], [26.8, 1.6], [14, 15.6], [20.6, 14.8], [26, 15.4], [17, 9]],
  places: new Map(PLACES.map(([id, x, y]) => [id, [x, y]])),
  same: new Map(SAME),
  ways: [...ROADS.map(([a, b]) => [a, b, false] as const), ...CROSSINGS.map(([a, b]) => [a, b, true] as const)],
};
