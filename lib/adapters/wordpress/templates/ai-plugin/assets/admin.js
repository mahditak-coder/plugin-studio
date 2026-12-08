/* ارسال امن درخواست خلاصه‌سازی به admin-ajax با nonce. */
(function () {
  'use strict';
  document.addEventListener('click', function (event) {
    var btn = event.target.closest('#{{PREFIX}}summarize');
    if (!btn || !window.{{PREFIX}}AI) return;
    var conf = window.{{PREFIX}}AI;
    var out = document.getElementById('{{PREFIX}}result');
    out.textContent = 'در حال ارسال…';
    var data = new URLSearchParams();
    data.append('action', conf.action);
    data.append('nonce', conf.nonce);
    data.append('post_id', btn.getAttribute('data-post'));
    fetch(conf.ajaxUrl, { method: 'POST', credentials: 'same-origin', body: data })
      .then(function (r) { return r.json(); })
      .then(function (json) {
        out.textContent = json && json.data && json.data.message ? json.data.message : (json.data && json.data.summary) || 'پاسخی دریافت نشد.';
      })
      .catch(function (err) { out.textContent = 'خطا: ' + err.message; });
  });
})();
