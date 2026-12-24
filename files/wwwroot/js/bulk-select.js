// (2026-12-10، طلب المستخدم) التحديد الجماعي المشترك لكل قوائم الأعضاء.
// نموذج الشريط: <form id="x" data-bulk-form hidden> وفيه [data-bulk-count] و[data-bulk-cancel].
// القائمة: data-bulk="x" حول الجدول أو البطاقات، وكل صف/بطاقة data-bulk-id="رقم"، فتُضاف خانة التحديد تلقائيًا.
// من له خانات خاصة (إدارة الأعضاء، كشف الفصل) يستفيد من «إجراء على المحددين» (data-bulk-go) فقط.
(() => {
    const forms = [...document.querySelectorAll("form[data-bulk-form]")];
    const visible = (element) => element.getClientRects().length > 0;
    const boxesOf = (id) => [...document.querySelectorAll(`input[data-bulk-box][form="${id}"]`)];
    const allOf = (id) => [...document.querySelectorAll(`input[data-bulk-all="${id}"]`)];

    const makeBox = (form, attributes, label) => {
        const box = document.createElement("input");
        box.type = "checkbox";
        box.className = "form-check-input bulk-check no-print";
        box.setAttribute("aria-label", label);
        box.title = label;
        Object.entries(attributes).forEach(([name, value]) => box.setAttribute(name, value));
        return box;
    };

    document.querySelectorAll("[data-bulk]").forEach((host) => {
        const form = document.getElementById(host.dataset.bulk);
        if (!form) return;
        host.querySelectorAll("[data-bulk-id]").forEach((item) => {
            const name = item.dataset.bulkName || "";
            const box = makeBox(form, { name: "ids", value: item.dataset.bulkId, form: form.id, "data-bulk-box": "" }, "تحديد " + name);
            if (item.tagName === "TR") item.cells[0]?.prepend(box);
            else item.prepend(box);
        });
        host.querySelectorAll("table").forEach((table) => {
            if (!table.querySelector("[data-bulk-box]")) return;
            table.tHead?.rows[0]?.cells[0]?.prepend(makeBox(form, { "data-bulk-all": form.id }, "تحديد كل الظاهر"));
        });
    });

    const refresh = (form) => {
        const boxes = boxesOf(form.id);
        const checked = boxes.filter((box) => box.checked);
        form.querySelectorAll("[data-bulk-count]").forEach((item) => { item.textContent = checked.length; });
        form.hidden = checked.length === 0;
        const shown = boxes.filter(visible);
        const on = shown.filter((box) => box.checked).length;
        allOf(form.id).forEach((all) => {
            all.checked = shown.length > 0 && on === shown.length;
            all.indeterminate = on > 0 && on < shown.length;
        });
        boxes.forEach((box) => box.closest("tr, [data-bulk-id]")?.classList.toggle("is-selected", box.checked));
    };

    document.addEventListener("change", (event) => {
        const target = event.target;
        if (target.matches?.("input[data-bulk-all]")) {
            const form = document.getElementById(target.dataset.bulkAll);
            // «تحديد الكل» للمعروض فقط (بعد البحث أو الفلتر)، ولكل جدول وحده إن كان في رأسه
            const scope = target.closest("table");
            boxesOf(form.id).filter((box) => visible(box) && (!scope || scope.contains(box))).forEach((box) => { box.checked = target.checked; });
            refresh(form);
        } else if (target.matches?.("input[data-bulk-box]")) {
            refresh(document.getElementById(target.getAttribute("form")));
        } else if (target.matches?.("select[data-bulk-op]")) {
            target.closest("[data-bulk-acts]").querySelectorAll("[data-bulk-for]").forEach((field) => {
                const needed = field.dataset.bulkFor.split(" ").includes(target.value);
                field.hidden = !needed;
                field.disabled = !needed;
            });
        }
    });

    document.addEventListener("click", (event) => {
        const cancel = event.target.closest?.("form[data-bulk-form] [data-bulk-cancel]");
        if (!cancel) return;
        const form = cancel.closest("form");
        boxesOf(form.id).forEach((box) => { box.checked = false; });
        refresh(form);
    });

    // تأكيد واحد يذكر العدد قبل تنفيذ أي إجراء على المحددين
    document.addEventListener("submit", (event) => {
        const form = event.target;
        const button = event.submitter;
        if (!button || event.defaultPrevented) return;
        const isGo = button.hasAttribute("data-bulk-go");
        if (!isGo && !button.hasAttribute("data-bulk-confirm")) return;
        // نماذج لها تحديدها الخاص (مثل قائمة دفاتر الإيصالات: bookIds) لا تخص هذا المعالج
        if (!isGo && !form.matches("[data-bulk-form]") && ![...form.elements].some((item) => item.name === "ids")) return;

        const linked = [...form.elements].filter((item) => item.name === "ids" && (item.type === "hidden" || item.checked));
        const count = new Set(linked.map((item) => item.value)).size;
        const stop = (message, field) => { event.preventDefault(); alert(message); field?.focus(); };
        if (!count) return stop("حدّد عضوًا واحدًا على الأقل.");

        let message = button.dataset.bulkConfirm;
        if (isGo) {
            const acts = button.closest("[data-bulk-acts]");
            const op = acts.querySelector("[data-bulk-op]");
            if (!op.value) return stop("اختر الإجراء أولًا.", op);
            const empty = [...acts.querySelectorAll("[data-bulk-for]")].find((field) => !field.disabled && !field.value);
            if (empty) return stop(empty.type === "date" ? "اختر تاريخ الموعد." : "اختر الاجتماع أو الفصل.", empty);
            message = `تنفيذ «${op.selectedOptions[0].text}» على {n} من المحددين؟`;
        }
        const hidden = linked.filter((item) => item.type === "checkbox" && !visible(item)).length;
        message = message.replace("{n}", count) + (hidden ? `\n(منهم ${hidden} غير ظاهرين في البحث الحالي)` : "");
        if (!confirm(message)) event.preventDefault();
    });

    forms.forEach(refresh);
})();
