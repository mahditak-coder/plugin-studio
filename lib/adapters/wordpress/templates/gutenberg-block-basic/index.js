/* ثبت بلوک بدون build step: از wp.element و wp.blockEditor استفاده می‌کند. */
(function (wp) {
  'use strict';
  if (!wp || !wp.blocks || !wp.element) return;
  var el = wp.element.createElement;
  var useBlockProps = wp.blockEditor && wp.blockEditor.useBlockProps ? wp.blockEditor.useBlockProps : function (p) { return p; };

  wp.blocks.registerBlockType('{{SLUG}}/product-card', {
    edit: function (props) {
      var a = props.attributes;
      var set = props.setAttributes;
      var blockProps = useBlockProps({ className: '{{SLUG}}-card' });
      return el(
        'div',
        blockProps,
        el('input', { type: 'text', value: a.title, placeholder: 'عنوان محصول', onChange: function (e) { set({ title: e.target.value }); } }),
        el('input', { type: 'text', value: a.price, placeholder: 'قیمت', onChange: function (e) { set({ price: e.target.value }); } })
      );
    },
    save: function () { return null; }
  });
})(window.wp);
