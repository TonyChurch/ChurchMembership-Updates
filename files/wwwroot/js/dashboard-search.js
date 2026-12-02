// «بحث في كل البرنامج» بلوحة التحكم: الصفحات (appSearch.js) والأسر (/Families/Find) وبيانات كل الأقسام (/Search/Data).
// كل مصدر يرجع ما يسمح به دور المستخدم فقط. الأسهم للتنقل، Enter للفتح، Esc للإغلاق.
(() => {
    const root = document.querySelector("[data-dash-search]");
    if (!root) return;
    const input = root.querySelector("input");
    const panel = root.querySelector(".dashx-find__panel");
    let timer = 0, active = -1, done = "";

    const element = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    };
    const json = async url => {
        try {
            const response = await fetch(url, { headers: { Accept: "application/json" } });
            return response.ok && (response.headers.get("content-type") || "").includes("json") ? await response.json() : [];
        } catch { return []; }
    };
    const items = () => [...panel.querySelectorAll(".dashx-find__item")];
    const highlight = index => {
        const list = items();
        if (!list.length) { active = -1; return; }
        active = (index + list.length) % list.length;
        list.forEach((item, i) => item.classList.toggle("is-active", i === active));
        list[active].scrollIntoView({ block: "nearest" });
    };

    const render = groups => {
        panel.replaceChildren();
        groups.filter(group => group.items.length).forEach(group => {
            const head = element("div", "dashx-find__head");
            head.append(element("i", "bi " + group.icon), `${group.title} (${group.total})`);
            if (group.more) {
                const more = element("a", "", "عرض الكل ←");
                more.href = group.more;
                head.append(more);
            }
            panel.append(head);
            group.items.forEach(hit => {
                const link = element("a", "dashx-find__item");
                link.href = hit.url;
                link.append(element("strong", "", hit.title), element("small", "", hit.info));
                panel.append(link);
            });
        });
        if (!panel.childElementCount) panel.append(element("p", "dashx-find__note", "لا توجد نتائج بهذا البحث."));
        panel.hidden = false;
        active = -1;
        highlight(0);
        panel.scrollTop = 0;
    };

    const search = async text => {
        const [pages, families, data] = await Promise.all([
            window.appSearchPages ? window.appSearchPages(text) : [],
            json(`${root.dataset.familiesUrl}?q=${encodeURIComponent(text)}`),
            json(`${root.dataset.url}?q=${encodeURIComponent(text)}`)
        ]);
        if (input.value.trim() !== text) return;
        done = text;
        render([
            { title: "الصفحات والأقسام", icon: "bi-window-stack", total: pages.length, items: pages.slice(0, 6).map(page => ({ title: page.title, info: page.group, url: page.url })) },
            ...data.filter(group => group.title === "الأعضاء"),
            // /Families/Find يرجع 30 أسرة على الأكثر
            { title: "الأسر", icon: "bi-house-heart-fill", total: families.length >= 30 ? "30+" : families.length, items: families.slice(0, 6).map(family => ({ title: family.name, info: [family.code, family.match, family.phone].filter(Boolean).join(" · "), url: `${root.dataset.familyUrl}/${family.id}` })) },
            ...data.filter(group => group.title !== "الأعضاء")
        ]);
    };

    const start = () => {
        clearTimeout(timer);
        const text = input.value.trim();
        if (text.length < 2) { done = ""; panel.hidden = true; return; }
        if (text === done) { panel.hidden = false; return; }
        done = "";
        panel.replaceChildren(element("p", "dashx-find__note", "جارٍ البحث…"));
        panel.hidden = false;
        active = -1;
        timer = setTimeout(() => search(text), 300);
    };

    input.addEventListener("input", start);
    input.addEventListener("focus", start);
    input.addEventListener("keydown", event => {
        if (event.key === "ArrowDown") { event.preventDefault(); highlight(active + 1); }
        else if (event.key === "ArrowUp") { event.preventDefault(); highlight(active - 1); }
        else if (event.key === "Enter") { event.preventDefault(); if (!panel.hidden) items()[active]?.click(); }
        else if (event.key === "Escape") { event.preventDefault(); if (panel.hidden) { input.value = ""; input.blur(); } panel.hidden = true; }
    });
    document.addEventListener("click", event => { if (!root.contains(event.target)) panel.hidden = true; });
    root.addEventListener("focusout", event => { if (event.relatedTarget && !root.contains(event.relatedTarget)) panel.hidden = true; });
})();
