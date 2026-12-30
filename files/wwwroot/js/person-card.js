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
        item.dataset.name = name;
        if (memberId) item.dataset.member = memberId;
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
        watch(main);
    }

    // (2026-12-12، طلب المستخدم) «بجوار أي عضو في أي مكان»: كل نص في الصفحة (رابط أو نص عادي، مرسوم مع الصفحة
    // أو بعدها) يطابق اسم عضو مسجل كاملًا يأخذ الأيقونة. الخادم هو من يحدد الأسماء (Families/PersonNames).
    const SKIP = 'select, option, button, textarea, script, style, template, svg, nav, [contenteditable], [data-no-person-card], .dropdown-menu, .ch-tools, .btn, .ui-btn, .pcard';
    const seen = new WeakSet();
    const known = new Map(); // النص ← رقم العضو، أو null لاسم متشابه، أو false لغير الأعضاء

    function candidate(text) {
        const name = text.slice(text.lastIndexOf(':') + 1).replace(/[\s،,.؛]+$/, '').trim();
        // حروف عربية ومسافات فقط، من كلمتين إلى ثمانٍ
        if (name.length < 5 || name.length > 70 || !/^[ء-ْٰٱی ک]+(\s+[ء-ْٰٱیک]+){1,7}$/.test(name)) return null;
        return name.replace(/\s+/g, ' ');
    }

    function collect(root, found) {
        if (root.nodeType === 3) {
            if (root.parentElement && !root.parentElement.closest(SKIP)) take(root, found);
            return;
        }
        if (root.nodeType !== 1 || root.closest(SKIP)) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
            acceptNode: node => node.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : node.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP
        });
        while (walker.nextNode()) take(walker.currentNode, found);
    }

    function take(node, found) {
        if (seen.has(node)) return;
        const name = candidate(node.nodeValue);
        if (name) found.push({ node, name });
    }

    const flexible = element => /flex|grid/.test(getComputedStyle(element).display);

    function place(entries) {
        // القراءة أولًا ثم الكتابة، حتى لا يعاد حساب تخطيط الصفحة مع كل اسم
        const plan = [];
        const taken = new Map();
        entries.forEach(({ node, name }) => {
            const id = known.get(name);
            const parent = node.parentElement;
            if (id === false || id === undefined || !parent || !node.isConnected || seen.has(node)) return;
            seen.add(node);
            // أيقونة واحدة للشخص في الصف أو البطاقة
            const row = parent.closest('tr, li, article') || parent.closest('a') || parent;
            if (row.querySelector('.pcard-btn[data-name="' + name + '"]' + (id ? ', .pcard-btn[data-member="' + id + '"]' : ''))) return;
            let names = taken.get(row);
            if (!names) taken.set(row, names = new Set());
            if (names.has(name)) return;
            names.add(name);
            const link = parent.closest('a');
            const after = link && link.textContent.trim() === node.nodeValue.trim()
                && getComputedStyle(link).display === 'inline' && !flexible(link.parentElement) ? link : null;
            plan.push({ node, name, id, after, wrap: !after && flexible(parent) });
        });
        plan.forEach(({ node, name, id, after, wrap }) => {
            const item = button(id, name);
            if (after) after.after(item);
            else if (wrap) {
                // داخل flex/grid يبقى الاسم وأيقونته عنصرًا واحدًا فلا يتغير ترتيب الصفحة
                const box = document.createElement('span');
                node.before(box);
                box.append(node, item);
            } else node.after(item);
        });
    }

    async function mark(roots) {
        const found = [];
        roots.forEach(root => { if (root.isConnected) collect(root, found); });
        const ask = [...new Set(found.map(entry => entry.name))].filter(name => !known.has(name));
        if (ask.length) {
            const token = document.querySelector('input[name="__RequestVerificationToken"]')?.value;
            try {
                const reply = await fetch(url.replace(/PersonCard$/, 'PersonNames'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', RequestVerificationToken: token || '' },
                    body: JSON.stringify(ask)
                });
                if (!reply.ok || reply.redirected) return;
                const ids = await reply.json();
                ask.forEach(name => known.set(name, Object.prototype.hasOwnProperty.call(ids, name) ? ids[name] : false));
            } catch { return; }
        }
        place(found);
    }

    function watch(main) {
        let pending = new Set(), timer = 0;
        mark([main]);
        new MutationObserver(changes => {
            changes.forEach(change => change.addedNodes.forEach(node => {
                if ((node.nodeType === 1 && !node.classList.contains('pcard-btn')) || node.nodeType === 3) pending.add(node);
            }));
            if (!pending.size) return;
            clearTimeout(timer);
            timer = setTimeout(() => { const roots = [...pending]; pending = new Set(); mark(roots); }, 250);
        }).observe(main, { childList: true, subtree: true });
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
