// «المناسبات» في لوحة التحكم: الفترة ثم النوع، وأول عدد محدود مع «عرض الكل»،
// و«التقويم»: أي شهر في أي سنة، والضغط على يوم يعرض مناسباته وحده.
// ويُستعمل القسم نفسه في «إدارة الأعضاء» (يُجلب عند الضغط ثم يُهيَّأ بـ window.initChurchEvents).
window.initChurchEvents = (section) => {
    const list = section.querySelector(".fp-events__list");
    const upcoming = [...list.querySelectorAll("[data-event-days]")];
    const periods = [...section.querySelectorAll("[data-events-period]")];
    const kinds = [...section.querySelectorAll("[data-events-kind]")];
    const empty = section.querySelector("[data-events-empty]");
    const more = section.querySelector("[data-events-more]");
    const limit = Number(section.dataset.shown);
    const emptyText = empty.textContent;
    let rows = upcoming;
    let period = periods.find((button) => button.classList.contains("is-selected"));
    let kind = "all";
    let expanded = false;

    const mark = (items, chosen) => items.forEach((button) => {
        button.classList.toggle("is-selected", button === chosen);
        button.setAttribute("aria-pressed", String(button === chosen));
    });

    // ---------- التقويم ----------
    const toggle = section.querySelector("[data-events-calendar]");
    const cal = section.querySelector("[data-cal]");
    const grid = cal.querySelector("[data-cal-grid]");
    const title = cal.querySelector("[data-cal-title]");
    const allMonth = cal.querySelector("[data-cal-allmonth]");
    const yearLabel = cal.querySelector("[data-cal-yearlabel]");
    const months = [...cal.querySelectorAll("[data-cal-month]")];
    const now = { year: Number(cal.dataset.year), month: Number(cal.dataset.month), day: Number(cal.dataset.day) };
    const cache = new Map();
    let year = now.year;
    let month = now.month;
    let day = 0;
    let open = false;
    let state = "ready"; // ready | loading | failed
    let request = 0;

    // صفوف العرض الحالي قبل تصفية النوع
    const scope = () => open
        ? rows.filter((row) => day === 0 || Number(row.dataset.eventDay) === day)
        : rows.filter((row) => Number(row.dataset.eventDays) >= Number(period.dataset.from)
            && Number(row.dataset.eventDays) <= Number(period.dataset.days));

    const ofKind = (items) => items.filter((row) => kind === "all" || row.dataset.eventKind === kind);

    const drawGrid = () => {
        const cells = ["سبت", "أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"].map((name) => {
            const head = document.createElement("span");
            head.className = "dashx-cal__week";
            head.textContent = name;
            return head;
        });
        const lead = (new Date(year, month - 1, 1).getDay() + 1) % 7; // الأسبوع يبدأ بالسبت
        for (let i = 0; i < lead; i++) cells.push(document.createElement("span"));
        const length = new Date(year, month, 0).getDate();
        const shownRows = ofKind(rows);
        for (let d = 1; d <= length; d++) {
            const total = shownRows.filter((row) => Number(row.dataset.eventDay) === d).length;
            const cell = document.createElement("button");
            cell.type = "button";
            cell.className = "dashx-cal__day";
            cell.classList.toggle("has-events", total > 0);
            cell.classList.toggle("is-today", year === now.year && month === now.month && d === now.day);
            cell.classList.toggle("is-selected", d === day);
            cell.setAttribute("aria-pressed", String(d === day));
            cell.setAttribute("aria-label", total > 0 ? `يوم ${d}: مناسبات ${total}` : `يوم ${d}`);
            cell.dataset.calDay = d;
            cell.append(String(d));
            if (total > 0) {
                const badge = document.createElement("b");
                badge.textContent = total;
                cell.append(badge);
            }
            cells.push(cell);
        }
        grid.replaceChildren(...cells);
    };

    // روابط «طباعة» و«Excel»: الفترة (أو شهر التقويم ويومه) والنوع المعروضان الآن
    const sheet = section.querySelector("[data-events-sheet]");
    const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const syncSheet = () => {
        if (!sheet) return;
        const [y, m, d] = sheet.dataset.today.split("-").map(Number);
        const offset = (days) => new Date(y, m - 1, d + Number(days));
        const from = open ? new Date(year, month - 1, day || 1) : offset(period.dataset.from);
        const to = open ? new Date(year, month - 1, day || new Date(year, month, 0).getDate()) : offset(period.dataset.days);
        sheet.querySelectorAll("a").forEach((link) => {
            const url = new URL(sheet.dataset.eventsSheet, location.href);
            url.searchParams.set("from", iso(from));
            url.searchParams.set("to", iso(to));
            if (kind !== "all") url.searchParams.set("kind", kind);
            if (link.hasAttribute("data-events-excel")) url.searchParams.set("excel", "true");
            link.href = url.pathname + url.search;
        });
    };

    const render = () => {
        syncSheet();
        const inScope = scope();
        kinds.forEach((button) => {
            const key = button.dataset.eventsKind;
            const count = inScope.filter((row) => key === "all" || row.dataset.eventKind === key).length;
            button.querySelector("b").textContent = count;
            button.classList.toggle("is-empty", count === 0);
        });
        const matches = ofKind(inScope);
        const shown = new Set(expanded ? matches : matches.slice(0, limit));
        rows.forEach((row) => { row.hidden = !shown.has(row); });
        empty.textContent = !open ? emptyText
            : state === "loading" ? "جارٍ تحميل الشهر…"
            : state === "failed" ? "تعذّر تحميل الشهر. اضغط على اسم الشهر للمحاولة مرة أخرى."
            : "لا توجد مناسبات من هذا النوع.";
        empty.hidden = matches.length > 0;
        more.hidden = matches.length <= limit;
        more.textContent = expanded ? "عرض أقل" : `عرض الكل (${matches.length})`;
        if (!open) return;
        const name = months[month - 1].textContent.trim();
        title.textContent = day === 0 ? `مناسبات ${name} ${year} (${rows.length})` : `مناسبات ${day} ${name} ${year}`;
        allMonth.hidden = day === 0;
        yearLabel.textContent = year;
        months.forEach((button) => {
            const number = Number(button.dataset.calMonth);
            button.classList.toggle("is-selected", number === month);
            button.classList.toggle("is-now", year === now.year && number === now.month);
            button.setAttribute("aria-pressed", String(number === month));
        });
        drawGrid();
    };

    const show = (next) => {
        rows = next;
        list.replaceChildren(...next);
    };

    const load = async () => {
        const key = `${year}-${month}`;
        const mine = ++request;
        day = 0;
        expanded = false;
        if (cache.has(key)) { state = "ready"; show(cache.get(key)); render(); return; }
        state = "loading";
        show([]);
        render();
        try {
            const url = new URL(cal.dataset.url, location.href);
            url.searchParams.set("year", year);
            url.searchParams.set("month", month);
            const response = await fetch(url, { headers: { "X-Requested-With": "XMLHttpRequest" } });
            // انتهاء الجلسة يحوّل لصفحة الدخول
            if (!response.ok || response.redirected) throw new Error(response.status);
            const box = document.createElement("ul");
            box.innerHTML = await response.text();
            cache.set(key, [...box.querySelectorAll("[data-event-days]")]);
            if (mine !== request || !open) return;
            state = "ready";
            show(cache.get(key));
        } catch {
            if (mine !== request || !open) return;
            state = "failed";
        }
        render();
    };

    const setOpen = (value) => {
        open = value;
        cal.hidden = !open;
        toggle.classList.toggle("is-selected", open);
        toggle.setAttribute("aria-expanded", String(open));
        mark(periods, open ? null : period);
        expanded = false;
        if (open) { load(); return; }
        request++;
        show(upcoming);
        render();
    };

    toggle.addEventListener("click", () => setOpen(!open));
    months.forEach((button) => button.addEventListener("click", () => { month = Number(button.dataset.calMonth); load(); }));
    cal.querySelectorAll("[data-cal-year]").forEach((button) => button.addEventListener("click", () => {
        const next = year + Number(button.dataset.calYear);
        if (Math.abs(next - now.year) > 20) return;
        year = next;
        load();
    }));
    grid.addEventListener("click", (event) => {
        const cell = event.target.closest("[data-cal-day]");
        if (!cell) return;
        const chosen = Number(cell.dataset.calDay);
        day = day === chosen ? 0 : chosen;
        expanded = false;
        render();
        grid.querySelector(`[data-cal-day="${chosen}"]`)?.focus();
    });
    allMonth.addEventListener("click", () => { day = 0; expanded = false; render(); });

    periods.forEach((button) => button.addEventListener("click", () => {
        period = button;
        if (open) { setOpen(false); return; }
        expanded = false;
        mark(periods, button);
        render();
    }));
    kinds.forEach((button) => button.addEventListener("click", () => { kind = button.dataset.eventsKind; expanded = false; mark(kinds, button); render(); }));
    more.addEventListener("click", () => { expanded = !expanded; render(); });
    syncSheet();
};
document.querySelectorAll("[data-events]").forEach(window.initChurchEvents);
