// نمونهٔ TypeScript: منطق اصلی در main.js آماده است.
import { Plugin, Notice } from 'obsidian';

export default class ExamplePlugin extends Plugin {
  async onload(): Promise<void> {
    this.addCommand({ id: 'typed-hello', name: 'سلام TypeScript', callback: () => new Notice('سلام') });
  }
}
