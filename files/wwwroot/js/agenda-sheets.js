// الكشوف الشهرية (أجندة التذكير للكاهن): خانة «الاسم» تبحث في ملفات الأسر والأفراد (/Agenda/People)؛ اختيار نتيجة يملأ الاسم ويربط الملف،
// والكتابة بعد ذلك تفك الربط (اسم حر). تظهر خانة «أخرى» حين يُختار هذا البند.
(() => {
    document.querySelectorAll("[data-sheet-form]").forEach(form => {
        const name = form.querySelector("[data-sheet-name]");
        const results = form.querySelector("[data-sheet-results]");
        const family = form.querySelector("[data-sheet-family]");
        const member = form.querySelector("[data-sheet-member]");
        const badge = form.querySelector("[data-sheet-linked]");
        const item = form.querySelector("[data-sheet-item]");
        const other = form.querySelector("[data-sheet-other]");
        let timer = 0, ticket = 0;

        const refreshPick = window.familyMemberPick ? window.familyMemberPick(name, family, member) : () => { };
        const unlink = () => { family.value = ""; member.value = ""; if (badge) badge.hidden = true; refreshPick(); };
        const syncOther = () => {
            const show = item.value === "أخرى";
            other.hidden = !show;
            other.required = show;
        };
        item.addEventListener("change", syncOther);
        syncOther();

        name.addEventListener("keydown", event => { if (event.key === "Enter" && !results.hidden) event.preventDefault(); });
        name.addEventListener("input", () => {
            unlink();
            clearTimeout(timer);
            const text = name.value.trim();
            if (text.length < 2) { results.hidden = true; return; }
            timer = setTimeout(async () => {
                const mine = ++ticket;
                try {
                    const response = await fetch(`/Agenda/People?q=${encodeURIComponent(text)}`, { headers: { Accept: "application/json" } });
                    if (!response.ok || mine !== ticket) return;
                    const list = await response.json();
                    results.replaceChildren();
                    if (list.length === 0) {
                        const none = document.createElement("small");
                        none.textContent = "لا نتائج في ملفات الأسر، يُحفظ الاسم كما كتبته.";
                        results.append(none);
                    }
                    list.forEach(found => {
                        const button = document.createElement("button");
                        button.type = "button";
                        button.textContent = found.kind === "family" ? `أسرة ${found.name}` : found.name;
                        button.addEventListener("click", () => {
                            name.value = found.name;
                            family.value = found.kind === "family" ? found.id : found.familyId || "";
                            member.value = found.kind === "member" ? found.id : "";
                            if (badge) badge.hidden = false;
                            results.hidden = true;
                            results.replaceChildren();
                            refreshPick();
                        });
                        results.append(button);
                    });
                    results.hidden = false;
                } catch { /* البحث إضافي */ }
            }, 250);
        });
    });
})();

// (2026-12-21، طلب المستخدم) «إضافة سطر» و«الكشوف» لوحتان أعلى الصفحة تُفتحان بزرين عائمين (والزر العلوي «إضافة سطر» يفتح الأولى).
// لوحة الإضافة تبقى مفتوحة بعد الحفظ لإضافة سطر آخر، وتُغلق بالضغط على زرها مرة أخرى.
(() => {
    const panels = {};
    document.querySelectorAll("[data-sheet-panel]").forEach(panel => { panels[panel.dataset.sheetPanel] = panel; });
    if (!Object.keys(panels).length) return;
    const KEY = "sheet-add-open";
    const show = (name, on) => {
        const panel = panels[name];
        if (!panel) return;
        panel.hidden = !on;
        document.querySelectorAll(`[data-sheet-open="${name}"]`).forEach(button => button.setAttribute("aria-expanded", on ? "true" : "false"));
        if (on) {
            Object.keys(panels).filter(other => other !== name).forEach(other => show(other, false));
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
            const first = panel.querySelector("input:not([type=hidden]), select");
            if (first) setTimeout(() => first.focus({ preventScroll: true }), 250);
        }
    };
    document.querySelectorAll("[data-sheet-open]").forEach(button => {
        button.addEventListener("click", () => show(button.dataset.sheetOpen, panels[button.dataset.sheetOpen]?.hidden !== false));
    });
    const addForm = panels.add?.querySelector("form");
    if (addForm) addForm.addEventListener("submit", () => { try { sessionStorage.setItem(KEY, "1"); } catch { /* تخزين ممنوع */ } });
    let reopen = false;
    try { reopen = sessionStorage.getItem(KEY) === "1"; sessionStorage.removeItem(KEY); } catch { /* تخزين ممنوع */ }
    if (reopen) { panels.add.hidden = false; document.querySelectorAll('[data-sheet-open="add"]').forEach(button => button.setAttribute("aria-expanded", "true")); }
})();
