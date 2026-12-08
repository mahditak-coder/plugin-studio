// ابزار ویرایشگر: مرتب‌سازی متن انتخاب‌شده با پیش‌نمایش و تأیید.
const { Plugin, Notice, Modal, Setting } = require('obsidian');

function clean(text) {
  return String(text).split(/\r?\n/).map((l) => l.replace(/\s+$/, '')).filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

class ConfirmModal extends Modal {
  constructor(app, before, after, onApply) { super(app); this.before = before; this.after = after; this.onApply = onApply; }
  onOpen() {
    this.titleEl.setText('تأیید تغییر متن');
    this.contentEl.createEl('p', { text: `قبل: ${this.before.length} نویسه · بعد: ${this.after.length} نویسه` });
    const pre = this.contentEl.createEl('pre', { cls: 'plugin-studio-mono' });
    pre.setText(this.after.slice(0, 2000));
    new Setting(this.contentEl).addButton((b) => b.setButtonText('اعمال').setCta().onClick(() => { this.onApply(); this.close(); }))
      .addButton((b) => b.setButtonText('انصراف').onClick(() => this.close()));
  }
  onClose() { this.contentEl.empty(); }
}

module.exports = class EditorToolPlugin extends Plugin {
  async onload() {
    this.addCommand({
      id: 'clean-selection',
      name: 'مرتب‌سازی متن انتخاب‌شده',
      editorCallback: (editor) => {
        const before = editor.getSelection();
        if (!before) { new Notice('متنی انتخاب نشده است.'); return; }
        const after = clean(before);
        new ConfirmModal(this.app, before, after, () => {
          editor.replaceSelection(after);
          new Notice('متن به‌روزرسانی شد.');
        }).open();
      },
    });
  }
};
