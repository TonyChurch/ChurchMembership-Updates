// الكشوف الورقية: عند الطباعة أو الحفظ PDF، أي جدول أعرض من الصفحة يُصغَّر ليظهر كاملًا بكل أعمدته
(function () {
    function fit() {
        document.querySelectorAll('.as-table').forEach(function (table) {
            table.style.zoom = '';
            var box = table.parentElement;
            if (!box) return;
            var css = getComputedStyle(box);
            var room = box.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
            var need = table.scrollWidth;
            if (room > 0 && need > room + 1) table.style.zoom = String(Math.floor(room / need * 980) / 1000);
        });
    }
    function reset() { document.querySelectorAll('.as-table').forEach(function (t) { t.style.zoom = ''; }); }
    window.addEventListener('beforeprint', fit);
    window.addEventListener('afterprint', reset);
})();
