// نقشهٔ bindingهای AI.
import wordpress from './wordpress.js';
import browserExtension from './browser-extension.js';
import userscript from './userscript.js';
import vscode from './vscode.js';
import obsidian from './obsidian.js';
import figma from './figma.js';

export const BINDINGS = {
  wordpress,
  'browser-extension': browserExtension,
  userscript,
  vscode,
  obsidian,
  figma,
};
