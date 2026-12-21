// Answers one question: is this feature unlocked?
// In version 1 every feature is free, so the answer is always yes.
// Later, paid features can be locked here without touching the rest of the app.

export const FEATURES = Object.freeze({
  PRINT_QUALITY: 'printQuality', // 4096 pixel export
  EXTRA_LOOKS: 'extraLooks',     // looks beyond the three free ones
  ROUND_PLATE: 'roundPlate',     // the round plate shape
  HEX_PLATE: 'hexPlate',         // the hexagon plate shape
  DUET: 'duet',                  // two voices in one print
});

export function isUnlocked(feature) {
  void feature;
  return true;
}
