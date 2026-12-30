// أجندة التذكير: خانة بحث تربط التذكير بأسرة أو فرد (أسماء فقط من /Agenda/People)
(() => {
    document.querySelectorAll("[data-agenda-people]").forEach(box => {
        const query = box.querySelector("[data-agenda-q]");
        const results = box.querySelector("[data-agenda-results]");
        const family = box.querySelector("[data-agenda-family]");
        const member = box.querySelector("[data-agenda-member]");
        const chosen = box.querySelector("[data-agenda-chosen]");
        const chosenName = box.querySelector("[data-agenda-chosen-name]");
        let timer = 0;
        let ticket = 0;

        const pick = item => {
            family.value = item.kind === "family" ? item.id : "";
            member.value = item.kind === "member" ? item.id : "";
            chosenName.textContent = item.kind === "family" ? `أسرة ${item.name}` : item.name;
            chosen.hidden = false;
            query.hidden = true;
            query.value = "";
            results.hidden = true;
            results.replaceChildren();
        };

        box.querySelector("[data-agenda-clear]").addEventListener("click", () => {
            family.value = "";
            member.value = "";
            chosen.hidden = true;
            query.hidden = false;
            query.focus();
        });

        query.addEventListener("keydown", event => { if (event.key === "Enter") event.preventDefault(); });
        query.addEventListener("input", () => {
            clearTimeout(timer);
            const text = query.value.trim();
            if (text.length < 2) { results.hidden = true; return; }
            timer = setTimeout(async () => {
                const mine = ++ticket;
                try {
                    const response = await fetch(`/Agenda/People?q=${encodeURIComponent(text)}`, { headers: { Accept: "application/json" } });
                    if (!response.ok || mine !== ticket) return;
                    const items = await response.json();
                    results.replaceChildren();
                    if (items.length === 0) {
                        const none = document.createElement("small");
                        none.textContent = "لا نتائج";
                        results.append(none);
                    }
                    items.forEach(item => {
                        const button = document.createElement("button");
                        button.type = "button";
                        button.textContent = item.kind === "family" ? `أسرة ${item.name}` : item.name;
                        button.addEventListener("click", () => pick(item));
                        results.append(button);
                    });
                    results.hidden = false;
                } catch { /* البحث إضافي */ }
            }, 250);
        });
    });
})();

// زر «تذكير جديد» في الرأس يفتح نموذج الإضافة
(() => {
    const form = document.getElementById("new-agenda");
    if (!form) return;
    const open = () => { form.open = true; form.scrollIntoView({ block: "start" }); form.querySelector('input[name="title"]')?.focus(); };
    document.querySelectorAll('a[href="#new-agenda"]').forEach(link => link.addEventListener("click", event => { event.preventDefault(); open(); }));
    if (location.hash === "#new-agenda") open();
})();
