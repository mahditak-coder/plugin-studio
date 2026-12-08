/* پوشش سبک namespace: در Chrome از chrome و در Firefox از browser استفاده می‌کند. */
(function (g) {
  'use strict';
  g.extApi = (typeof browser !== 'undefined' && browser.runtime) ? browser : chrome;
})(typeof self !== 'undefined' ? self : window);
