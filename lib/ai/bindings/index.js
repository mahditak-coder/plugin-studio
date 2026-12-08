// نقشهٔ bindingهای AI.
import wordpress from './wordpress.js';
import browserExtension from './browser-extension.js';
import userscript from './userscript.js';
import vscode from './vscode.js';
import obsidian from './obsidian.js';
import figma from './figma.js';
import devTooling from './dev-tooling.js';
import messagingBot from './messaging-bot.js';

export const BINDINGS = {
  wordpress,
  'browser-extension': browserExtension,
  userscript,
  vscode,
  obsidian,
  figma,
  'dev-tooling': devTooling,
  'messaging-bot': messagingBot,
};
