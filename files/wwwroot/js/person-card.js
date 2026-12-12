// (2026-12-10، طلب المستخدم) أيقونة 🔍 بجوار كل اسم في القوائم: بطاقة بكل ما يخص الشخص دون مغادرة القائمة.
// تعمل حين يحمل <body> السمة data-person-card (الإدارة والسكرتارية). لإيقافها في قائمة: data-no-person-card.
(function () {
    const url = document.body.dataset.personCard;
    if (!url) return;
    const PERSON = /\/Members\/Details\/(\d+)|\/Servants\/Profile\?(?:.*&)?memberId=(\d+)|\/hubs\/[^/]+\/[^/]+\/(?:students|teachers)\/\d+(?:$|\?)/i;
    let dialog;

    function open(memberId, name) {
        if (!dialog) {
            dialog = document.createElement('dialog');
            dialog.className = 'pcard-dialog no-print';
            dialog.innerHTML = '<div class="pcard__head"><h5></h5><button type="button" class="btn-close" aria-label="إغلاق"></button></div><div class="pcard__body"></div>';
            dialog.addEventListener('click', event => { if (event.target === dialog || event.target.closest('.btn-close')) dialog.close(); });
            document.body.appendChild(dialog);
        }
        const body = dialog.querySelector('.pcard__body');
        dialog.querySelector('h5').textContent = name;
        body.textContent = 'جارٍ البحث…';
        dialog.showModal();
        const query = new URLSearchParams({ name, returnUrl: location.pathname + location.search });
        if (memberId) query.set('memberId', memberId);
        fetch(url + '?' + query)
            .then(reply => { if (!reply.ok || reply.redirected) throw new Error(); return reply.text(); })
            .then(html => { body.innerHTML = html; })
            .catch(() => { body.textContent = 'تعذّر فتح البطاقة.'; });
    }

    function button(memberId, name) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'pcard-btn no-print';
        item.title = 'بحث عن «' + name + '» في البرنامج';
        item.setAttribute('aria-label', item.title);
        item.innerHTML = '<i class="bi bi-search" aria-hidden="true"></i>';
        item.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); open(memberId, name); });
        return item;
    }

    // للجداول التي تُرسم بعد تحميل الصفحة (حسابات الصيدلية في site.js): الزر نفسه عند الطلب
    window.personCardButton = button;

    function setup() {
        const main = document.querySelector('.app-main');
        if (!main) return;
        const done = new WeakSet();
        main.querySelectorAll('td a[href], li a[href]').forEach(link => {
            const found = PERSON.exec(link.getAttribute('href'));
            const name = link.textContent.trim();
            // رابط الاسم وحده (لا أزرار «الملف» ولا القوائم والتبويبات)
            if (!found || name.split(/\s+/).length < 2 || link.closest('[data-no-person-card], nav, .dropdown-menu, .ch-tools') || /btn/.test(link.className)) return;
            const row = link.closest('tr, li');
            if (done.has(row)) return;
            done.add(row);
            link.after(button(found[1] || found[2] || null, name));
        });
        // صفوف بلا رابط (مثل شماس غير مربوط بملف): الاسم من التحديد المتعدد
        main.querySelectorAll('tr[data-bulk-name]').forEach(row => {
            if (done.has(row) || row.closest('[data-no-person-card]')) return;
            const name = row.dataset.bulkName.trim();
            const cell = Array.from(row.cells).find(item => item.textContent.includes(name));
            if (cell) { done.add(row); cell.appendChild(button(null, name)); }
        });
    }

    // الإضافة من البطاقة: «مخدوم» بالإجراء الجماعي القائم، ودور الخدمة بتكليف
    document.addEventListener('submit', event => {
        const form = event.target;
        if (form.matches('[data-pcard-add]')) {
            const role = form.elements.role.value;
            const place = form.elements.target.selectedOptions[0].text;
            if (!confirm('إضافة «' + form.dataset.person + '» إلى «' + place + '» بدور «' + role + '»؟')) { event.preventDefault(); return; }
            if (role !== 'مخدوم') form.action = form.dataset.serveUrl;
        } else if (form.matches('[data-pcard-join]')) {
            const relation = form.closest('.pcard').querySelector('[data-pcard-relation]');
            let message = 'إضافة «' + form.dataset.person + '» إلى أسرة «' + form.dataset.family + '» بصفة «' + relation.selectedOptions[0].text + '»؟';
            if (form.dataset.same) message += '\n\nتنبيه: في هذه الأسرة «' + form.dataset.same + '». إن كان هو الشخص نفسه فاضغط «إلغاء» حتى لا يتكرر.';
            if (!confirm(message)) { event.preventDefault(); return; }
            form.elements.role.value = relation.value;
        } else if (form.matches('[data-pcard-edu]')) {
            const id = form.querySelector('[data-pcard-class]').value;
            form.action = '/hubs/education/pns/classes/' + id + '/add-member';
        }
    }, true);

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
