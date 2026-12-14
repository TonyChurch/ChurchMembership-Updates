// تبويبات القائمة الجانبية كما رتبها الكاهن (Infrastructure/SidebarTabs): اسم وأيقونة وإخفاء وترتيب.
// يعمل فور قراءة القائمة (قبل ظهورها)، ويحتفظ بالأصل على العنصر لتقرأه صفحة «تبويبات القائمة».
(function () {
    "use strict";
    var settings = window.sidebarTabs || {};
    var items = settings.items || {};
    var order = settings.order || {};

    function toggleKey(button) {
        return (button.getAttribute("data-bs-target") || "").replace(/^#/, "").replace(/(Desktop|Mobile|@idSuffix)$/, "");
    }

    // تبويبات مستوى واحد: رابط، أو مجموعة، أو قسم فرعي (زره وقائمته معًا)
    function unitsOf(container) {
        var units = [];
        Array.prototype.forEach.call(container.children, function (node) {
            if (node.matches("a.right-sidebar__link, a.right-sidebar__sublink")) {
                var custom = node.getAttribute("data-nav-custom");
                units.push({ key: custom ? "custom:" + custom : node.getAttribute("href"), head: node, nodes: [node], list: null });
            } else if (node.matches("div.right-sidebar__group")) {
                var toggle = node.querySelector(":scope > .right-sidebar__group-toggle");
                if (toggle) units.push({ key: toggleKey(toggle), head: toggle, nodes: [node], list: node.querySelector(":scope > .right-sidebar__submenu") });
            } else if (node.matches("button.right-sidebar__subgroup-toggle")) {
                var list = node.nextElementSibling;
                if (list && list.classList.contains("right-sidebar__subsubmenu")) units.push({ key: toggleKey(node), head: node, nodes: [node, list], list: list });
            }
        });
        return units.filter(function (unit) { return unit.key; });
    }

    function iconOf(head) { return head.querySelector(":scope > i.bi:not(.right-sidebar__chevron):not(.right-sidebar__subchevron)"); }
    function textOf(head) { return head.querySelector(":scope > span.right-sidebar__text, :scope > span:not([class])"); }
    function iconName(icon) {
        return icon ? (Array.prototype.find.call(icon.classList, function (name) { return name.indexOf("bi-") === 0; }) || "") : "";
    }

    function apply(container, level) {
        var units = unitsOf(container);
        units.forEach(function (unit, index) {
            var head = unit.head, text = textOf(head), icon = iconOf(head);
            head.dataset.navKey = unit.key;
            head.dataset.navLevel = level;
            head.dataset.navIndex = index;
            head.dataset.navTitle = text ? text.textContent.replace(/\s+/g, " ").trim() : "";
            head.dataset.navIcon = iconName(icon);
            var change = items[unit.key];
            if (change) {
                if (change.title && text) text.textContent = change.title;
                if (change.icon && icon) { if (head.dataset.navIcon) icon.classList.remove(head.dataset.navIcon); icon.classList.add(change.icon); }
                if (change.hidden) unit.nodes.forEach(function (node) { node.classList.add("nav-tab-hidden"); });
            }
            if (unit.list) apply(unit.list, unit.key);
        });

        var wanted = order[level];
        if (!wanted) return;
        // المذكور في الترتيب المحفوظ يأخذ أماكن المذكورين بترتيبهم؛ وما استُحدث بعده يبقى في مكانه
        var listed = units.filter(function (unit) { return wanted.indexOf(unit.key) >= 0; });
        var sorted = listed.slice().sort(function (a, b) { return wanted.indexOf(a.key) - wanted.indexOf(b.key); });
        var marks = listed.map(function (unit) {
            var mark = document.createComment("");
            container.insertBefore(mark, unit.nodes[0]);
            unit.nodes.forEach(function (node) { container.removeChild(node); });
            return mark;
        });
        sorted.forEach(function (unit, index) {
            unit.nodes.forEach(function (node) { container.insertBefore(node, marks[index]); });
            container.removeChild(marks[index]);
        });
    }

    document.querySelectorAll("nav.right-sidebar:not([data-tabs-applied])").forEach(function (nav) {
        var root = nav.querySelector(".right-sidebar__nav");
        if (!root) return;
        nav.setAttribute("data-tabs-applied", "");
        apply(root, "root");
    });
})();
