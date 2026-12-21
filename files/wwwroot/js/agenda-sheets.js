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

        const unlink = () => { family.value = ""; member.value = ""; if (badge) badge.hidden = true; };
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
                            family.value = found.kind === "family" ? found.id : "";
                            member.value = found.kind === "member" ? found.id : "";
                            if (badge) badge.hidden = false;
                            results.hidden = true;
                            results.replaceChildren();
                        });
                        results.append(button);
                    });
                    results.hidden = false;
                } catch { /* البحث إضافي */ }
            }, 250);
        });
    });
})();
