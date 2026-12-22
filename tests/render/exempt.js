// Visualizers whose first preset is known to jump where the loop closes, and why. The render tests expect the
// jump, and say so when one is fixed, so this list can only shrink.
'use strict';
const KNOWN_JUMPS = {
  chains: 'the colour follows the link number, which has moved on when the loop closes',
  pills: 'each capsule is random by row number, and the rows have scrolled on when the loop closes',
  bubbles: 'the colour follows the wave phase, which ends on another palette position',
  cubeField: 'each cube is random by cell number, and the field has flown on when the loop closes',
  jellyfish: 'marine snow is random by cell number, and the cells have fallen on when the loop closes',
};
module.exports = {KNOWN_JUMPS};
