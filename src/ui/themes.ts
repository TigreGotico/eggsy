/** Spec 7: eggsy.theme - bright | high-contrast | dark. */
import * as Blockly from 'blockly';

export type ThemeName = 'bright' | 'high-contrast' | 'dark';

const bright = new Blockly.Theme('eggsy-bright');

const highContrast = Blockly.Theme.defineTheme('eggsy-high-contrast', {
  name: 'eggsy-high-contrast',
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: '#ffffff',
    toolboxBackgroundColour: '#ffffff',
    toolboxForegroundColour: '#000000',
    flyoutBackgroundColour: '#f2f2f2',
    flyoutForegroundColour: '#000000',
    scrollbarColour: '#000000',
    insertionMarkerColour: '#000000',
    insertionMarkerOpacity: 1,
  },
});

const dark = Blockly.Theme.defineTheme('eggsy-dark', {
  name: 'eggsy-dark',
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: '#1e1e1e',
    toolboxBackgroundColour: '#2d2d2d',
    toolboxForegroundColour: '#ffffff',
    flyoutBackgroundColour: '#272727',
    flyoutForegroundColour: '#ffffff',
    scrollbarColour: '#8a8a8a',
  },
});

export const THEMES: Record<ThemeName, Blockly.Theme> = {
  bright,
  'high-contrast': highContrast,
  dark,
};

export function applyPageTheme(name: ThemeName): void {
  document.body.dataset.eggsyTheme = name;
}
