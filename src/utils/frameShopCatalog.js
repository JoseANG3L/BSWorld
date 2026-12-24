import { FRAME_RARITIES, getFrameRarity } from '../config/frameRarities.js';
import { FRAME_IMAGE_THEMES, FRAME_THEME_CATEGORIES } from '../config/frameThemes.js';
import { getFrameEffectType, getFrameThemeCategory } from '../config/frameImageEffects.js';

const matchesSelection = (selection, id) => selection.length === 0 || selection.includes(id);

export function getFrameShopSection(frame) {
  const category = getFrameThemeCategory(frame);
  return category === 'festive' ? 'festive' : category ? 'themes' : 'general';
}

export function filterShopFrames(frames, tab, filters) {
  return frames.filter(frame => {
    const inSection = tab === 'mine' ? frame.owned : getFrameShopSection(frame) === tab;
    return inSection && matchesSelection(filters.rarities, getFrameRarity(frame).id) &&
      matchesSelection(filters.effects, getFrameEffectType(frame)) &&
      matchesSelection(filters.categories, getFrameThemeCategory(frame));
  });
}

const byPrice = (first, second) => first.price - second.price || first.sort_order - second.sort_order;

export function groupShopFrames(frames) {
  const rarityGroups = FRAME_RARITIES.map(heading => ({
    kind: 'rarity', heading,
    frames: frames.filter(frame => !getFrameThemeCategory(frame) && getFrameRarity(frame).id === heading.id).sort(byPrice),
  }));
  const categoryGroups = FRAME_THEME_CATEGORIES.map(heading => ({
    kind: 'theme', heading,
    frames: frames.filter(frame => getFrameThemeCategory(frame) === heading.id).sort(byPrice),
  }));
  return [...rarityGroups, ...categoryGroups].filter(group => group.frames.length > 0);
}

export function getShopSkeletonGroups(tab, filters) {
  if (tab === 'mine') return [];
  if (tab === 'general') {
    return FRAME_RARITIES.filter(rarity => matchesSelection(filters.rarities, rarity.id)).map(heading => {
      const staticCount = heading.id === 'common' ? heading.catalogCount : 0;
      const borderCount = heading.catalogCount - heading.imageCount - heading.themeCount - staticCount;
      const count = (matchesSelection(filters.effects, 'static') ? staticCount : 0) +
        (matchesSelection(filters.effects, 'image') ? heading.imageCount : 0) +
        (matchesSelection(filters.effects, 'border') ? borderCount : 0);
      return { kind: 'rarity', heading, count };
    }).filter(group => group.count > 0);
  }

  return FRAME_THEME_CATEGORIES.filter(category => (tab === 'festive') === (category.id === 'festive') &&
    matchesSelection(filters.categories, category.id)).map(heading => ({
    kind: 'theme', heading,
    count: Object.values(FRAME_IMAGE_THEMES).filter(theme => (theme.category ?? 'other') === heading.id &&
      matchesSelection(filters.rarities, theme.catalogRarity)).length,
  })).filter(group => group.count > 0);
}
