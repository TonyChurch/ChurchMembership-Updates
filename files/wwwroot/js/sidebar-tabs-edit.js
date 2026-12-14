// صفحة «تبويبات القائمة»: تُبنى صفوفها من القائمة الجانبية المعروضة (بعد sidebar-tabs.js الذي يترك الأصل على كل عنصر).
(function () {
    "use strict";
    var list = document.querySelector("[data-tab-list]");
    var nav = document.querySelector("nav.right-sidebar--desktop .right-sidebar__nav");
    var form = document.querySelector("[data-tab-save]");
    if (!list || !nav || !form) return;

    var settings = window.sidebarTabs || {};
    var items = Object.assign({}, settings.items);
    var order = Object.assign({}, settings.order);
    var labels = window.uiLabels || {};
    var icons = document.querySelector("[data-tab-icons]").content;
    var protectedKeys = ["adminMenu", "/SidebarTabs"];

    function button(icon, title) {
        var element = document.createElement("button");
        element.type = "button";
        element.className = "ui-icon-btn";
        element.title = title;
        element.setAttribute("aria-label", title);
        element.innerHTML = '<i class="bi ' + icon + '" aria-hidden="true"></i>';
        return element;
    }

    function row(head) {
        var key = head.dataset.navKey;
        var change = items[key] || {};
        var title = labels[head.dataset.navTitle] || head.dataset.navTitle;
        var icon = head.dataset.navIcon;

        var item = document.createElement("li");
        item.dataset.key = key;
        item.dataset.index = head.dataset.navIndex;
        item.dataset.title = title;
        item.dataset.icon = icon;
        var line = document.createElement("div");
        line.className = "tabs-row";
        item.appendChild(line);

        var up = button("bi-arrow-up", "لأعلى"), down = button("bi-arrow-down", "لأسفل");
        up.addEventListener("click", function () { if (item.previousElementSibling) item.parentNode.insertBefore(item, item.previousElementSibling); up.focus(); });
        down.addEventListener("click", function () { if (item.nextElementSibling) item.parentNode.insertBefore(item.nextElementSibling, item); down.focus(); });

        var input = document.createElement("input");
        input.type = "text";
        input.className = "form-control";
        input.maxLength = 80;
        input.value = change.title || title;
        input.placeholder = title;
        input.setAttribute("aria-label", "اسم «" + title + "»");

        var preview = document.createElement("span");
        preview.className = "tabs-icon";
        var image = document.createElement("i");
        var select = document.createElement("select");
        select.className = "form-select";
        select.setAttribute("aria-label", "أيقونة «" + title + "»");
        select.appendChild(icons.cloneNode(true));
        var current = change.icon || icon;
        [current, icon].forEach(function (value) {
            if (value && !select.querySelector('option[value="' + value + '"]')) select.add(new Option(value === icon ? "الأصلية" : "الحالية", value), 0);
        });
        select.value = current;
        var draw = function () { image.className = "bi " + select.value; };
        select.addEventListener("change", draw);
        draw();
        preview.appendChild(image);
        preview.appendChild(select);

        var hidden = !!change.hidden;
        var eye = button("bi-eye", "إخفاء");
        var showState = function () {
            item.classList.toggle("is-off", hidden);
            eye.innerHTML = '<i class="bi ' + (hidden ? "bi-eye-slash" : "bi-eye") + '" aria-hidden="true"></i>';
            eye.title = hidden ? "مخفي — اضغط لإظهاره" : "ظاهر — اضغط لإخفائه";
            eye.setAttribute("aria-label", eye.title);
            eye.setAttribute("aria-pressed", hidden);
        };
        eye.addEventListener("click", function () { hidden = !hidden; showState(); });
        if (protectedKeys.indexOf(key) >= 0) { eye.disabled = true; eye.style.visibility = "hidden"; }
        showState();
        item.isHiddenTab = function () { return hidden; };

        line.append(up, down, preview, input, eye);
        return item;
    }

    // التبويبات المباشرة لعنصر في القائمة بترتيبها المعروض
    function heads(container) {
        return Array.prototype.map.call(container.children, function (node) {
            return node.matches("div.right-sidebar__group") ? node.querySelector(":scope > .right-sidebar__group-toggle") : node;
        }).filter(function (node) { return node && node.dataset.navKey; });
    }

    function build(container, target) {
        heads(container).forEach(function (head) {
            var item = row(head);
            target.appendChild(item);
            var sub = head.matches(".right-sidebar__group-toggle") ? head.parentElement.querySelector(":scope > .right-sidebar__submenu")
                : head.matches(".right-sidebar__subgroup-toggle") ? head.nextElementSibling : null;
            if (!sub) return;
            var children = document.createElement("ul");
            children.className = "tabs-list tabs-list--sub";
            build(sub, children);
            if (!children.children.length) return;
            var details = document.createElement("details");
            var summary = document.createElement("summary");
            summary.textContent = "البنود (" + children.children.length + ")";
            details.append(summary, children);
            item.appendChild(details);
        });
    }

    function collect(target, level) {
        var rows = Array.prototype.slice.call(target.children);
        var moved = rows.some(function (item, index) {
            return index > 0 && Number(item.dataset.index) < Number(rows[index - 1].dataset.index);
        });
        if (moved) order[level] = rows.map(function (item) { return item.dataset.key; });
        else delete order[level];
        rows.forEach(function (item) {
            var line = item.firstElementChild;
            var title = line.querySelector("input").value.trim();
            var icon = line.querySelector("select").value;
            var change = {};
            if (title && title !== item.dataset.title) change.title = title;
            if (icon && icon !== item.dataset.icon) change.icon = icon;
            if (item.isHiddenTab()) change.hidden = true;
            if (Object.keys(change).length) items[item.dataset.key] = change;
            else delete items[item.dataset.key];
            var sub = item.querySelector(":scope > details > ul");
            if (sub) collect(sub, item.dataset.key);
        });
    }

    build(nav, list);
    form.addEventListener("submit", function () {
        collect(list, "root");
        form.elements.data.value = JSON.stringify({ items: items, order: order });
    });

    document.querySelectorAll("select[data-tab-icon]").forEach(function (select) {
        select.addEventListener("change", function () { select.parentElement.querySelector("i").className = "bi " + select.value; });
    });
})();
