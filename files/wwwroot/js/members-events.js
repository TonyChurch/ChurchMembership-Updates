// «إدارة الأعضاء» و«سجل الخدام»: زر «التقويم» يفتح قسم المناسبات نفسه الذي في لوحة التحكم (يُجلب أول مرة فقط)
// ويبدأ على تقويم الشهر الحالي، والضغطة الثانية تخفيه. وأزرار الأعداد (data-events-jump) تفتحه على فترتها.
(() => {
    const button = document.querySelector("[data-members-calendar]");
    const box = document.getElementById("membersEvents");
    if (!button || !box) return;
    let section = null;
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

    const show = async (period) => {
        if (loading) return;
        mark(true);
        if (!section) {
            loading = true;
            note("جارٍ تحميل المناسبات…");
            try {
                const response = await fetch(box.dataset.url, { headers: { "X-Requested-With": "XMLHttpRequest" } });
                // انتهاء الجلسة يحوّل لصفحة الدخول
                if (!response.ok || response.redirected) throw new Error(response.status);
                box.innerHTML = await response.text();
                section = box.querySelector("[data-events]");
                window.initChurchEvents(section);
            } catch {
                section = null;
                mark(false);
                box.hidden = false;
                note("تعذّر تحميل المناسبات. اضغط الزر مرة أخرى للمحاولة.");
                return;
            } finally {
                loading = false;
            }
        }
        const calendar = section.querySelector("[data-events-calendar]");
        if (period) section.querySelector(`[data-events-period="${period}"]`).click();
        else if (section.querySelector("[data-cal]").hidden) calendar.click();
        box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };

    button.addEventListener("click", () => {
        // مفتوح على التقويم: الضغطة تخفيه
        if (!box.hidden && section && !section.querySelector("[data-cal]").hidden) mark(false);
        else show(null);
    });
    document.querySelectorAll("[data-events-jump]").forEach((jump) => jump.addEventListener("click", () => show(jump.dataset.eventsJump)));
})();
