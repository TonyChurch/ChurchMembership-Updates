// نقل المخدومين من كشف الفصل (طلب المستخدم 2026-12-09): تحديد عدة أعضاء، أو «نقل الكل»، أو «نقل» أمام عضو واحد
(() => {
    const boxesOf = (form) => [...document.querySelectorAll(`input[data-move-box][form="${form.id}"]`)];
    const refresh = (form) => {
        const boxes = boxesOf(form);
        const count = form.querySelector("[data-move-count]");
        if (count) count.textContent = boxes.filter((box) => box.checked).length;
        const all = document.querySelector(`input[data-move-all-box][form="${form.id}"]`);
        const shown = boxes.filter(visible);
        if (all) all.checked = shown.length > 0 && shown.every((box) => box.checked);
    };
    const visible = (box) => box.getClientRects().length > 0;
    const formOf = (element) => document.getElementById(element.getAttribute("form"));

    document.addEventListener("change", (event) => {
        const target = event.target;
        if (target.matches?.("input[data-move-box]")) refresh(formOf(target));
        else if (target.matches?.("input[data-move-all-box]")) {
            const form = formOf(target);
            boxesOf(form).filter(visible).forEach((box) => { box.checked = target.checked; });
            refresh(form);
        }
    });

    document.addEventListener("click", (event) => {
        const one = event.target.closest?.("[data-move-one]");
        if (!one) return;
        const form = document.getElementById(one.dataset.moveOne);
        const select = form.querySelector("select[name=target]");
        if (!select.value) { alert("اختر الخدمة أو الفصل المنقول إليه من أعلى الجدول أولًا."); select.focus(); return; }
        boxesOf(form).forEach((box) => { box.checked = false; });
        one.closest("td").querySelector("input[data-move-box]").checked = true;
        refresh(form);
        form.requestSubmit();
    });

    document.addEventListener("submit", (event) => {
        const form = event.target;
        if (!form.matches?.("form.roster-move")) return;
        // «إجراء على المحددين» له تأكيده في bulk-select.js ولا يحتاج جهة نقل
        if (event.submitter?.hasAttribute("data-bulk-go") || event.submitter?.hasAttribute("data-bulk-confirm")) return;
        const select = form.querySelector("select[name=target]");
        if (!select.value) { event.preventDefault(); alert("اختر الخدمة أو الفصل المنقول إليه."); select.focus(); return; }
        if (event.submitter?.hasAttribute("data-move-all")) {
            if (!confirm(event.submitter.dataset.confirmText || "نقل الكل؟")) event.preventDefault();
        } else if (!boxesOf(form).some((box) => box.checked)) {
            event.preventDefault();
            alert("حدّد عضوًا واحدًا على الأقل، أو استعمل «نقل الكل».");
        }
    });
})();

// تنبيه «مسجل بالفعل» يُمرَّر إليه ليراه المستخدم مباشرة (2026-12-09)
document.querySelector("[data-roster-warn]")?.scrollIntoView({ block: "center" });
