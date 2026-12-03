/* الشريط الروحي: رسالة واحدة في كل مرة، تتوقف بوضع المؤشر عليها، والضغط يفتح تفاصيلها. */
(() => {
    const strip = document.querySelector("[data-daily-strip]");
    if (!strip) return;

    const slides = Array.from(strip.querySelectorAll(".daily-spiritual-strip__message"));
    const dots = strip.querySelector(".daily-strip__dots");
    const dialog = strip.querySelector("dialog");
    // «سرعة الحركة» في الإعدادات (30–120) تحدد مدة بقاء الرسالة: من 5 إلى 20 ثانية، وأطول للنص الطويل
    const base = Math.min(20, Math.max(5, (Number(strip.dataset.speed) || 55) / 6)) * 1000;
    let index = 0;
    let timer = 0;
    let paused = false;

    const buttons = slides.map((slide, position) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("aria-label", slide.querySelector("strong").textContent);
        dot.addEventListener("click", () => show(position));
        dots.append(dot);
        return dot;
    });

    function schedule() {
        window.clearTimeout(timer);
        if (paused || dialog.open) return;
        const length = slides[index].textContent.trim().length;
        timer = window.setTimeout(() => show((index + 1) % slides.length), Math.min(30000, Math.max(base, length * 80)));
    }

    function show(position) {
        index = position;
        slides.forEach((slide, i) => {
            slide.classList.toggle("is-active", i === index);
            slide.tabIndex = i === index ? 0 : -1;
        });
        buttons.forEach((dot, i) => dot.setAttribute("aria-current", i === index ? "true" : "false"));
        schedule();
    }

    const pause = (value) => { paused = value; schedule(); };
    // اللمس يطلق mouseenter ثم لا يخرج، فيُعتمد المؤشر الحقيقي فقط
    strip.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") pause(true); });
    strip.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") pause(false); });
    strip.addEventListener("focusin", (event) => { if (event.target.matches(":focus-visible")) pause(true); });
    strip.addEventListener("focusout", () => pause(strip.matches(":hover")));
    document.addEventListener("visibilitychange", () => { if (document.hidden) window.clearTimeout(timer); else schedule(); });

    const set = (element, text) => { element.textContent = text; element.hidden = !text; };

    slides.forEach((slide) => slide.addEventListener("click", () => {
        const source = slide.querySelector("[data-daily-message-fathers-source]");
        const text = Array.from(slide.children).find((child) => child.tagName === "SPAN").textContent.trim();
        dialog.querySelector("h2").textContent = slide.querySelector("strong").textContent;
        dialog.querySelector("p").textContent = text.split(" | ").join("\n");
        set(dialog.querySelector("small"), source?.textContent || "");
        const link = dialog.querySelector("[data-strip-link]");
        link.hidden = !slide.dataset.url;
        if (slide.dataset.url) { link.href = slide.dataset.url; link.textContent = slide.dataset.link; }
        const origin = dialog.querySelector("[data-strip-source]");
        origin.hidden = !source?.dataset.url;
        if (source?.dataset.url) origin.href = source.dataset.url;
        window.clearTimeout(timer);
        dialog.showModal();
    }));
    dialog.querySelector("[data-strip-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => { paused = false; schedule(); });

    show(0);
})();
