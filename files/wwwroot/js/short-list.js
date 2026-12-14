// (2026-12-14، طلب المستخدم) «قائمة مختصرة» (م، الاسم، رقم التليفون) داخل زر «تصدير» العام، لأي صفحة فيها جدول به
// عمود اسم وعمود تليفون. الصفحات التي لها قائمة مختصرة من الخادم عليها data-short-list-own فلا تتكرر هنا.
(() => {
    const menu = document.querySelector(".page-export__menu");
    if (!menu || document.querySelector("[data-short-list-own]")) return;
    const page = document.querySelector("main .ui-page, main .container-fluid, main");

    const clean = value => (value || "").replace(/\s+/g, " ").trim();
    const phoneHead = /تليفون|تلفون|هاتف|موبايل|محمول|واتس/;
    const nameHeads = [/الاسم|^اسم(?! (الفصل|الخدمة|المنطقة|الاجتماع|الكتاب|الصنف))/, /المخدوم|الخادم|الدارس|المدرس|العضو|الطفل|رب الأسرة|المتقدم|المشترك|المستفيد/];

    // رقم العمود مع حساب الخلايا الممتدة
    const cellAt = (row, column) => {
        let index = 0;
        for (const cell of row.cells) {
            if (column >= index && column < index + (cell.colSpan || 1)) return cell;
            index += cell.colSpan || 1;
        }
        return null;
    };
    const columnsOf = table => {
        const head = table.tHead?.rows[table.tHead.rows.length - 1] || table.rows[0];
        if (!head) return null;
        const titles = [];
        let index = 0;
        for (const cell of head.cells) {
            titles.push({ index, text: clean(cell.textContent) });
            index += cell.colSpan || 1;
        }
        const phone = titles.find(item => phoneHead.test(item.text));
        const name = nameHeads.map(pattern => titles.find(item => pattern.test(item.text) && !phoneHead.test(item.text))).find(Boolean);
        return phone && name ? { head, name: name.index, phone: phone.index } : null;
    };

    const plain = cell => {
        const copy = cell.cloneNode(true);
        copy.querySelectorAll(".no-print, button, .visually-hidden, script, small, .ui-badge").forEach(node => node.remove());
        copy.querySelectorAll("input, select, textarea").forEach(control => {
            const value = control.type === "checkbox" ? "" : control.tagName === "SELECT" ? (control.selectedOptions[0]?.textContent || "") : control.value;
            control.replaceWith(document.createTextNode(value));
        });
        return copy;
    };
    const nameOf = cell => {
        const copy = plain(cell);
        return clean(copy.querySelector("a, strong, b")?.textContent) || clean(copy.textContent);
    };
    const phoneOf = cell => clean(plain(cell).textContent).match(/\+?[0-9٠-٩][0-9٠-٩ -]{5,}[0-9٠-٩]/)?.[0].trim() || "";

    const rows = () => {
        const seen = new Set();
        const list = [];
        for (const table of page.querySelectorAll("table")) {
            if (table.offsetParent === null || table.closest(".no-print, .modal, [hidden]")) continue;
            const columns = columnsOf(table);
            if (!columns) continue;
            for (const row of table.rows) {
                if (row === columns.head || row.offsetParent === null || row.classList.contains("no-print") || row.closest("thead, tfoot")) continue;
                const nameCell = cellAt(row, columns.name), phoneCell = cellAt(row, columns.phone);
                if (!nameCell || !phoneCell || nameCell === phoneCell) continue;
                const name = nameOf(nameCell), phone = phoneOf(phoneCell);
                if (!name || name === "—" || seen.has(name + "|" + phone)) continue;
                seen.add(name + "|" + phone);
                list.push({ name, phone });
            }
        }
        return list;
    };

    const title = clean(document.querySelector("h1")?.textContent || document.title);
    const csv = value => `"${value.replace(/"/g, '""')}"`;
    const excel = () => {
        // الرقم كصيغة نصية حتى لا يحذف Excel الصفر الأول
        const lines = [csv("قائمة مختصرة — " + title), "", ["م", "الاسم", "رقم التليفون"].join(",")];
        rows().forEach((row, index) => lines.push([index + 1, csv(row.name), row.phone ? `"=""${row.phone}"""` : ""].join(",")));
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
        link.download = `قائمة مختصرة ${title.replace(/[\\/:*?"<>|]/g, "-").slice(0, 60)} ${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.append(link);
        link.click();
        setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); }, 1000);
    };

    const print = () => {
        document.getElementById("short-list-print")?.remove();
        const sheet = document.createElement("div");
        sheet.id = "short-list-print";
        const heading = document.createElement("h2");
        heading.textContent = "قائمة مختصرة — " + title;
        const table = document.createElement("table");
        table.innerHTML = "<thead><tr><th>م</th><th>الاسم</th><th>رقم التليفون</th></tr></thead><tbody></tbody>";
        rows().forEach((row, index) => {
            const line = table.tBodies[0].insertRow();
            [index + 1, row.name, row.phone].forEach(value => { line.insertCell().textContent = value; });
            line.cells[2].dir = "ltr";
        });
        const style = document.createElement("style");
        style.textContent = "#short-list-print{display:none}@media print{body>*:not(#short-list-print){display:none!important}" +
            "#short-list-print{display:block;direction:rtl;color:#000;background:#fff}#short-list-print h2{font-size:14pt;margin:0 0 8px}" +
            "#short-list-print table{width:100%;border-collapse:collapse;font-size:11pt}#short-list-print th,#short-list-print td{border:1px solid #555;padding:3px 6px;text-align:right}}";
        sheet.append(style, heading, table);
        document.body.append(sheet);
        window.addEventListener("afterprint", () => sheet.remove(), { once: true });
        window.print();
    };

    const item = (icon, label, action) => {
        const button = document.createElement("button");
        button.type = "button";
        button.innerHTML = `<i class="bi ${icon}" aria-hidden="true"></i> ${label}`;
        button.addEventListener("click", () => { menu.hidden = true; action(); });
        menu.append(button);
        return button;
    };
    const items = [item("bi-telephone", "قائمة مختصرة: طباعة / PDF", print)];
    if (document.body.hasAttribute("data-can-export")) items.push(item("bi-telephone-fill", "قائمة مختصرة: Excel", excel));
    // تظهر فقط حين يكون في الصفحة أسماء وتليفونات
    menu.parentElement.querySelector(".page-export__toggle").addEventListener("click", () => {
        const none = rows().length === 0;
        items.forEach(button => { button.hidden = none; });
    });
})();
