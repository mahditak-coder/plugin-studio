// ==UserScript==
// @name        {{NAME}}
// @namespace   https://plugin-studio.local/{{SLUG}}
// @version     1.0.0
// @description افزودن دکمهٔ کپی به بلاک‌های کد
// @author      Plugin Studio
// @match       https://example.com/*
// @grant       GM_setValue
// @grant       GM_getValue
// @run-at      document-idle
// ==/UserScript==

(function () {
  'use strict';

  function addCopyButtons() {
    for (const block of document.querySelectorAll('pre code')) {
      if (block.parentElement.querySelector('.ps-copy')) continue;
      const btn = document.createElement('button');
      btn.className = 'ps-copy';
      btn.type = 'button';
      btn.textContent = 'کپی';
      btn.style.cssText = 'margin-inline-start:8px;padding:2px 8px;border-radius:6px;border:1px solid #7c5cfc;background:#7c5cfc;color:#fff;font:11px Tahoma;cursor:pointer;';
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(block.textContent || '');
          btn.textContent = 'کپی شد';
          const count = Number(GM_getValue('copies', 0)) + 1;
          GM_setValue('copies', count);
        } catch (e) {
          btn.textContent = 'خطا';
        }
        setTimeout(() => { btn.textContent = 'کپی'; }, 1200);
      });
      block.parentElement.appendChild(btn);
    }
  }

  addCopyButtons();
  const observer = new MutationObserver(() => addCopyButtons());
  observer.observe(document.body, { childList: true, subtree: true });
})();
