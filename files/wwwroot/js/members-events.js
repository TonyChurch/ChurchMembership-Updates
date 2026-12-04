// «إدارة الأعضاء»: زر «التقويم» يفتح قسم المناسبات نفسه الذي في لوحة التحكم (يُجلب أول مرة فقط)
// ويبدأ على تقويم الشهر الحالي. الضغطة الثانية تخفيه.
(() => {
    const button = document.querySelector("[data-members-calendar]");
    const box = document.getElementById("membersEvents");
    if (!button || !box) return;
    let loaded = false;
    let loading = false;

    const mark = (open) => {
        box.hidden = !open;
        button.classList.toggle("is-selected", open);
        button.setAttribute("aria-expanded", String(open));
    };

    const note = (text) => {
        const line = document.createElement("p");
        line.className = "ui-card members-events__note";
        line.setAttribute("role", "status");
        line.textContent = text;
        box.replaceChildren(line);
    };

    button.addEventListener("click", async () => {
        if (loading) return;
        if (!box.hidden) { mark(false); return; }
        mark(true);
        if (!loaded) {
            loading = true;
            note("جارٍ تحميل التقويم…");
            try {
                const response = await fetch(box.dataset.url, { headers: { "X-Requested-With": "XMLHttpRequest" } });
                // انتهاء الجلسة يحوّل لصفحة الدخول
                if (!response.ok || response.redirected) throw new Error(response.status);
                box.innerHTML = await response.text();
                const section = box.querySelector("[data-events]");
                window.initChurchEvents(section);
                section.querySelector("[data-events-calendar]").click();
                loaded = true;
            } catch {
                note("تعذّر تحميل التقويم. اضغط «التقويم» مرتين للمحاولة مرة أخرى.");
            } finally {
                loading = false;
            }
        }
        box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
})();
