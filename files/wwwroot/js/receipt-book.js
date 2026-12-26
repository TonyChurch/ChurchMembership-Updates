// صفحة دفتر الإيصالات: المجموع الحي، تاريخ الإيصال التلقائي، فرق التسوية، وتأكيد الأزرار الحساسة
(function () {
    // الأرقام العربية والفاصلة تُقبل كما تُكتب
    function money(text) {
        var value = (text || '')
            .replace(/[٠-٩]/g, function (digit) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(digit); })
            .replace(/٫/g, '.')
            .replace(/،/g, ',')
            .replace(/[^0-9.,\-]/g, '');
        // «1,500» فاصلة آلاف، وغير ذلك فاصلة عشرية (مثل ParseMoney في الخادم)
        value = /^-?\d{1,3}(,\d{3})+(\.\d*)?$/.test(value) ? value.replace(/,/g, '') : value.replace(/,/g, '.');
        return parseFloat(value) || 0;
    }

    function show(value) {
        return (Math.round(value * 100) / 100).toLocaleString('en-US');
    }

    // رسالة التأكيد (data-confirm) صارت عامة لكل الصفحات في site.js

    var form = document.getElementById('finReceiptsForm');
    if (form) {
        var rows = Array.prototype.slice.call(form.querySelectorAll('tbody tr'));
        var update = function () {
            var total = 0, count = 0;
            rows.forEach(function (row) {
                var cancelled = row.querySelector('.fin-cancel').checked;
                var amount = money(row.querySelector('.fin-amount').value);
                row.classList.toggle('fin-cancelled', cancelled);
                if (!cancelled && amount > 0) { total += amount; count++; }
            });
            document.getElementById('finLiveTotal').textContent = show(total);
            document.getElementById('finLiveCount').textContent = count;
        };

        // عند كتابة مبلغ في سطر بلا تاريخ: يأخذ تاريخ أقرب إيصال سابق (أو اليوم)
        rows.forEach(function (row, index) {
            row.querySelector('.fin-amount').addEventListener('change', function () {
                var date = row.querySelector('input[type=date]');
                if (date.value || !money(this.value)) return;
                for (var i = index - 1; i >= 0; i--) {
                    var previous = rows[i].querySelector('input[type=date]').value;
                    if (previous) { date.value = previous; return; }
                }
                date.value = new Date().toLocaleDateString('en-CA');
            });
        });

        // «ملغي» على إيصال له مبلغ يمسح المبلغ من الوارد عند الحفظ، فيُسأل المستخدم أولًا
        rows.forEach(function (row) {
            var box = row.querySelector('.fin-cancel');
            box.addEventListener('change', function () {
                var amount = money(row.querySelector('.fin-amount').value);
                if (!box.checked || amount <= 0) return;
                var label = (box.getAttribute('aria-label') || 'الإيصال').replace(/ ملغي$/, '');
                if (!window.confirm(label + ' مبلغه ' + show(amount) + '. تعليمه «ملغي» يمسح هذا المبلغ من وارد الدفتر. هل تريد إلغاءه؟'))
                    box.checked = false;
            });
        });

        form.addEventListener('input', update);
        form.addEventListener('change', update);
        update();
    }

    var handed = document.getElementById('handedAmount');
    if (handed) {
        var badge = document.getElementById('finDifference');
        var compare = function () {
            // الصافي السالب لا يُورَّد: المستحق صفر والعجز يبقى مُرحَّلًا
            var net = money(handed.dataset.net);
            var difference = Math.round((money(handed.value) - Math.max(net, 0)) * 100) / 100;
            badge.className = 'ui-status ' + (difference !== 0 ? 'ui-status--danger' : net < 0 ? 'ui-status--primary' : 'ui-status--success');
            badge.textContent = difference === 0 ? (net < 0 ? 'عجز مُرحَّل ' + show(-net) : 'مطابق') : (difference < 0 ? 'عجز ' : 'زيادة ') + show(Math.abs(difference));
        };
        handed.addEventListener('input', compare);
        compare();

        // «من إيصال … إلى إيصال …»: صافي المدى هو ما يُورَّد
        var ranged = handed.form && handed.form.dataset.rangeSpent !== undefined ? handed.form : null;
        if (ranged) {
            handed.addEventListener('input', function (event) { if (event.isTrusted) handed.dataset.touched = '1'; });
            var fields = Array.prototype.slice.call(ranged.querySelectorAll('[data-range-to]'));
            var rangeUpdate = function () {
                var collected = 0;
                fields.forEach(function (field) {
                    var to = parseInt(field.value, 10);
                    (field.dataset.receipts || '').split(';').forEach(function (pair) {
                        var parts = pair.split(':');
                        if (parts.length === 2 && +parts[0] <= to) collected += parseFloat(parts[1]) || 0;
                    });
                });
                var net = Math.round((collected - money(ranged.dataset.rangeSpent)) * 100) / 100;
                handed.dataset.net = String(net);
                if (!handed.dataset.touched) handed.value = String(Math.max(net, 0));
                compare();
                if (ranged.id === 'finSettleForm' && fields.length === 1)
                    ranged.dataset.confirm = 'تسوية الإيصالات من ' + fields[0].dataset.first + ' إلى ' + fields[0].value + ' وقفلها؟ احفظ الإيصالات أولًا إن كنت عدّلت فيها.';
            };
            fields.forEach(function (field) { field.addEventListener('input', rangeUpdate); });
            rangeUpdate();
        }
    }
})();

// التنقل بين الخلايا بمفاتيح الأسهم (مثل Excel) في جدول الإيصالات، وبين خانات نماذج الإضافة
(function () {
    function isRtl(element) { return getComputedStyle(element).direction === 'rtl'; }

    function focusCell(field) {
        if (!field) return false;
        field.focus();
        if (field.select && field.type !== 'date' && field.type !== 'checkbox') field.select();
        return true;
    }

    // السهم ينقل للخانة المجاورة إذا كان المؤشر عند أحد طرفي النص أو النص كله محدَّد؛
    // وسط النص يتحرك المؤشر عاديًا حتى يمكن التعديل
    function atEdge(field) {
        if (field.tagName === 'SELECT' || field.type === 'checkbox' || field.type === 'date') return true;
        if (typeof field.selectionStart !== 'number') return true;
        if (field.selectionStart !== field.selectionEnd) return true;
        return field.selectionStart === 0 || field.selectionEnd === field.value.length;
    }

    // ---------- جدول الإيصالات: كل الاتجاهات ----------
    var grid = document.querySelector('.fin-table--entry tbody');
    if (grid) {
        var rows = Array.prototype.slice.call(grid.rows);
        var fieldsOf = function (row) {
            return Array.prototype.slice.call(row.querySelectorAll('input:not([type=hidden]):not(.rc-pick)'));
        };

        grid.addEventListener('keydown', function (event) {
            var field = event.target;
            if (!field.matches || !field.matches('input') || event.altKey || event.ctrlKey || event.metaKey) return;
            var row = field.closest('tr');
            var rowIndex = rows.indexOf(row);
            var fields = fieldsOf(row);
            var column = fields.indexOf(field);
            var key = event.key;
            var target = null;

            if (key === 'ArrowDown' || (key === 'Enter' && field.type !== 'checkbox')) {
                target = rows[rowIndex + 1] && fieldsOf(rows[rowIndex + 1])[column];
                // Enter على آخر سطر لا يرسل النموذج بالخطأ
                if (key === 'Enter') event.preventDefault();
            } else if (key === 'ArrowUp') {
                target = rows[rowIndex - 1] && fieldsOf(rows[rowIndex - 1])[column];
            } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
                // في الاتجاه من اليمين لليسار: السهم الأيسر يذهب للخانة التالية
                var forward = (key === 'ArrowLeft') === isRtl(row);
                // في خانة التاريخ السهمان يتنقلان بين اليوم والشهر والسنة؛ الخروج منها بـ Shift + السهم
                if (field.type === 'date' && !event.shiftKey) return;
                if (!atEdge(field)) return;
                target = fields[column + (forward ? 1 : -1)];
            } else {
                return;
            }

            if (target) {
                event.preventDefault();
                focusCell(target);
            } else if (key === 'ArrowUp' || key === 'ArrowDown') {
                // لا نترك السهم يغيّر التاريخ أو يحرّك الصفحة عند أول وآخر سطر
                event.preventDefault();
            }
        });
    }

    // ---------- نماذج الإضافة (سطر واحد): يمين ويسار بين الخانات ----------
    document.querySelectorAll('.fin-expense-form').forEach(function (form) {
        form.addEventListener('keydown', function (event) {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            var field = event.target;
            if (!field.matches || !field.matches('input, select')) return;
            if (field.type === 'date' && !event.shiftKey) return;
            var fields = Array.prototype.slice.call(form.querySelectorAll('input:not([type=hidden]), select'))
                .filter(function (item) { return item.offsetParent !== null; });
            var forward = (event.key === 'ArrowLeft') === isRtl(form);
            if (!atEdge(field)) return;
            var target = fields[fields.indexOf(field) + (forward ? 1 : -1)];
            if (target) {
                event.preventDefault();
                focusCell(target);
            }
        });
    });

    // ---------- التبويب المقترح: آخر تبويب استُخدم مع نفس الخدمة ----------
    var category = document.getElementById('expenseCategory');
    var classification = document.getElementById('expenseClassification');
    if (category && classification) {
        var map = {};
        try { map = JSON.parse(classification.dataset.map || '{}'); } catch (error) { map = {}; }
        category.addEventListener('change', function () {
            var suggested = map[category.value.trim()];
            if (suggested && !classification.value) classification.value = suggested;
        });

        // «تبويب جديد»: خانة الكتابة تأخذ مكان القائمة في الإرسال، والعودة للقائمة تعيدها
        var fresh = document.getElementById('expenseClassificationNew');
        if (fresh) {
            classification.addEventListener('change', function () {
                var typing = classification.value === '__new';
                fresh.hidden = !typing;
                fresh.required = typing;
                fresh.name = typing ? 'classification' : '';
                classification.name = typing ? '' : 'classification';
                if (typing) fresh.focus(); else fresh.value = '';
            });
        }
    }
})();

// شريط الإجماليات بين الوارد والمنصرف: يتحدث مع كل إدخال في الإيصالات أو في مبلغ المنصرف الجاري كتابته
(function () {
    var strip = document.getElementById('finStrip');
    if (!strip) return;

    function money(text) {
        var value = (text || '')
            .replace(/[٠-٩]/g, function (digit) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(digit); })
            .replace(/٫/g, '.')
            .replace(/،/g, ',')
            .replace(/[^0-9.,\-]/g, '');
        // «1,500» فاصلة آلاف، وغير ذلك فاصلة عشرية (مثل ParseMoney في الخادم)
        value = /^-?\d{1,3}(,\d{3})+(\.\d*)?$/.test(value) ? value.replace(/,/g, '') : value.replace(/,/g, '.');
        return parseFloat(value) || 0;
    }
    function show(value) { return (Math.round(value * 100) / 100).toLocaleString('en-US'); }

    var savedCollected = money(strip.dataset.collected);
    var savedSpent = money(strip.dataset.spent);
    var paid = money(strip.dataset.paid); // ما وُرِّد بالتسوية فلا يبقى في الرصيد المرحَّل
    var form = document.getElementById('finReceiptsForm');
    // الإيصالات الباقية في دفتر مُسوّى تخص تسوية جديدة، فلا تدخل في أرقام هذا الدفتر
    if (form && form.dataset.newSettlement) form = null;
    var expenseAmount = document.getElementById('expenseAmount');

    function refresh() {
        var collected = savedCollected;
        if (form) {
            collected = 0;
            Array.prototype.forEach.call(form.querySelectorAll('tbody tr'), function (row) {
                if (!row.querySelector('.fin-cancel').checked) collected += Math.max(money(row.querySelector('.fin-amount').value), 0);
            });
        }
        var pending = expenseAmount ? Math.max(money(expenseAmount.value), 0) : 0;
        // عند تعديل منصرف قائم يُطرح مبلغه الأصلي حتى لا يُحسب مرتين
        var editing = expenseAmount && expenseAmount.form ? money(expenseAmount.form.dataset.editAmount) : 0;
        var spent = savedSpent - editing + pending;
        var net = collected - spent;
        document.getElementById('finStripIn').textContent = show(collected);
        document.getElementById('finStripOut').textContent = show(spent);
        var carried = Math.round((net - paid) * 100) / 100;
        document.getElementById('finStripNet').textContent = show(carried);
        document.getElementById('finStripNetCell').classList.toggle('is-negative', carried < 0);
        var unsaved = Math.abs(collected - savedCollected) > 0.004 || pending > 0;
        document.getElementById('finStripNote').hidden = !unsaved;
        mirror(collected, spent, carried, unsaved);
        settleLive(collected, spent, net);
    }

    // غلاف التسوية (نموذج «تسوية وقفل»): الوارد والمنصرف والصافي والمبلغ المورَّد تتبع كل إيراد أو منصرف يُكتب فورًا
    var handedBox = document.getElementById('handedAmount');
    if (handedBox) handedBox.addEventListener('input', function (e) { if (e.isTrusted) handedBox.dataset.touched = '1'; });
    function settleLive(collected, spent, net) {
        var values = { 'in': collected, out: spent, net: net };
        Array.prototype.forEach.call(document.querySelectorAll('[data-settle-live]'), function (node) {
            node.textContent = show(values[node.getAttribute('data-settle-live')]);
        });
        // مع مدى الأرقام يُحسب المورَّد من الإيصالات المحفوظة حتى «إلى الإيصال رقم»
        if (!handedBox || (handedBox.form && handedBox.form.dataset.rangeSpent !== undefined)) return;
        handedBox.dataset.net = String(Math.round(net * 100) / 100);
        // المورَّد يتبع الصافي ما لم يكتب فيه المستخدم بنفسه
        if (!handedBox.dataset.touched) handedBox.value = String(Math.max(Math.round(net * 100) / 100, 0));
        handedBox.dispatchEvent(new Event('input'));
    }

    // بطاقات الإجماليات الثابتة على يسار الصفحة (فوق «دفتر جديد»): نسخة حية من الشريط تتحدث معه
    var fabs = document.querySelector('.fin-fabs');
    var cards = null;
    if (fabs) {
        var wrap = document.createElement('div');
        wrap.className = 'fin-fab-totals';
        wrap.setAttribute('aria-live', 'polite');
        wrap.innerHTML = '<div class="fin-fab-total fin-fab-total--in"><span>الوارد</span><strong data-k="in"></strong></div>'
            + '<div class="fin-fab-total fin-fab-total--out"><span>المنصرف</span><strong data-k="out"></strong></div>'
            + '<div class="fin-fab-total fin-fab-total--net"><span>الرصيد المرحَّل</span><strong data-k="net"></strong></div>'
            + '<small data-k="unsaved" hidden>يشمل ما لم يُحفظ بعد</small>';
        fabs.insertBefore(wrap, fabs.firstChild);
        cards = wrap;
    }
    function mirror(collected, spent, net, unsaved) {
        if (!cards) return;
        cards.querySelector('[data-k=unsaved]').hidden = !unsaved;
        cards.querySelector('[data-k=in]').textContent = show(collected);
        cards.querySelector('[data-k=out]').textContent = show(spent);
        cards.querySelector('[data-k=net]').textContent = show(net);
        cards.querySelector('.fin-fab-total--net').classList.toggle('is-negative', net < 0);
    }

    if (form) {
        form.addEventListener('input', refresh);
        form.addEventListener('change', refresh);
    }
    if (expenseAmount) expenseAmount.addEventListener('input', refresh);
    refresh();
})();

// زر «تعديل» في أي جدول حركات: يملأ نموذج الإضافة ببيانات الحركة فيُحفظ تعديلًا لها بدل إضافة جديدة
(function () {
    document.querySelectorAll('.fin-edit').forEach(function (button) {
        button.addEventListener('click', function () {
            var form = document.querySelector(button.dataset.form);
            if (!form) return;
            var values = {};
            try { values = JSON.parse(button.dataset.values || '{}'); } catch (error) { values = {}; }

            // الترتيب مهم: النوع أولًا لأنه يحدد بنود القائمة، وخانات الاختيار آخرًا
            Object.keys(values).forEach(function (name) {
                var field = form.elements[name];
                if (!field) return;
                var value = values[name] == null ? '' : values[name];
                if (field.type === 'checkbox') return;
                // تبويب قديم ليس من بنود الغلاف: يُضاف للقائمة حتى لا يضيع عند التعديل
                if (field.tagName === 'SELECT' && value && !Array.prototype.some.call(field.options, function (option) { return option.value === value; })) {
                    var extra = new Option(value, value);
                    field.insertBefore(extra, field.querySelector('option[value="__new"]'));
                }
                field.value = value;
                field.dispatchEvent(new Event('change', { bubbles: true }));
            });
            Object.keys(values).forEach(function (name) {
                var field = form.elements[name];
                if (field && field.type === 'checkbox') field.checked = values[name] === 'true';
            });

            form.elements.entryId.value = button.dataset.id;
            // الأصل قبل التعديل: حتى لا يُحسب المبلغ مرتين في خانات الإجمالي
            form.dataset.editAmount = button.dataset.amount || '';
            form.dataset.editIncome = button.dataset.income || '';
            form.classList.add('is-editing');

            var submit = form.querySelector('button[type=submit]');
            if (!submit.dataset.addLabel) submit.dataset.addLabel = submit.innerHTML;
            submit.innerHTML = '<i class="bi bi-check2-circle" aria-hidden="true"></i> حفظ التعديل';

            var cancel = form.querySelector('.fin-edit-cancel');
            if (!cancel) {
                cancel = document.createElement('button');
                cancel.type = 'button';
                cancel.className = 'ui-btn ui-btn--ghost fin-edit-cancel';
                cancel.textContent = 'إلغاء التعديل';
                cancel.addEventListener('click', function () { window.location.reload(); });
                submit.insertAdjacentElement('afterend', cancel);
            }

            var amount = form.elements.amount;
            if (amount) amount.dispatchEvent(new Event('input', { bubbles: true }));
            form.scrollIntoView({ behavior: 'smooth', block: 'center' });
            var first = form.querySelector('input:not([type=hidden]):not([type=date]), select');
            if (first) first.focus();
        });
    });
})();

// خانة «الاسم» في الإيصالات: اكتب حرفين فأكثر فتظهر الأسر المسجلة (من /Families/Find) واختر أسرة لتُكتب في الخانة.
// الكتابة اليدوية تبقى كما هي، واختيار الأسرة اقتراح فقط.
(function () {
    var form = document.getElementById('finReceiptsForm');
    if (!form) return;
    var box = document.createElement('div');
    box.className = 'fin-name-hits no-print';
    box.hidden = true;
    document.body.appendChild(box);
    var current = null, timer = 0, seq = 0, picking = false;

    // قائمة «الفرد المقصود» تحت اسم السطر المربوط بأسرة
    function memberPick(input) {
        var cell = input.closest('td');
        var fam = cell && cell.querySelector('input[name$=".FamilyId"]');
        var mem = cell && cell.querySelector('input[name$=".MemberId"]');
        if (!input.refreshPick && fam && mem && window.familyMemberPick) input.refreshPick = window.familyMemberPick(input, fam, mem);
        return input.refreshPick;
    }
    form.querySelectorAll('input[name$=".FamilyId"]').forEach(function (fam) {
        var input = fam.closest('td').querySelector('input[name$=".DonorName"]');
        if (!input) return;
        if (fam.value) memberPick(input);
        else fam.addEventListener('change', function () { var refresh = memberPick(input); if (refresh) refresh(); });
    });

    function hide() { box.hidden = true; box.innerHTML = ''; }
    function place(input) {
        var r = input.getBoundingClientRect();
        box.style.top = (window.scrollY + r.bottom + 2) + 'px';
        box.style.left = (window.scrollX + r.left) + 'px';
        box.style.width = Math.max(r.width, 260) + 'px';
    }
    function show(input, list) {
        box.innerHTML = '';
        if (!list.length) { hide(); return; }
        list.slice(0, 8).forEach(function (f) {
            var b = document.createElement('button');
            b.type = 'button';
            var name = document.createElement('b');
            name.textContent = f.name;
            var more = document.createElement('small');
            more.textContent = [f.code, f.phone, f.match].filter(Boolean).join(' · ');
            b.append(name, more);
            b.addEventListener('mousedown', function (e) {
                e.preventDefault();
                input.value = f.name;
                picking = true;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                picking = false;
                // حفظ الربط بملف الأسرة (والفرد إن طابق البحث فردًا)
                var cell = input.closest('td');
                var fam = cell && cell.querySelector('input[name$=".FamilyId"]');
                var mem = cell && cell.querySelector('input[name$=".MemberId"]');
                if (fam) fam.value = f.id;
                if (mem) mem.value = f.memberId || '';
                input.classList.add('fin-linked');
                input.title = 'مربوط بملف أسرة مسجلة';
                var refresh = memberPick(input);
                if (refresh) refresh(true);
                hide();
            });
            box.appendChild(b);
        });
        place(input);
        box.hidden = false;
    }

    form.addEventListener('input', function (e) {
        var input = e.target;
        if (!input.name || !/\.DonorName$/.test(input.name)) return;
        if (picking) return;
        // تعديل الاسم يدويًا يفك الربط بالأسرة
        var linkCell = input.closest('td');
        if (linkCell) linkCell.querySelectorAll('input[type=hidden]').forEach(function (h) { h.value = ''; });
        input.classList.remove('fin-linked');
        input.removeAttribute('title');
        if (input.refreshPick) input.refreshPick();
        current = input;
        clearTimeout(timer);
        var q = input.value.trim();
        if (q.length < 2) { hide(); return; }
        timer = setTimeout(function () {
            var mine = ++seq;
            fetch('/Families/Find?q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } })
                .then(function (r) { return r.ok && (r.headers.get('content-type') || '').indexOf('json') >= 0 ? r.json() : []; })
                .then(function (list) { if (mine === seq && current === input && document.activeElement === input) show(input, list); })
                .catch(function () { /* إضافي */ });
        }, 250);
    });
    form.addEventListener('focusout', function (e) { if (e.target === current) setTimeout(hide, 150); });
    form.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    window.addEventListener('scroll', hide, true);
})();

// خانة «المستفيد» في نموذج المنصرف (و«من / إلى» في حسابات القربان والعطاء): اكتب حرفين فأكثر فتظهر الأسر المسجلة (من /Families/Find)؛
// اختيار أسرة يربط المنصرف بملفها (وبالفرد إن طابق البحث فردًا) فيظهر في ملف الأسرة وملف الفرد.
// الكتابة اليدوية تبقى كما هي، وتعديل الاسم بعد الاختيار يفك الربط.
[['bookExpenseForm', 'expenseCategory'], ['ledgerEntryForm', 'entryParty']].forEach(function (ids) {
    var form = document.getElementById(ids[0]);
    var input = document.getElementById(ids[1]);
    if (!form || !input || !form.elements.familyId) return;
    var fam = form.elements.familyId, mem = form.elements.memberId;
    var box = document.createElement('div');
    box.className = 'fin-name-hits no-print';
    box.hidden = true;
    document.body.appendChild(box);
    var timer = 0, seq = 0, picking = false;
    var refreshPick = window.familyMemberPick ? window.familyMemberPick(input, fam, mem) : function () { };

    // قائمة واحدة فقط: قائمة المتصفح (datalist) كانت تظهر بجوار قائمة البحث فتُلغى، وأسماؤها السابقة (جهة أو مستفيد غير مسجل) تظهر آخر قائمة البحث
    var past = input.list ? Array.prototype.map.call(input.list.options, function (option) { return option.value; }) : [];
    input.removeAttribute('list');
    input.setAttribute('autocomplete', 'off');
    function pastMatches(q, shown) {
        if (!window.arabicMatch) return [];
        var key = window.arabicKey(q);
        var taken = shown.map(function (f) { return window.arabicKey(f.name); });
        var starts = function (name) { return window.arabicKey(name).indexOf(key) === 0 ? 0 : 1; };
        return past.filter(function (name) { return window.arabicMatch(name, q) && taken.indexOf(window.arabicKey(name)) < 0; })
            .sort(function (a, b) { return starts(a) - starts(b) || a.length - b.length; })
            .slice(0, 3);
    }

    function mark() {
        var linked = !!fam.value;
        input.classList.toggle('fin-linked', linked);
        if (linked) input.title = 'مربوط بملف أسرة مسجلة'; else input.removeAttribute('title');
    }
    function hide() { box.hidden = true; box.innerHTML = ''; }
    function show(list, q) {
        box.innerHTML = '';
        list = list.slice(0, 8);
        list = list.concat(pastMatches(q, list).map(function (name) { return { id: '', name: name, match: 'صُرف له من قبل' }; }));
        if (!list.length) { hide(); return; }
        list.forEach(function (f) {
            var b = document.createElement('button');
            b.type = 'button';
            var name = document.createElement('b');
            name.textContent = f.name;
            var more = document.createElement('small');
            more.textContent = [f.code, f.phone, f.match].filter(Boolean).join(' · ');
            b.append(name, more);
            b.addEventListener('mousedown', function (e) {
                e.preventDefault();
                picking = true;
                input.value = f.name;
                input.dispatchEvent(new Event('change', { bubbles: true }));
                picking = false;
                fam.value = f.id || '';
                mem.value = f.memberId || '';
                mark();
                refreshPick(true);
                hide();
            });
            box.appendChild(b);
        });
        var r = input.getBoundingClientRect();
        box.style.top = (window.scrollY + r.bottom + 2) + 'px';
        box.style.left = (window.scrollX + r.left) + 'px';
        box.style.width = Math.max(r.width, 260) + 'px';
        box.hidden = false;
    }

    input.addEventListener('input', function () {
        if (picking) return;
        fam.value = '';
        mem.value = '';
        mark();
        refreshPick();
        clearTimeout(timer);
        var q = input.value.trim();
        if (q.length < 2) { hide(); return; }
        timer = setTimeout(function () {
            var mine = ++seq;
            fetch('/Families/Find?rank=true&q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } })
                .then(function (r) { return r.ok && (r.headers.get('content-type') || '').indexOf('json') >= 0 ? r.json() : []; })
                .then(function (list) { if (mine === seq && document.activeElement === input) show(list, q); })
                .catch(function () { /* إضافي */ });
        }, 250);
    });
    input.addEventListener('blur', function () { setTimeout(hide, 150); });
    // الأسهم للتنقل في النتائج وEnter للاختيار (كما كانت قائمة المتصفح)
    input.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { hide(); return; }
        if (box.hidden) return;
        var buttons = Array.prototype.slice.call(box.children);
        var at = buttons.findIndex(function (b) { return b.classList.contains('is-active'); });
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            e.stopPropagation();
            at = e.key === 'ArrowDown' ? (at + 1) % buttons.length : (at <= 0 ? buttons.length : at) - 1;
            buttons.forEach(function (b, i) { b.classList.toggle('is-active', i === at); });
        } else if (e.key === 'Enter' && at >= 0) {
            e.preventDefault();
            e.stopPropagation();
            buttons[at].dispatchEvent(new MouseEvent('mousedown', { cancelable: true }));
        }
    });
    window.addEventListener('scroll', hide, true);
    // عند «تعديل» منصرف قائم تُملأ الخانات المخفية من الزر ثم نعكس الحالة
    form.addEventListener('change', mark);
    setTimeout(mark, 0);
    // اختيار جاهز من القائمة (فصل من فصول المرحلة مثلًا) يكتب اسمًا آخر، فيُفك الربط
    form.addEventListener('change', function (e) {
        if (e.target.dataset.pickFor !== input.id || e.target.value === '__other') return;
        fam.value = '';
        mem.value = '';
        mark();
        refreshPick();
    });
});

// «تسوية وقفل» عائم في صفحة الدفتر المفتوح (بجوار «دفتر جديد»): يُرسل نموذج التسوية نفسه (برسالة التأكيد نفسها)،
// وإن كان هناك فرق يحتاج ملاحظة ولم تُكتب ينتقل إلى النموذج بدل أن يرفضه الخادم.
(function () {
    var settle = document.getElementById('finSettleForm');
    var fabs = document.querySelector('.fin-fabs');
    if (!settle || !fabs) return;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'fin-fab fin-fab--settle';
    button.title = 'تسوية الدفتر مع المطرانية وقفله';
    button.innerHTML = '<i class="bi bi-lock-fill" aria-hidden="true"></i><span>تسوية وقفل</span>';
    var fresh = fabs.querySelector('a.fin-fab');
    if (fresh) fabs.insertBefore(button, fresh); else fabs.appendChild(button);
    button.addEventListener('click', function () {
        var notes = settle.elements.notes;
        var badge = document.getElementById('finDifference');
        if (badge && badge.classList.contains('ui-status--danger') && notes && !notes.value.trim()) {
            settle.scrollIntoView({ behavior: 'smooth', block: 'center' });
            notes.focus({ preventScroll: true });
            return;
        }
        settle.requestSubmit();
    });
})();

// تحديد أرقام الإيصالات و«تفريغ المحدد»: في الدفتر المفتوح تُمسح خانات السطور ثم يُحفظ النموذج،
// وفي الدفتر المُسوّى (للكاهن) يُرسل نموذج التفريغ بالأرقام المحددة. Shift + ضغطة تحدد ما بين سطرين.
(function () {
    var picks = Array.prototype.slice.call(document.querySelectorAll('.rc-pick'));
    if (!picks.length) return;
    var all = document.querySelector('.rc-all');
    var last = null;
    function chosen() { return picks.filter(function (box) { return box.checked; }); }
    function refresh() {
        var n = chosen().length;
        document.querySelectorAll('[data-rc-count]').forEach(function (node) { node.textContent = n ? '(' + n + ')' : ''; });
        if (all) all.checked = n === picks.length;
    }
    picks.forEach(function (box) {
        box.addEventListener('click', function (event) {
            if (event.shiftKey && last) {
                var from = picks.indexOf(last), to = picks.indexOf(box);
                picks.slice(Math.min(from, to), Math.max(from, to) + 1).forEach(function (other) { other.checked = box.checked; });
            }
            last = box;
            refresh();
        });
    });
    if (all) all.addEventListener('change', function () { picks.forEach(function (box) { box.checked = all.checked; }); refresh(); });

    var empty = document.querySelector('[data-rc-empty]');
    if (empty) empty.addEventListener('click', function () {
        var rows = chosen().map(function (box) { return box.closest('tr'); });
        if (!rows.length) { alert('حدّد إيصالًا واحدًا على الأقل لتفريغه.'); return; }
        if (!confirm('تفريغ ' + rows.length + ' إيصال من الدفتر وحفظ الدفتر؟')) return;
        rows.forEach(function (row) {
            row.querySelectorAll('input').forEach(function (field) {
                if (/\.Number$/.test(field.name)) return;
                if (field.type === 'checkbox') field.checked = false; else field.value = '';
                if (field.type !== 'hidden') field.dispatchEvent(new Event('input', { bubbles: true }));
            });
        });
        var form = empty.closest('form');
        if (form.requestSubmit) form.requestSubmit(); else form.submit();
    });

    var clear = document.querySelector('form[data-rc-clear]');
    if (clear) clear.addEventListener('submit', function (event) {
        var n = chosen().length;
        if (!n) { event.preventDefault(); alert('حدّد إيصالًا واحدًا على الأقل لتفريغه.'); return; }
        if (!confirm(clear.getAttribute('data-rc-clear').replace('{n}', n))) event.preventDefault();
    });
})();
