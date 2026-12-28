// Please see documentation at https://learn.microsoft.com/aspnet/core/client-side/bundling-and-minification
// for details on configuring this project to bundle and minify static web assets.

// البحث بلا فرق بين طرق كتابة الحروف: أ إ آ ← ا، ى ئ ← ي، ة ← ه، ؤ ← و، بلا تشكيل ولا تطويل
// (سقط التعريف في دمج 2026-11-05 فتعطل البحث داخل صفحات الخدام والحضور؛ لا تحذفه)
window.arabicKey = (text) => String(text ?? "")
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/[ىئی]/g, "ي")
    .replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ک/g, "ك")
    .toLowerCase().replace(/\s+/g, " ").trim();
// كل كلمات البحث موجودة في النص
window.arabicMatch = (text, search) => {
    const haystack = window.arabicKey(text);
    return window.arabicKey(search).split(" ").filter(Boolean).every((word) => haystack.includes(word));
};

// توحيد عرض كل حقول التاريخ في التطبيق بصيغة يوم/شهر/سنة،
// مع إبقاء حقل التاريخ الأصلي مسؤولًا عن التقويم والحفظ.
document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll('input[type="date"]').forEach(input => {
        input.lang = "en-GB";
        input.setAttribute("data-date-format", "dd/MM/yyyy");

        const wrapper = document.createElement("span");
        wrapper.className = "app-date-field";
        if (input.closest(".app-date-field")) return;

        input.parentNode.insertBefore(wrapper, input);
        wrapper.appendChild(input);
        input.classList.add("app-date-native");

        const display = document.createElement("span");
        display.className = "app-date-display";
        display.setAttribute("aria-hidden", "true");

        const renderDate = () => {
            if (!input.value) {
                display.textContent = "يوم / شهر / سنة";
                display.classList.add("is-empty");
                return;
            }

            const [year, month, day] = input.value.split("-");
            display.textContent = `${day}/${month}/${year}`;
            display.classList.remove("is-empty");
        };

        wrapper.appendChild(display);
        input.addEventListener("input", renderDate);
        input.addEventListener("change", renderDate);
        renderDate();
    });
});
(() => {
    const registryKey = "churchMembership.familiesRegistryUrl";
    const registryScrollKey = "churchMembership.familiesRegistryScroll";
    const registryTableScrollKey = "churchMembership.familiesRegistryTableScroll";
    const registryRestoreKey = "churchMembership.familiesRegistryRestore";
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

    if (window.location.pathname.toLowerCase() === "/families") {
        const savedUrl = sessionStorage.getItem(registryKey);
        const shouldRestore = savedUrl === currentUrl && sessionStorage.getItem(registryRestoreKey) === "1";
        const tableWrap = document.querySelector(".families-registry-table .families-table-wrap");

        if (shouldRestore) {
            const pageScroll = Number(sessionStorage.getItem(registryScrollKey) || 0);
            const tableScroll = Number(sessionStorage.getItem(registryTableScrollKey) || 0);
            requestAnimationFrame(() => {
                window.scrollTo({ top: pageScroll, behavior: "instant" });
                if (tableWrap) tableWrap.scrollTop = tableScroll;
            });
            sessionStorage.removeItem(registryRestoreKey);
        }

        sessionStorage.setItem(registryKey, currentUrl);

        const rememberPosition = () => {
            sessionStorage.setItem(registryScrollKey, String(window.scrollY));
            sessionStorage.setItem(registryTableScrollKey, String(tableWrap?.scrollTop || 0));
        };

        document.querySelectorAll(".families-registry-table a").forEach((link) => {
            link.addEventListener("click", () => {
                rememberPosition();
                sessionStorage.setItem(registryRestoreKey, "1");
            });
        });
        window.addEventListener("pagehide", rememberPosition);
    }

    document.querySelectorAll("[data-family-registry-back]").forEach((link) => {
        link.addEventListener("click", (event) => {
            const savedUrl = sessionStorage.getItem(registryKey);
            if (!savedUrl) return;
            event.preventDefault();
            sessionStorage.setItem(registryRestoreKey, "1");
            window.location.href = savedUrl;
        });
    });
})();

// =========================================================
// الرقم القومي والموبايل على مستوى البرنامج كله:
// تحويل الأرقام العربية، أرقام فقط بالطول الصحيح، وفحص فوري للصيغة والتكرار.
// الرقم القومي الصحيح يملأ تاريخ الميلاد والعمر والنوع تلقائيًا.
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
    const toLatinDigits = value => value
        .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
        .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06F0));
    const mobileFields = /(^|\.)(Phone|Phone2|PrimaryPhone|SecondaryPhone|WhatsAppNumber|PhoneNumber|ExternalConfessionFatherPhone)$/i;
    const nationalIdFields = /(^|\.)NationalId$/;

    const personFields = ["name", "Name", "FullName", "guardianName", "patientName", "customerName", "DriverName", "FamilyName"]
        .map(name => `input[name="${name}"]:not([type="hidden"])`).join(", ");
    // تغيّر الاسم أو الرقم القومي أو العضو المربوط: يُعاد فحص ما رُفض
    document.addEventListener("change", event => {
        const field = event.target;
        if (!field.form || !(field.matches(personFields) || /nationalid$|memberid$/i.test(field.name || ""))) return;
        field.form.querySelectorAll("input.is-invalid[data-identity-setup]").forEach(other => {
            if (other === field) return;
            if (nationalIdFields.test(other.name) && other.value.length === 14) check(other, "NationalId");
            else if (mobileFields.test(other.name) && other.value.length === 11) check(other, "Mobile");
        });
    });

    // سياق النموذج: هل هو عضو أو أسرة أو خادم؟ حتى لا يُعتبر رقمه الحالي تكرارًا
    const contextOf = (form, input) => {
        const params = new URLSearchParams();
        // الحقل نفسه قد يحدد صاحبه (مثل أرقام الأفراد في نافذة تواصل الأسرة)
        if (input?.dataset.memberId || input?.dataset.familyId) {
            if (input.dataset.memberId) params.set("memberId", input.dataset.memberId);
            if (input.dataset.familyId) params.set("familyId", input.dataset.familyId);
            if (input.hasAttribute("data-family-phone")) params.set("family", "true");
            return params;
        }
        const action = (form?.getAttribute("action") || location.pathname).toLowerCase();
        const id = form?.querySelector('input[name="Id"]')?.value || "";
        const familyId = form?.querySelector('input[name="FamilyId"]')?.value || "";
        // سجلات الأقسام (غير ملفات العضو والأسرة والخادم): بيانات الشخص المسجل تُنقل إليها دون أن تُعد تكرارًا لنفسه
        if (!/\/(members|families|servants)\//.test(action) || action.includes("/servants/visiting")) {
            params.set("module", "true");
            form?.querySelectorAll(personFields).forEach(field => { if (field.value.trim()) params.append("person", field.value.trim()); });
            const nid = [...(form?.querySelectorAll('input[name$="nationalid" i]') || [])].find(field => field !== input && field.value.length === 14);
            if (nid) params.set("nid", nid.value);
            const linked = form?.querySelector('input[name="MemberId" i], input[name="linkMemberId"]')?.value || form?.dataset.pickedMember;
            if (linked) params.set("memberId", linked);
            if (familyId) params.set("familyId", familyId);
            return params;
        }
        if (action.includes("/servants/") && form?.querySelector('[name="MemberId"]')?.value) params.set("memberId", form.querySelector('[name="MemberId"]').value);
        if (action.includes("/members/")) params.set("memberId", id);
        else if (action.includes("/families/") && !action.includes("memberwizard")) { params.set("familyId", id); params.set("family", "true"); }
        else if (action.includes("/servants/")) params.set("servantId", id);
        if (familyId) params.set("familyId", familyId);
        return params;
    };

    const showMessage = (input, ok, message, owner) => {
        let note = input.parentElement.querySelector(".id-check");
        if (!note) {
            note = document.createElement("small");
            note.className = "id-check";
            (input.closest(".input-group, .ui-input-icon") || input).insertAdjacentElement("afterend", note);
        }
        note.textContent = message || "";
        note.classList.toggle("is-error", !ok);
        note.classList.toggle("is-ok", ok && !!message);
        input.classList.toggle("is-invalid", !ok);
        input.setCustomValidity(ok ? "" : message || "قيمة غير صحيحة");
        // «ضم»: الرقم مسجل لعضو (أو خادم) والنموذج يقبل الربط بملف موجود (data-owner-merge) فيُربط به بدل التكرار
        const merge = input.form?.querySelector("[data-owner-merge]");
        if (!ok && owner?.id && merge && merge.dataset.ownerMerge.split(" ").includes(owner.type)) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "ui-btn fin-btn-small id-check__merge";
            button.textContent = merge.dataset.ownerMergeLabel || "ضم";
            button.title = `اربط هذا السجل بملف ${owner.name} الموجود في البرنامج`;
            button.addEventListener("click", () => {
                // معالج يطلب تأكيدًا يلغي الحدث (preventDefault) فتبقى الرسالة حتى يقرر
                if (input.dispatchEvent(new CustomEvent("owner-merge", { bubbles: true, cancelable: true, detail: owner })))
                    showMessage(input, true, "");
            });
            note.append(" ", button);
        }
    };

    const fillFromNationalId = (input, data) => {
        const form = input.form || document;
        const prefix = input.name.includes(".") ? input.name.slice(0, input.name.lastIndexOf(".") + 1) : "";
        const set = (name, value) => {
            const target = form.querySelector(`[name="${prefix}${name}"]`) || (!prefix && document.getElementById(name));
            if (!target || value === undefined) return;
            target.value = value;
            target.dispatchEvent(new Event("change", { bubbles: true }));
        };
        set("BirthDate", data.birthDate);
        set("Age", data.age);
        set("Gender", data.gender);
        // المرحلة والفصل حسب السن، ما لم يخترهما المستخدم بيده
        const stage = form.querySelector(`[name="${prefix}ServiceStageId"]`);
        if (stage && !stage.dataset.manual && (!stage.value || stage.dataset.auto) && data.stageId) {
            set("ServiceStageId", String(data.stageId));
            set("ServiceClassId", data.classId ? String(data.classId) : "");
            stage.dataset.auto = "1";
        }
    };

    // اختيار المرحلة أو الفصل باليد يوقف التوزيع التلقائي لهذا الفرد؛ وترك المرحلة فارغة يعيده
    document.addEventListener("change", event => {
        const name = event.target.name || "";
        if (!event.isTrusted || !/(^|\.)Service(Stage|Class)Id$/.test(name)) return;
        const prefix = name.slice(0, name.lastIndexOf(".") + 1);
        const stage = (event.target.form || document).querySelector(`[name="${prefix}ServiceStageId"]`);
        if (!stage) return;
        delete stage.dataset.auto;
        if (stage.value) stage.dataset.manual = "1";
        else delete stage.dataset.manual;
    });

    const roleOf = input => input.closest("[data-pane]")?.dataset.slot
        ?? { "1": "father", "2": "mother" }[input.form?.querySelector('[name="FamilyRole"]')?.value];

    // الأب ذكر والأم (الزوجة) أنثى: الصفة من لوحة «إضافة أسرة» أو من قائمة «صلة العضو بالأسرة»
    const roleGenderError = (input, gender) => {
        const role = roleOf(input);
        if (role === "father" && gender !== "ذكر") return "الرقم القومي لأنثى، ولا يصح تسجيلها أبًا للأسرة.";
        if (role === "mother" && gender !== "أنثى") return "الرقم القومي لذكر، ولا يصح تسجيله أمًّا (زوجة) للأسرة.";
        return "";
    };
    // تغيير الصفة في صفحة تعديل الفرد يعيد فحص الرقم القومي
    document.addEventListener("change", event => {
        if (event.target.name !== "FamilyRole") return;
        const id = event.target.form?.querySelector('[name="NationalId"]');
        if (id?.dataset.identitySetup) check(id, "NationalId");
    });

    const check = async (input, kind) => {
        const value = input.value.trim();
        if (!value) { showMessage(input, true, ""); return; }
        const params = contextOf(input.form, input);
        params.set("value", value);
        // هاتف أب الاعتراف وهاتف حساب المستخدم: الشكل فقط (يتكرران طبيعيًا)
        if (/(ExternalConfessionFather\w*|PhoneNumber)$/.test(input.name)) params.set("formatOnly", "true");
        // الأب والأم البالغان يُقترح لهما مرحلة الأسرة
        if (kind === "NationalId" && ["father", "mother"].includes(roleOf(input))) params.set("parent", "true");
        try {
            const response = await fetch(`/Validation/${kind}?${params}`, { headers: { "Accept": "application/json" } });
            if (!response.ok) return;
            const data = await response.json();
            if (kind === "NationalId" && data.birthDate) fillFromNationalId(input, data);
            const genderError = kind === "NationalId" && data.ok && data.gender ? roleGenderError(input, data.gender) : "";
            if (genderError) { showMessage(input, false, genderError); return; }
            showMessage(input, data.ok, data.ok ? (kind === "NationalId" && data.birthDate ? `✓ ${data.gender} · ${data.age} سنة` : "✓") : data.message, data.owner);
        } catch { /* الفحص الفوري اختياري؛ الحفظ يتحقق مرة أخرى */ }
    };

    const setup = (input, kind, length) => {
        if (input.dataset.identitySetup) return;
        input.dataset.identitySetup = "1";
        input.setAttribute("inputmode", "numeric");
        input.setAttribute("maxlength", String(length));
        input.setAttribute("dir", "ltr");
        input.addEventListener("input", () => {
            const clean = toLatinDigits(input.value).replace(/\D/g, "").slice(0, length);
            if (clean !== input.value) input.value = clean;
            if (clean.length === length) check(input, kind);
            else showMessage(input, true, "");
        });
        input.addEventListener("blur", () => {
            if (!input.value) return;
            if (input.value.length !== length) {
                showMessage(input, false, kind === "NationalId"
                    ? "الرقم القومي يجب أن يكون 14 رقمًا."
                    : "رقم الموبايل يجب أن يكون 11 رقمًا ويبدأ بـ 01.");
            } else {
                check(input, kind);
            }
        });
    };

    const scan = root => {
        root.querySelectorAll("input[name]").forEach(input => {
            if (input.type === "hidden" || input.readOnly) return;
            if (nationalIdFields.test(input.name)) {
                setup(input, "NationalId", 14);
                // رقم معروض مسبقًا (بعد محاولة حفظ فيها خطأ): يُفحص فورًا حتى يظهر تعارض النوع مع الصفة
                if (input.closest("[data-pane]") && input.value.length === 14) check(input, "NationalId");
            }
            else if (mobileFields.test(input.name)) setup(input, "Mobile", 11);
        });
    };
    scan(document);
    // للأجزاء التي تُضاف لاحقًا للصفحة (مثل فرد جديد في صفحة إضافة أسرة)
    window.setupIdentityFields = scan;
});
// زر «رجوع» ومفتاح Backspace واختصارات لوحة المفاتيح: في keyboard.js
// نوع احتياج ذوي الهمم: القائمة تملأ الخانة المحفوظة؛ «أخرى» تُظهرها للكتابة
document.addEventListener("change", event => {
    const select = event.target.closest("[data-sn-select]");
    if (!select) return;
    const input = select.closest("[data-sn-picker]").querySelector("[data-sn-other]");
    const other = select.value === "أخرى";
    input.type = other ? "text" : "hidden";
    input.value = other ? "" : select.value;
    if (other) input.focus();
});

// لوحة التحكم: بنود الأرامل وكبار السن والمرضى في «يحتاج انتباهك»، بأعدادها وروابطها من تبويبات صفحة الأعضاء
(() => {
    const grid = document.querySelector(".dashx-attention__grid");
    if (!grid) return;
    fetch("/Members", { headers: { Accept: "text/html" } })
        .then(response => response.ok && !response.redirected ? response.text() : "")
        .then(html => {
            const page = new DOMParser().parseFromString(html, "text/html");
            [["widows", "الأرامل"], ["elderly", "كبار السن"], ["chronic", "المرضى"]].forEach(([key, label]) => {
                const tab = page.querySelector(`a.ui-tabs__item[href*="care=${key}"]`);
                if (!tab) return;
                const count = Number(tab.querySelector("b")?.textContent.trim()) || 0;
                const item = document.createElement("a");
                item.href = tab.getAttribute("href");
                item.className = `dashx-alert ${count ? "is-info" : "is-ok"}`;
                const icon = document.createElement("i");
                icon.className = tab.querySelector("i")?.className || "bi bi-people";
                icon.setAttribute("aria-hidden", "true");
                const text = document.createElement("span");
                text.textContent = label;
                const value = document.createElement("b");
                value.textContent = count || "✓";
                item.append(icon, text, value);
                grid.insertBefore(item, count ? grid.querySelector(".is-ok") : null);
                const total = document.querySelector(".dashx-attention__total");
                if (total && count) total.textContent = `${(parseInt(total.textContent, 10) || 0) + 1} بند`;
            });
        })
        .catch(() => { /* البنود إضافية: اللوحة تعمل بدونها */ });
})();

// جرس الإشعارات للإدارة العامة: ما أضافه المستخدمون الآخرون (يظهر فقط إن أتاح الخادم القائمة لهذا الحساب)
// مكانه بجوار «ابحث في البرنامج» في القائمة الجانبية فيبقى ظاهرًا، وعلى الموبايل يظهر العدد على زر القائمة أيضًا
(() => {
    const searches = [...document.querySelectorAll(".right-sidebar__search")];
    if (!searches.length) return;
    const seenKey = "activity-seen";
    const readSeen = () => { try { return localStorage.getItem(seenKey) || ""; } catch { return ""; } };
    const writeSeen = value => { try { localStorage.setItem(seenKey, value); } catch { /* يكفي عدّاد هذه الجلسة */ } };
    let buttons = [], badges = [], panel, opener = null, list = [];

    const when = value => new Date(value).toLocaleString("ar-EG", { day: "numeric", month: "numeric", hour: "numeric", minute: "2-digit" });
    const refreshBadge = () => {
        const seen = readSeen();
        const unread = list.filter(item => item.at > seen).length;
        badges.forEach(badge => {
            badge.textContent = unread > 99 ? "99+" : unread;
            badge.hidden = unread === 0;
        });
        buttons.forEach(button => button.setAttribute("aria-label", unread ? `الإشعارات: ${unread} جديد` : "الإشعارات"));
    };
    // تبويب «الجديد في البرنامج»: تعديلات البرنامج بتواريخها، الأحدث أولًا (تُطلب عند فتح القائمة لا مع كل صفحة)
    const newsSeenKey = "activity-news-seen";
    const readNewsSeen = () => { try { return localStorage.getItem(newsSeenKey) || ""; } catch { return ""; } };
    const writeNewsSeen = value => { try { localStorage.setItem(newsSeenKey, value); } catch { /* يكفي هذه الجلسة */ } };
    // newsMark: آخر ما رآه المستخدم قبل فتح التبويب، فيبقى الجديد ملوّنًا ما دامت القائمة مفتوحة
    let tab = "users", news = null, newsFailed = false, newsMark = null;
    // قبل أول زيارة للتبويب يُعد الإصدار الأخير وحده جديدًا، لا السجل كله
    const isFresh = (release, index, seen) => seen ? release.version > seen : index === 0;
    const loadNews = all => fetch(`/api/activity/whats-new${all ? "?all=1" : ""}`, { headers: { Accept: "application/json" } })
        .then(response => response.ok ? response.json() : null)
        .catch(() => null)
        .then(answer => {
            newsFailed = !answer;
            if (answer) news = answer;
            if (!panel.hidden) render();
        });
    const dayName = release => {
        const [year, month, day] = String(release.date || "").slice(0, 10).split("-").map(Number);
        return year ? new Date(year, month - 1, day).toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
    };
    const message = text => {
        const line = document.createElement("p");
        line.textContent = text;
        panel.append(line);
    };
    const renderTabs = () => {
        const bar = document.createElement("div");
        bar.className = "activity-panel__tabs";
        bar.setAttribute("role", "tablist");
        const seen = readNewsSeen();
        const count = tab === "news" || !news ? 0
            : news.releases.filter((release, index) => isFresh(release, index, seen)).reduce((sum, release) => sum + release.notes.length, 0);
        [["users", "إضافات المستخدمين"], ["news", "الجديد في البرنامج"]].forEach(([key, label]) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = tab === key ? "activity-panel__tab is-active" : "activity-panel__tab";
            button.setAttribute("role", "tab");
            button.setAttribute("aria-selected", tab === key ? "true" : "false");
            button.textContent = label;
            if (key === "news" && count) {
                const badge = document.createElement("b");
                badge.textContent = count > 99 ? "99+" : count;
                button.append(badge);
            }
            button.addEventListener("click", () => {
                tab = key;
                render();
                panel.scrollTop = 0;
            });
            bar.append(button);
        });
        panel.append(bar);
    };
    const renderNews = () => {
        if (!news) {
            message(newsFailed ? "تعذر تحميل الجديد في البرنامج. اقفل القائمة وافتحها مرة أخرى." : "جارٍ التحميل...");
            return;
        }
        if (!news.releases.length) { message("لا توجد تعديلات مسجلة بعد."); return; }
        if (newsMark === null) {
            newsMark = readNewsSeen();
            writeNewsSeen(news.releases[0].version);
        }
        let day = null, items = null;
        news.releases.forEach((release, index) => {
            const name = dayName(release);
            if (name !== day) {
                day = name;
                const title = document.createElement("strong");
                title.className = "activity-news__day";
                title.textContent = name;
                items = document.createElement("ul");
                items.className = "activity-news__list";
                panel.append(title, items);
            }
            release.notes.forEach(note => {
                const item = document.createElement("li");
                if (isFresh(release, index, newsMark)) item.className = "is-new";
                // بعض الأسطر مكتوبة بشرطة في أولها، والقائمة تضع علامتها
                item.textContent = note.replace(/^\s*-\s*/, "");
                items.append(item);
            });
        });
        if (news.more > 0) {
            const more = document.createElement("button");
            more.type = "button";
            more.className = "activity-news__more";
            more.textContent = "عرض كل التعديلات السابقة";
            more.addEventListener("click", () => { more.disabled = true; more.textContent = "جارٍ التحميل..."; loadNews(true); });
            panel.append(more);
        }
    };
    // usersMark: آخر ما رآه قبل فتح القائمة، فيبقى الجديد ملوّنًا عند إعادة الرسم (تبديل التبويب أو وصول «الجديد»)
    let usersMark = "";
    const render = () => {
        const seen = usersMark;
        panel.replaceChildren();
        renderTabs();
        if (tab === "news") { renderNews(); return; }
        renderAlertSwitch();
        if (list.length === 0) {
            const empty = document.createElement("p");
            empty.textContent = "لا توجد إضافات من المستخدمين الآخرين في آخر أسبوعين.";
            panel.append(empty);
        }
        list.forEach(item => {
            const row = document.createElement("a");
            row.href = item.url;
            row.className = item.at > seen ? "activity-panel__item is-new" : "activity-panel__item";
            const who = document.createElement("b");
            who.textContent = item.by;
            const what = document.createElement("span");
            what.textContent = item.text;
            const time = document.createElement("small");
            time.textContent = when(item.at);
            row.append(who, what, time);
            panel.append(row);
        });
    };
    // تنبيه الدخول على هذا الجهاز والبرنامج مغلق
    const canPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    let subscription = null;
    const worker = () => navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
    if (canPush) worker().then(item => item.pushManager.getSubscription()).then(item => { subscription = item; }).catch(() => { });
    const send = (method, body) => fetch("/api/activity/login-alerts", {
        method, headers: { "Content-Type": "application/json", "X-Login-Alerts": "1" }, body: JSON.stringify(body)
    }).then(response => { if (!response.ok) throw new Error(response.status); });
    const subscribe = async () => {
        if (await Notification.requestPermission() !== "granted") throw new Error("denied");
        const { key } = await fetch("/api/activity/login-alerts").then(response => response.json());
        const bytes = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), letter => letter.charCodeAt(0));
        const manager = (await worker()).pushManager;
        // اشتراك قديم بمفتاح آخر يمنع الاشتراك الجديد
        await (await manager.getSubscription())?.unsubscribe();
        const made = await manager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
        const data = made.toJSON();
        await send("POST", { endpoint: data.endpoint, p256dh: data.keys.p256dh, auth: data.keys.auth });
        subscription = made;
    };
    const unsubscribe = async () => {
        await send("DELETE", { endpoint: subscription.endpoint });
        await subscription.unsubscribe();
        subscription = null;
    };
    const renderAlertSwitch = () => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "activity-news__more";
        button.textContent = subscription ? "إيقاف تنبيه الدخول على هذا الجهاز" : "فعّل تنبيه الدخول على هذا الجهاز";
        button.addEventListener("click", () => {
            if (!canPush) {
                button.textContent = "هذا المتصفح لا يدعم التنبيه. على iPhone ثبّت البرنامج على الشاشة الرئيسية أولًا.";
                return;
            }
            button.disabled = true;
            (subscription ? unsubscribe() : subscribe())
                .then(() => render())
                .catch(error => {
                    button.disabled = false;
                    button.textContent = error.message === "denied"
                        ? "الإشعارات ممنوعة لهذا الموقع: اسمح بها من إعدادات المتصفح"
                        : "تعذر التنفيذ، حاول مرة أخرى";
                });
        });
        panel.append(button);
    };
    // رسالة صغيرة عند دخول مستخدم والبرنامج مفتوح
    const toastKey = "activity-login-toast";
    const toastLogins = () => {
        let last;
        try { last = localStorage.getItem(toastKey); } catch { return; }
        const logins = list.filter(item => item.login);
        if (!logins.length) return;
        try { localStorage.setItem(toastKey, logins[0].at); } catch { return; }
        // أول مرة على هذا الجهاز: لا تُعرض دخولات قديمة
        if (!last) return;
        logins.filter(item => item.at > last).slice(0, 3).forEach((item, index) => {
            const toast = document.createElement("a");
            toast.href = item.url;
            toast.className = "activity-toast";
            toast.setAttribute("role", "status");
            toast.style.cssText = `position:fixed;left:16px;bottom:${16 + index * 76}px;z-index:2000;max-width:min(340px,calc(100vw - 32px));padding:12px 16px;border-radius:12px;background:#1f2a44;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.25);text-decoration:none`;
            const who = document.createElement("b");
            who.textContent = `🔔 ${item.by}`;
            const what = document.createElement("div");
            what.textContent = item.text;
            toast.append(who, what);
            document.body.append(toast);
            setTimeout(() => toast.remove(), 12000);
        });
    };
    const close = () => {
        panel.hidden = true;
        buttons.forEach(button => button.setAttribute("aria-expanded", "false"));
        opener = null;
    };
    const toggle = button => {
        if (!panel.hidden && opener === button) { close(); return; }
        // تفتح دائمًا على إضافات المستخدمين كما كانت
        tab = "users";
        newsMark = null;
        usersMark = readSeen();
        render();
        // القائمة تنفتح بجوار القائمة الجانبية من جهة الصفحة، وعلى الموبايل تحت الجرس
        const box = button.getBoundingClientRect();
        const side = button.closest(".right-sidebar")?.getBoundingClientRect();
        const room = side ? side.left : 0;
        panel.style.left = "auto";
        if (room > 300) {
            panel.style.top = `${Math.round(Math.max(8, box.top))}px`;
            panel.style.right = `${Math.round(window.innerWidth - room + 8)}px`;
        } else {
            panel.style.top = `${Math.round(box.bottom + 8)}px`;
            panel.style.right = "12px";
        }
        panel.hidden = false;
        opener = button;
        buttons.forEach(item => item.setAttribute("aria-expanded", item === button ? "true" : "false"));
        panel.scrollTop = 0;
        if (list.length) writeSeen(list[0].at);
        refreshBadge();
        if (!news) loadNews(false);
    };
    const build = () => {
        searches.forEach(search => {
            const row = document.createElement("div");
            row.className = "activity-search-row";
            search.before(row);
            const button = document.createElement("button");
            button.type = "button";
            button.className = "activity-bell activity-bell--side";
            button.setAttribute("aria-expanded", "false");
            button.title = "الإشعارات: ما أضافه المستخدمون، والجديد في البرنامج";
            const icon = document.createElement("i");
            icon.className = "bi bi-bell-fill";
            icon.setAttribute("aria-hidden", "true");
            const badge = document.createElement("span");
            badge.className = "activity-bell__badge";
            badge.hidden = true;
            button.append(icon, badge);
            row.append(search, button);
            button.addEventListener("click", event => { event.stopPropagation(); toggle(button); });
            buttons.push(button);
            badges.push(badge);
        });
        // زر القائمة في الموبايل يحمل العدد نفسه
        const menu = document.querySelector(".topbar__menu");
        if (menu) {
            const badge = document.createElement("span");
            badge.className = "activity-bell__badge activity-bell__badge--menu";
            badge.hidden = true;
            menu.classList.add("activity-bell");
            menu.append(badge);
            badges.push(badge);
        }
        panel = document.createElement("div");
        panel.className = "activity-panel";
        panel.hidden = true;
        document.body.append(panel);
        panel.addEventListener("click", event => event.stopPropagation());
        document.addEventListener("click", close);
        document.addEventListener("keydown", event => { if (event.key === "Escape") close(); });
    };
    const load = () => fetch("/api/activity/recent", { headers: { Accept: "application/json" } })
        .then(response => response.ok ? response.json() : null)
        .then(items => {
            if (!items) return;
            list = items;
            if (!panel) build();
            refreshBadge();
            toastLogins();
        })
        .catch(() => { /* الجرس إضافي: البرنامج يعمل بدونه */ });
    load();
    setInterval(() => { if (!document.hidden) load(); }, 45000);
})();

// صفحات الأسرة: زر ثابت يفتح «إضافة أسرة» مباشرة
(() => {
    const path = location.pathname.toLowerCase();
    if (!/^\/families(\/|$)/.test(path) || path.startsWith("/families/create")) return;
    const link = document.createElement("a");
    link.href = "/Families/Create";
    link.className = "family-add-fab";
    const icon = document.createElement("i");
    icon.className = "bi bi-house-add-fill";
    icon.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.textContent = "أسرة جديدة";
    link.append(icon, text);
    document.body.append(link);
})();

// صفحة بيانات الأسرة: «إضافة مناسبة». المناسبات تُكتب في الاستمارة وتُحفظ بعد حفظ الأسرة مباشرة في ملفها
(() => {
    const queueKey = "family-events", savingKey = "family-events-saving";
    const load = () => { try { return JSON.parse(sessionStorage.getItem(queueKey)) || []; } catch { return []; } };
    const store = list => { try { sessionStorage.setItem(queueKey, JSON.stringify(list)); } catch { /* تبقى في الصفحة فقط */ } };
    const mark = value => { try { if (value) sessionStorage.setItem(savingKey, value); else sessionStorage.removeItem(savingKey); } catch { /* لا شيء */ } };
    const marked = () => { try { return Number(sessionStorage.getItem(savingKey)) || 0; } catch { return 0; } };
    const clear = () => { store([]); mark(0); };
    const eventUrl = id => `/MemberEvents/Create?familyId=${id}&returnUrl=${encodeURIComponent(`/Families/Profile/${id}`)}`;
    const path = location.pathname.toLowerCase();

    // بعد الحفظ: الأسرة صارت لها صفحة، فتُرسل مناسباتها عبر نموذج المناسبة المعتاد
    const saved = path.match(/^\/families\/profile\/(\d+)/);
    if (saved) {
        const justSaved = Date.now() - marked() < 120000 && document.referrer.toLowerCase().includes("/families/create");
        const list = justSaved ? load() : [];
        mark(0);
        if (!list.length) return;
        clear();
        (async () => {
            const failed = [];
            for (const item of list) {
                try {
                    const page = await (await fetch(eventUrl(saved[1]))).text();
                    const form = [...new DOMParser().parseFromString(page, "text/html").forms].find(entry => entry.querySelector('[name="EventType"]'));
                    const data = new FormData(form);
                    const owner = [...form.querySelector('[name="MemberId"]').options].find(option => option.textContent.trim() === item.person);
                    data.set("EventType", item.type);
                    data.set("MemberId", owner ? owner.value : "");
                    data.set("Title", item.person ? item.title : `${item.kind} — ${document.title.split(" - ")[0].replace("ملف ", "")}`);
                    data.set("EventDate", item.date);
                    data.set("Recurrence", item.recurrence);
                    data.set("Notes", item.notes);
                    const response = await fetch(form.getAttribute("action"), { method: "POST", body: new URLSearchParams(data) });
                    if (!response.ok || response.url.includes("/MemberEvents/")) failed.push(item.title);
                } catch { failed.push(item.title); }
            }
            if (!failed.length) { location.reload(); return; }
            const alert = document.createElement("div");
            alert.className = "ui-flash ui-flash--danger";
            alert.setAttribute("role", "alert");
            alert.textContent = `حُفظت الأسرة، لكن لم تُحفظ هذه المناسبات: ${failed.join("، ")}. أضفها من «مناسبات الأسرة».`;
            (document.querySelector(".ui-page") || document.querySelector("main") || document.body).prepend(alert);
        })();
        return;
    }

    const save = document.querySelector(".fb-top .fb-save");
    if (!save) return;
    const actions = document.createElement("div");
    actions.className = "fb-top__actions";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ui-btn fb-add-event";
    const icon = document.createElement("i");
    icon.className = "bi bi-calendar-heart";
    icon.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    button.append(icon, " ", label);
    save.replaceWith(actions);
    actions.append(button, save);

    const existing = path.match(/^\/families\/addmembers\/(\d+)/);
    if (existing) {
        label.textContent = "إضافة مناسبة";
        button.addEventListener("click", () => { location.href = eventUrl(existing[1]); });
        return;
    }

    // الصفحة بعد ملاحظات الحفظ تحتفظ بالمناسبات، والصفحة الجديدة تبدأ فارغة
    if (!document.querySelector(".fb-errors")) store([]);
    mark(0);
    // عيد الميلاد يُنشأ تلقائيًا من الرقم القومي عند حفظ الأسرة، فلا يُختار هنا
    const types = [[1, "عيد زواج"], [2, "معمودية"], [3, "الميرون"], [4, "أول اعتراف"], [5, "أول تناول"], [6, "سيامة أغنسطس"], [7, "سيامة أبسالتس"],
        [8, "سيامة قارئ"], [9, "سيامة شماس"], [10, "سيامة كاهن"], [11, "سيامة قمص"], [12, "بدء الخدمة"], [14, "نياحة"], [13, "مناسبة أخرى"]];
    const yearly = [1, 14];
    const make = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    };
    const labelled = (text, control) => {
        const box = make("label", "fb-events__field");
        box.append(make("span", "", text), control);
        return box;
    };
    const fill = (select, items) => {
        select.replaceChildren(...items.map(([value, text]) => {
            const option = make("option", "", text);
            option.value = value;
            return option;
        }));
    };

    const panel = make("section", "ui-card fb-events");
    panel.hidden = true;
    panel.append(make("strong", "fb-events__title", "مناسبات الأسرة"), make("small", "fb-events__hint", "تُحفظ مع الأسرة عند الضغط على «حفظ الأسرة»."));
    const grid = make("div", "fb-events__grid");
    const type = make("select", "form-select"), person = make("select", "form-select"), date = make("input", "form-control"),
        recurrence = make("select", "form-select"), notes = make("input", "form-control");
    fill(type, types);
    fill(recurrence, [["0", "لا يتكرر"], ["1", "سنوي"], ["2", "شهري"], ["3", "أسبوعي"]]);
    date.type = "date";
    recurrence.value = "1";
    notes.placeholder = "اختياري";
    type.addEventListener("change", () => { recurrence.value = yearly.includes(Number(type.value)) ? "1" : "0"; });
    const add = make("button", "ui-btn", "أضف المناسبة");
    add.type = "button";
    grid.append(labelled("نوع المناسبة", type), labelled("صاحب المناسبة", person), labelled("التاريخ", date), labelled("التكرار", recurrence), labelled("ملاحظات", notes), add);
    const rows = make("ul", "fb-events__list");
    panel.append(grid, rows);
    save.closest(".fb-top").after(panel);

    const people = () => [...document.querySelectorAll("[data-slot]")]
        .map(pane => (pane.querySelector('[name$="].FullName"]')?.value || "").trim()).filter(Boolean);
    const draw = () => {
        const list = load();
        label.textContent = list.length ? `إضافة مناسبة (${list.length})` : "إضافة مناسبة";
        rows.replaceChildren(...list.map((item, index) => {
            const row = make("li", "", `${item.title} — ${item.date}`);
            const remove = make("button", "fb-events__remove", "حذف");
            remove.type = "button";
            remove.addEventListener("click", () => { const next = load(); next.splice(index, 1); store(next); draw(); });
            row.append(remove);
            return row;
        }));
    };
    button.addEventListener("click", () => {
        fill(person, [["", "الأسرة كلها (مناسبة عامة)"], ...people().map(name => [name, name])]);
        panel.hidden = !panel.hidden;
    });
    add.addEventListener("click", () => {
        if (!date.value) { date.focus(); return; }
        const kind = types.find(([value]) => value === Number(type.value))[1];
        const owner = person.value || `أسرة ${people()[0] || ""}`.trim();
        store([...load(), { kind, type: type.value, person: person.value, date: date.value, recurrence: recurrence.value, notes: notes.value.trim(), title: `${kind} — ${owner}` }]);
        date.value = notes.value = "";
        draw();
    });
    // يعمل بعد فحص الاستمارة: الحفظ الموقوف بملاحظات لا يُحتسب
    document.addEventListener("submit", event => {
        if (event.target === save.form && !event.defaultPrevented && load().length) mark(Date.now());
    });
    draw();
})();

// الحضانة: صورة الطفل في نموذج التسجيل وملفه. تُصغَّر في المتصفح، وصورة الطفل الجديد تُرفع بعد حفظ بياناته
(() => {
    const path = location.pathname.toLowerCase();
    if (!path.startsWith("/nursery")) return;
    const key = "nursery-new-photo";
    const url = id => `/api/activity/nursery-photo/${id}`;
    const read = () => { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } };
    const write = value => { try { if (value) sessionStorage.setItem(key, JSON.stringify(value)); else sessionStorage.removeItem(key); } catch { /* تُضاف الصورة من ملف الطفل */ } };
    const send = (id, blob, method = "POST") => fetch(url(id), { method, headers: { "X-Nursery-Photo": "1", "Content-Type": "image/jpeg" }, body: blob });

    const shrink = file => new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => {
            const scale = Math.min(1, 800 / Math.max(image.width, image.height));
            const canvas = document.createElement("canvas");
            canvas.width = Math.round(image.width * scale);
            canvas.height = Math.round(image.height * scale);
            canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(image.src);
            resolve(canvas.toDataURL("image/jpeg", .85));
        };
        image.onerror = reject;
        image.src = URL.createObjectURL(file);
    });
    const toBlob = async data => (await fetch(data)).blob();

    // بعد الحفظ: يُعرف الطفل الجديد من صفحة ملفه، أو من أحدث رابط باسمه في القائمة
    const pending = read();
    const form = document.querySelector("form.nursery-child-form");
    const onChild = path.match(/^\/nursery\/child\/(\d+)/);
    const saved = onChild ? onChild[1] : [...document.querySelectorAll('a[href^="/Nursery/Child/"]')]
        .filter(link => pending && link.textContent.includes(pending.name))
        .map(link => Number(link.getAttribute("href").split("/").pop())).sort((a, b) => b - a)[0];
    const fresh = pending && Date.now() - pending.at < 120000 && document.referrer.toLowerCase().includes("/nursery");
    if (pending) write(null);
    const uploaded = fresh && saved
        ? toBlob(pending.data).then(blob => send(saved, blob)).catch(() => null)
        : Promise.resolve(null);

    if (!form) return;
    const id = form.querySelector('[name="id"]')?.value;
    const childId = onChild && id && id !== "0" ? id : "";
    const box = document.createElement("div");
    box.className = "nursery-photo";
    const preview = document.createElement("img");
    preview.alt = "صورة الطفل";
    preview.hidden = true;
    const empty = document.createElement("i");
    empty.className = "bi bi-person-bounding-box";
    empty.setAttribute("aria-hidden", "true");
    const pick = document.createElement("label");
    pick.className = "ui-btn ui-btn--ghost";
    pick.textContent = "صورة الطفل";
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.hidden = true;
    pick.append(input);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "nursery-photo__remove";
    remove.textContent = "حذف الصورة";
    remove.hidden = true;
    const status = document.createElement("small");
    box.append(preview, empty, pick, remove, status);
    form.prepend(box);

    // في ملف الطفل تظهر الصورة أيضًا بجوار اسمه
    const heading = childId ? document.querySelector("h1") : null;
    const avatar = document.createElement("img");
    avatar.className = "nursery-photo__head";
    avatar.alt = "صورة الطفل";
    avatar.hidden = true;
    heading?.parentElement.prepend(avatar);
    const show = source => {
        preview.src = source;
        preview.hidden = !source;
        avatar.src = source;
        avatar.hidden = !source;
        empty.hidden = !!source;
        remove.hidden = !source;
    };
    let chosen = "";
    if (childId) {
        uploaded.finally(() => {
            preview.onerror = () => show("");
            show(`${url(childId)}?t=${Date.now()}`);
        });
    }
    input.addEventListener("change", async () => {
        const file = input.files[0];
        if (!file) return;
        status.textContent = "";
        try {
            chosen = await shrink(file);
            show(chosen);
            if (childId) {
                const response = await send(childId, await toBlob(chosen));
                status.textContent = response.ok ? "حُفظت الصورة." : "تعذر حفظ الصورة.";
            }
        } catch { status.textContent = "تعذر قراءة الصورة، اختر صورة أخرى."; }
        input.value = "";
    });
    remove.addEventListener("click", async () => {
        chosen = "";
        show("");
        if (childId) await fetch(url(childId), { method: "DELETE", headers: { "X-Nursery-Photo": "1" } });
    });
    form.addEventListener("submit", () => {
        if (chosen && !childId) write({ name: form.querySelector('[name="name"]').value.trim(), data: chosen, at: Date.now() });
    });
})();

// الحضانة: الأطفال في جدول على مثال سجل الأسر، مع بحث بالاسم أو الهاتف
(() => {
    const list = document.querySelector(".nursery-children");
    if (!list || location.pathname.toLowerCase().replace(/\/$/, "") !== "/nursery") return;
    const make = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    };
    const cell = (...content) => {
        const box = make("td");
        box.append(...content);
        return box;
    };
    const rows = [...list.querySelectorAll(".nursery-child")].map((card, index) => {
        const name = card.querySelector("strong").textContent.trim();
        const href = card.getAttribute("href");
        const id = href.split("/").pop();
        const [age, guardian = ""] = card.querySelector("small").textContent.split("· ولي الأمر:").map(item => item.trim());
        const phone = card.querySelector('small[dir="ltr"]')?.textContent.trim() || "";
        const health = card.querySelector(".nursery-health")?.textContent.trim() || "";
        const group = card.querySelector(".workshop-chip")?.textContent.trim() || "—";

        const avatar = make("span", "ui-avatar", name[0]);
        avatar.setAttribute("aria-hidden", "true");
        const photo = make("img", "nursery-table__photo");
        photo.alt = "";
        photo.loading = "lazy";
        photo.src = `/api/activity/nursery-photo/${id}`;
        photo.addEventListener("load", () => avatar.replaceChildren(photo));
        const link = make("a", "", name);
        link.href = href;
        const text = make("span", "ui-person__text");
        text.append(link);
        if (health) text.append(make("small", "nursery-table__health", health));
        const person = make("div", "ui-person");
        person.append(avatar, text);

        const phoneLink = phone ? make("a", "", phone) : document.createTextNode("—");
        if (phone) { phoneLink.href = `tel:${phone}`; phoneLink.dir = "ltr"; }
        const open = make("a", "ui-btn ui-btn--ghost nursery-table__open", "فتح الملف");
        open.href = href;

        const row = make("tr");
        row.append(cell(make("span", "", String(index + 1))), cell(person), cell(guardian || "—"), cell(age), cell(make("span", "workshop-chip", group)), cell(phoneLink), cell(open));
        row.lastChild.className = "no-print";
        row.dataset.search = `${name} ${guardian} ${phone}`;
        return row;
    });

    const table = make("table", "ui-table members-table nursery-table");
    const head = make("tr");
    ["م", "الطفل", "ولي الأمر", "السن", "الفصل", "الهاتف", "الإجراءات"].forEach((title, index) => {
        head.append(make("th", index === 6 ? "no-print" : "", title));
    });
    const thead = make("thead"), tbody = make("tbody");
    thead.append(head);
    tbody.append(...rows);
    table.append(thead, tbody);
    const wrap = make("div", "table-responsive");
    wrap.append(table);

    const bar = make("div", "nursery-table__bar no-print");
    const search = make("input", "form-control");
    search.type = "search";
    search.placeholder = "ابحث باسم الطفل أو ولي الأمر أو الهاتف";
    const count = make("small", "", `${rows.length} طفل`);
    bar.append(search, count);
    search.addEventListener("input", () => {
        const value = search.value.trim();
        let shown = 0;
        rows.forEach(row => {
            row.hidden = !!value && !row.dataset.search.includes(value);
            if (!row.hidden) shown++;
        });
        count.textContent = `${shown} طفل`;
    });
    list.replaceWith(bar, wrap);
})();

// الحضانة: زر «حفظ الملف» في نموذج طفل جديد، ثم رسالة تأكيد والرجوع إلى النموذج لتسجيل طفل آخر
(() => {
    if (location.pathname.toLowerCase().replace(/\/$/, "") !== "/nursery") return;
    const form = document.querySelector("form.nursery-child-form");
    if (!form) return;
    // النموذج مطوي أعلى الجدول: يُفتح من رابط #new-child، أو إن كانت فيه بيانات مستعادة من المسودة
    const panel = form.closest("details#new-child");
    const reveal = () => setTimeout(() => {
        const typed = ["name", "childNationalId", "guardianName", "phone"].some(field => form.querySelector(`[name="${field}"]`)?.value.trim());
        if (panel && (typed || location.hash === "#new-child")) panel.open = true;
    }, 100);
    if (document.readyState === "complete") reveal(); else window.addEventListener("load", reveal);
    const key = "nursery-child-saved";
    const button = form.querySelector('button[type="submit"]');
    if (button) {
        const icon = document.createElement("i");
        icon.className = "bi bi-check2-circle";
        icon.setAttribute("aria-hidden", "true");
        button.replaceChildren(icon, " حفظ الملف");
    }
    form.addEventListener("submit", () => {
        try { sessionStorage.setItem(key, JSON.stringify({ name: form.querySelector('[name="name"]').value.trim(), at: Date.now() })); } catch { /* يبقى الحفظ كالمعتاد */ }
    });
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(key)); sessionStorage.removeItem(key); } catch { /* لا رسالة */ }
    if (!saved || Date.now() - saved.at > 60000 || !saved.name) return;
    const known = [...document.querySelectorAll('a[href^="/Nursery/Child/"]')].some(link => link.textContent.includes(saved.name));
    if (!known) return;
    const notice = document.createElement("div");
    notice.className = "nursery-saved";
    notice.setAttribute("role", "status");
    notice.textContent = `تم حفظ ملف الطفل: ${saved.name}`;
    document.body.append(notice);
    setTimeout(() => notice.remove(), 8000);
    // ورسالة ثابتة فوق نموذج الطفل الجديد تبقى حتى تبدأ الكتابة
    const inline = document.createElement("div");
    inline.className = "nursery-saved-inline";
    inline.setAttribute("role", "status");
    inline.textContent = `✓ تم الحفظ: ${saved.name}. يمكنك تسجيل طفل آخر الآن.`;
    form.before(inline);
    form.addEventListener("input", () => inline.remove(), { once: true });
    // بعد اكتمال رسم الصفحة والجدول، وإلا يرجع المتصفح لموضعه السابق
    const jump = () => setTimeout(() => {
        if (panel) panel.open = true;
        form.closest("#new-child")?.scrollIntoView({ block: "start" });
        form.querySelector('[name="name"]')?.focus({ preventScroll: true });
    }, 250);
    if (document.readyState === "complete") jump(); else window.addEventListener("load", jump);
})();

// ملف الخادم: إضافة مناسبة له من بطاقة «مناسباته القادمة»
(() => {
    if (location.pathname.toLowerCase() !== "/servants/profile") return;
    const memberId = Number(new URLSearchParams(location.search).get("memberId"));
    const card = document.querySelector('[aria-labelledby="spOccasionsTitle"]');
    if (!memberId || !card) return;
    const url = "/api/activity/servant-event";
    const make = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    };
    const fill = (select, items) => select.append(...items.map(([value, text]) => {
        const option = make("option", "", text);
        option.value = value;
        return option;
    }));
    const labelled = (text, control) => {
        const box = make("label", "fb-events__field");
        box.append(make("span", "", text), control);
        return box;
    };
    fetch(url).then(response => {
        if (!response.ok) return;
        const types = [[1, "عيد زواج"], [2, "معمودية"], [3, "الميرون"], [4, "أول اعتراف"], [5, "أول تناول"], [6, "سيامة أغنسطس"], [7, "سيامة أبسالتس"], [8, "سيامة قارئ"],
            [9, "سيامة شماس"], [10, "سيامة كاهن"], [11, "سيامة قمص"], [12, "بدء الخدمة"], [14, "نياحة"], [13, "مناسبة أخرى"], [0, "عيد ميلاد"]];
        const open = make("button", "ui-btn ui-btn--ghost servant-event__open", "إضافة مناسبة");
        open.type = "button";
        card.querySelector(".sp-card__head").append(open);
        const panel = make("div", "fb-events__grid servant-event");
        panel.hidden = true;
        const type = make("select", "form-select"), date = make("input", "form-control"), recurrence = make("select", "form-select"), notes = make("input", "form-control");
        fill(type, types);
        fill(recurrence, [["1", "سنوي"], ["0", "لا يتكرر"], ["2", "شهري"], ["3", "أسبوعي"]]);
        date.type = "date";
        notes.placeholder = "اختياري";
        const save = make("button", "ui-btn", "حفظ المناسبة");
        save.type = "button";
        const status = make("small", "servant-event__status");
        panel.append(labelled("نوع المناسبة", type), labelled("التاريخ", date), labelled("التكرار", recurrence), labelled("ملاحظات", notes), save, status);
        card.querySelector(".sp-card__head").after(panel);
        open.addEventListener("click", () => { panel.hidden = !panel.hidden; });
        save.addEventListener("click", async () => {
            if (!date.value) { date.focus(); return; }
            const name = (document.querySelector("h1")?.textContent || "").trim();
            const kind = type.selectedOptions[0].textContent;
            save.disabled = true;
            status.textContent = "";
            try {
                const result = await fetch(url, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "X-Servant-Event": "1" },
                    body: JSON.stringify({ memberId, type: Number(type.value), title: `${kind} — ${name}`, date: date.value, recurrence: Number(recurrence.value), notes: notes.value })
                });
                if (result.ok) { location.reload(); return; }
                status.textContent = "تعذر حفظ المناسبة، راجع البيانات وحاول مرة أخرى.";
            } catch { status.textContent = "تعذر الاتصال، حاول مرة أخرى."; }
            save.disabled = false;
        });
    }).catch(() => { /* الزر إضافي */ });
})();

// سجل الخدام: زر «المناسبات» بجوار «عرض الكل» يفتح مناسبات الخدام
(() => {
    const all = document.querySelector(".servants-title__all");
    if (!all) return;
    const link = document.createElement("a");
    link.className = "ui-btn ui-btn--ghost no-print";
    link.href = "/MemberEvents?servants=true&period=upcoming";
    link.title = "مناسبات الخدام القادمة";
    const icon = document.createElement("i");
    icon.className = "bi bi-calendar-heart";
    icon.setAttribute("aria-hidden", "true");
    link.append(icon, " المناسبات");
    all.before(link);
})();

// سجل الخدام: عدد مناسبات الخدام القادمة على زر «المناسبات»، من تبويبات صفحة المناسبات نفسها
(() => {
    const link = document.querySelector('a[href^="/MemberEvents?servants=true&period=upcoming"]');
    if (!link) return;
    fetch(link.href)
        .then(response => response.ok ? response.text() : "")
        .then(html => {
            const tab = new DOMParser().parseFromString(html, "text/html").querySelector('a[href*="period=upcoming"][href*="servants=true"]');
            const count = tab?.textContent.match(/\d+/)?.[0];
            if (!count) return;
            const badge = document.createElement("span");
            badge.className = "servants-events__count";
            badge.textContent = count;
            link.append(" ", badge);
            link.title = `${count} مناسبة قادمة للخدام`;
        })
        .catch(() => { /* الزر يعمل بدون العدد */ });
})();

// الصيدلية: «حسابات الصيدلية» لكل أسر الكنيسة، منفصلة عن علاج إخوة الرب. بحث في الأسر، روشتة، وحساب كل صيدلية في الشهر
(() => {
    if (location.pathname.toLowerCase().replace(/\/$/, "") !== "/pharmacy") return;
    const page = document.querySelector(".ui-page");
    // تحت إطار إخوة الرب (الشريط والبحث) إن وُجد، وإلا تحت التبويبات
    const anchor = document.querySelector(".bro-search") || document.querySelector(".fin-nav") || page?.querySelector("header");
    if (!page || !anchor) return;
    const api = "/api/activity/pharmacy-accounts";
    const make = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const field = (label, control) => {
        const box = make("label", "pha-field");
        box.append(make("span", "", label), control);
        return box;
    };
    const money = value => Number(value || 0).toLocaleString("ar-EG", { maximumFractionDigits: 2 });
    const toast = text => {
        const notice = make("div", "nursery-saved", text);
        notice.setAttribute("role", "status");
        document.body.append(notice);
        setTimeout(() => notice.remove(), 5000);
    };
    const send = (path, method, body) => fetch(`${api}${path}`, {
        method, headers: { "Content-Type": "application/json", "X-Pharmacy-Account": "1" }, body: body ? JSON.stringify(body) : undefined
    });

    fetch(api).then(response => {
        if (!response.ok) return;
        const today = new Date();
        let year = today.getFullYear(), month = today.getMonth() + 1, families = [], chosen = null;

        const section = make("section", "ui-card pha");
        const head = make("div", "pha__head");
        const title = make("h2", "pha__title", "حسابات الصيدلية — كل أسر الكنيسة");
        const note = make("small", "pha__note", "منفصلة عن علاج إخوة الرب، ولا تُفتح بها ملفات هناك.");
        const nav = make("div", "pha__month");
        const prev = make("button", "ui-btn ui-btn--ghost", "‹ السابق"), next = make("button", "ui-btn ui-btn--ghost", "التالي ›"), label = make("strong");
        prev.type = next.type = "button";
        nav.append(prev, label, next);
        head.append(title, note, nav);

        const strip = make("div", "pha__strip");
        const form = make("form", "pha__form");
        const search = make("input", "form-control");
        search.type = "search";
        search.autocomplete = "off";
        search.placeholder = "ابحث باسم الأسرة أو كودها";
        const list = make("ul", "med-family__list");
        list.hidden = true;
        const familyBox = make("div", "med-family");
        familyBox.append(search, list);
        const member = make("select", "form-select");
        const patient = make("input", "form-control");
        patient.placeholder = "إن لم يكن من أفراد الأسرة";
        const date = make("input", "form-control");
        date.type = "date";
        date.value = today.toISOString().slice(0, 10);
        const pharmacy = make("input", "form-control");
        pharmacy.setAttribute("list", "phaPharmacies");
        pharmacy.placeholder = "اسم الصيدلية";
        const pharmacies = make("datalist");
        pharmacies.id = "phaPharmacies";
        const invoice = make("input", "form-control");
        invoice.placeholder = "اختياري";
        const items = make("input", "form-control");
        items.placeholder = "الأدوية (اختياري)";
        const amount = make("input", "form-control");
        amount.type = "number";
        amount.min = "0";
        amount.step = "0.01";
        const save = make("button", "ui-btn", "حفظ الروشتة");
        save.type = "submit";
        const status = make("small", "med-family__status");
        const cancelEdit = make("button", "ui-btn ui-btn--ghost", "إلغاء التعديل");
        cancelEdit.type = "button";
        cancelEdit.hidden = true;
        const patientField = field("اسم المريض", patient);
        const memberField = field("لمن الروشتة؟", member);
        form.append(field("الأسرة أو الاسم", familyBox), memberField, patientField, field("التاريخ", date), field("الصيدلية", pharmacy),
            field("رقم الفاتورة", invoice), field("الأدوية", items), field("المبلغ", amount), save, cancelEdit, status, pharmacies);

        const tableWrap = make("div", "table-responsive");
        section.append(head, strip, form, tableWrap);
        anchor.after(section);

        const resetMembers = () => {
            member.replaceChildren(new Option("الأسرة كلها", ""));
            memberField.hidden = false;
            patientField.hidden = false;
        };
        // اسم غير مسجل في البرنامج: الروشتة باسمه فقط، بلا أسرة ولا أفراد
        const chooseOutsider = name => {
            chosen = { outsider: true, name };
            search.value = name;
            list.hidden = true;
            status.textContent = "";
            resetMembers();
            memberField.hidden = patientField.hidden = true;
            pharmacy.focus();
        };
        resetMembers();
        member.addEventListener("change", () => { patientField.hidden = member.value !== ""; });

        const choose = async item => {
            chosen = item;
            search.value = item.name;
            list.hidden = true;
            status.textContent = "";
            resetMembers();
            try {
                const people = await (await fetch(`${api}/members?familyId=${item.familyId}`)).json();
                people.forEach(person => member.append(new Option(person.name, person.id)));
            } catch { /* يُكتب اسم المريض يدويًا */ }
            pharmacy.focus();
        };
        // تعديل روشتة: يملأ النموذج بها، والحفظ يعدّلها بدل إضافة جديدة
        let editingId = null;
        const endEdit = () => {
            editingId = null;
            save.textContent = "حفظ الروشتة";
            cancelEdit.hidden = true;
        };
        const startEdit = async entry => {
            editingId = entry.id;
            if (entry.familyId) {
                await choose({ familyId: entry.familyId, name: entry.family, code: entry.code });
                member.value = entry.memberId ? String(entry.memberId) : "";
                patientField.hidden = member.value !== "";
                patient.value = entry.memberId ? "" : (entry.patientName || "");
            } else {
                chooseOutsider(entry.patient);
            }
            date.value = entry.date;
            pharmacy.value = entry.pharmacy || "";
            invoice.value = entry.invoice || "";
            items.value = entry.items || "";
            amount.value = entry.amount;
            save.textContent = "حفظ التعديل";
            cancelEdit.hidden = false;
            form.scrollIntoView({ block: "center", behavior: "smooth" });
            amount.focus();
        };
        cancelEdit.addEventListener("click", () => {
            endEdit();
            amount.value = invoice.value = items.value = patient.value = "";
            chosen = null;
            search.value = "";
            resetMembers();
        });
        const draw = () => {
            const text = search.value.trim();
            chosen = chosen && chosen.name === text ? chosen : null;
            const found = families.filter(item => !text || item.name.includes(text) || (item.code || "").includes(text)).slice(0, 30);
            list.replaceChildren(...found.map(item => {
                const row = make("li");
                const button = make("button", "", item.name);
                button.type = "button";
                if (item.code) button.append(make("small", "", item.code));
                button.addEventListener("click", () => choose(item));
                row.append(button);
                return row;
            }));
            if (!found.length) list.append(make("li", "med-family__empty", "لا توجد أسرة بهذا الاسم."));
            if (text) {
                const row = make("li");
                const button = make("button", "med-family__outsider");
                button.type = "button";
                button.append(make("span", "", `＋ «${text}»`), make("small", "", "اسم غير مسجل بالبرنامج"));
                button.addEventListener("click", () => chooseOutsider(text));
                row.append(button);
                list.append(row);
            }
            list.hidden = false;
        };
        search.addEventListener("input", draw);
        search.addEventListener("focus", draw);
        document.addEventListener("click", event => { if (!familyBox.contains(event.target)) list.hidden = true; });

        const load = async () => {
            label.textContent = new Date(year, month - 1, 1).toLocaleDateString("ar-EG", { month: "long", year: "numeric" });
            const data = await (await fetch(`${api}?year=${year}&month=${month}`)).json();
            pharmacies.replaceChildren(...data.pharmacies.map(name => new Option(name)));
            const total = data.entries.reduce((sum, entry) => sum + entry.amount, 0);
            const paid = data.entries.filter(entry => entry.paid).reduce((sum, entry) => sum + entry.amount, 0);
            strip.replaceChildren(...[["روشتات الشهر", data.entries.length], ["علاج الشهر", money(total)], ["سُدِّد للصيدليات", money(paid)],
                ["لم يُسدَّد من الشهر", money(total - paid)], ["المتأخر من كل الشهور", money(data.unpaidAll)]].map(([name, value]) => {
                const card = make("div", "pha__stat");
                card.append(make("small", "", name), make("b", "", String(value)));
                return card;
            }));
            if (!data.entries.length) { tableWrap.replaceChildren(make("p", "pha__empty", "لا توجد روشتات مسجلة في هذا الشهر.")); return; }
            const table = make("table", "ui-table pha__table");
            const header = make("tr");
            ["التاريخ", "الأسرة", "المريض", "الصيدلية", "الفاتورة", "الأدوية", "المبلغ", "سُدِّد", ""].forEach(name => header.append(make("th", "", name)));
            const thead = make("thead"), tbody = make("tbody");
            thead.append(header);
            data.entries.forEach(entry => {
                const row = make("tr");
                const paidBox = make("input", "form-check-input");
                paidBox.type = "checkbox";
                paidBox.checked = entry.paid;
                paidBox.title = "سُدِّد للصيدلية";
                paidBox.addEventListener("change", async () => {
                    const result = await send("/pay", "POST", { id: entry.id, paid: paidBox.checked });
                    if (result.ok) load(); else paidBox.checked = !paidBox.checked;
                });
                // تعديل، وعلامة «تحتاج مراجعة» (مثل حساب السيارات)
                const editButton = make("button", "pha__action", "تعديل");
                editButton.type = "button";
                editButton.addEventListener("click", () => startEdit(entry));
                const reviewButton = make("button", `pha__action pha__review${entry.review ? " is-on" : ""}`, entry.review ? "⚑ رفع المراجعة" : "⚐ تحتاج مراجعة");
                reviewButton.type = "button";
                reviewButton.title = entry.review ? "تمت المراجعة: رفع العلامة" : "وضع علامة «تحتاج مراجعة»";
                reviewButton.addEventListener("click", async () => {
                    if ((await send("/review", "POST", { id: entry.id, paid: !entry.review })).ok) load();
                });
                if (entry.review) row.classList.add("pha__row--review");
                const remove = make("button", "pha__remove", "حذف");
                remove.type = "button";
                remove.addEventListener("click", async () => {
                    if (!confirm(`حذف روشتة ${entry.family} بمبلغ ${money(entry.amount)}؟`)) return;
                    if ((await send(`/${entry.id}`, "DELETE")).ok) { toast("✓ تم الحذف"); load(); }
                });
                const cells = [entry.date, `${entry.family}${entry.code ? ` · ${entry.code}` : ""}`, entry.patient, entry.pharmacy || "—", entry.invoice || "—", entry.items || "—", money(entry.amount)];
                cells.forEach(text => row.append(make("td", "", text)));
                // (2026-12-12) لمن يملك فتح الملفات (الإدارة): الأسرة والمريض روابط، و🔍 بطاقة المستفيد بكل إجراءاته
                if (document.body.dataset.personCard) {
                    const link = (cell, text, href) => {
                        const anchorLink = make("a", "fin-link", text);
                        anchorLink.href = href;
                        cell.replaceChildren(anchorLink);
                    };
                    if (entry.familyId && entry.family !== "—") link(row.children[1], cells[1], `/Families/Profile/${entry.familyId}`);
                    if (entry.memberId) link(row.children[2], entry.patient, `/Members/Details/${entry.memberId}`);
                    // «الأسرة كلها» ليست شخصًا فلا بطاقة لها
                    if ((entry.memberId || entry.patientName) && window.personCardButton) row.children[2].append(window.personCardButton(entry.memberId, entry.patient));
                }
                if (entry.review) row.children[2].append(make("span", "pha__review-tag", " ⚑ للمراجعة"));
                const paidCell = make("td"), removeCell = make("td", "no-print");
                paidCell.append(paidBox);
                removeCell.append(editButton, reviewButton, remove);
                row.append(paidCell, removeCell);
                tbody.append(row);
            });
            table.append(thead, tbody);
            tableWrap.replaceChildren(table);
        };
        prev.addEventListener("click", () => { month--; if (month < 1) { month = 12; year--; } load(); });
        next.addEventListener("click", () => { month++; if (month > 12) { month = 1; year++; } load(); });

        form.addEventListener("submit", async event => {
            event.preventDefault();
            status.textContent = "";
            // لم تُختر أسرة: الاسم المكتوب في البحث أو في «اسم المريض» يُسجَّل اسمًا غير مسجل بالبرنامج
            if (!chosen) {
                const typed = search.value.trim() || patient.value.trim();
                if (!typed) { status.textContent = "اختر الأسرة من نتائج البحث، أو اكتب اسم المريض إن لم يكن مسجلًا بالبرنامج."; search.focus(); return; }
                chosen = { outsider: true, name: typed };
            }
            if (!(Number(amount.value) > 0)) { status.textContent = "اكتب مبلغ الروشتة."; amount.focus(); return; }
            save.disabled = true;
            const result = await send("", "POST", {
                familyId: chosen.outsider ? 0 : chosen.familyId, memberId: !chosen.outsider && member.value ? Number(member.value) : null,
                patientName: chosen.outsider ? chosen.name : patient.value,
                date: date.value, pharmacy: pharmacy.value, invoiceNumber: invoice.value, items: items.value, amount: Number(amount.value),
                id: editingId
            }).catch(() => null);
            save.disabled = false;
            if (!result?.ok) { status.textContent = "تعذر حفظ الروشتة، راجع البيانات."; return; }
            toast(editingId ? "✓ تم حفظ التعديل" : "✓ تم حفظ الروشتة");
            endEdit();
            amount.value = invoice.value = items.value = patient.value = "";
            // الاسم غير المسجل لا يبقى للروشتة التالية
            if (chosen?.outsider) { chosen = null; search.value = ""; resetMembers(); }
            const saved = new Date(date.value);
            year = saved.getFullYear();
            month = saved.getMonth() + 1;
            load();
        });

        fetch("/api/activity/pharmacy-families").then(answer => answer.ok ? answer.json() : []).then(all => {
            families = all.filter(item => item.familyId);
            search.placeholder = `ابحث في ${families.length} أسرة بالاسم أو الكود، أو اكتب اسمًا غير مسجل`;
            // الدخول من زر «صيدلية» في ملف الأسرة: الأسرة مختارة
            const query = new URLSearchParams(location.search);
            const wanted = Number(query.get("familyId"));
            const preset = families.find(item => item.familyId === wanted);
            // ومعه الفرد إن فُتحت من خدماته هو
            if (preset) choose(preset).then(() => {
                const person = query.get("memberId");
                if (person && [...member.options].some(option => option.value === person)) {
                    member.value = person;
                    patientField.hidden = true;
                }
            });
        });
        load();
    }).catch(() => { /* القسم يظهر لمن له صلاحية الصيدلية فقط */ });
})();

// رسالة «تم الحفظ» بعد أي حفظ أو تعديل أو حذف من نموذج في البرنامج
(() => {
    const key = "form-saved";
    document.addEventListener("submit", event => {
        const form = event.target;
        if (event.defaultPrevented || !(form instanceof HTMLFormElement) || form.method.toLowerCase() !== "post" || form.target === "_blank") return;
        const action = (form.getAttribute("action") || location.pathname).toLowerCase();
        if (action.includes("/account/")) return;
        try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), removed: /delete|remove/.test(action) })); } catch { /* بدون رسالة */ }
    });
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(key)); } catch { /* لا شيء */ }
    const forget = () => { try { sessionStorage.removeItem(key); } catch { /* لا شيء */ } };
    if (!saved || Date.now() - saved.at > 60000 || document.querySelector(".nursery-saved")) { forget(); return; }
    // رجوع الصفحة بأخطاء يعني أن الحفظ لم يتم
    if (document.querySelector(".validation-summary-errors, .field-validation-error, .input-validation-error, .fb-errors, .ui-flash--danger, [data-save-failed]")) { forget(); return; }
    // بعض الصفحات تعيد تحميل نفسها بعد الحفظ: تبقى العلامة حتى تستقر الصفحة
    setTimeout(forget, 1500);
    const notice = document.createElement("div");
    notice.className = "nursery-saved";
    notice.setAttribute("role", "status");
    notice.textContent = saved.removed ? "✓ تم الحذف" : "✓ تم الحفظ";
    document.body.append(notice);
    setTimeout(() => notice.remove(), 5000);
})();

// تصدير أي صفحة: زر في رأس الصفحة فيه «Excel» (كل جداول الصفحة الظاهرة في ملف واحد) و«طباعة / PDF».
// يُضاف تلقائيًا لكل صفحة داخل البرنامج؛ ولا يُكرَّر Excel في صفحة لها زر تصدير خاص بها.
(() => {
    if (document.body.classList.contains("portal-body") || document.body.classList.contains("no-export") || location.pathname.toLowerCase().startsWith("/account")) return;
    const page = document.querySelector("main .ui-page, main .container-fluid, main");
    const header = page?.querySelector(".ui-page-header") || page?.querySelector("h1")?.parentElement;
    // data-no-export على عنصر يحيط برأس الصفحة: بلا زر تصدير (لوحة التحكم)
    if (!page || !header || header.closest("[data-no-export]") || header.querySelector(".page-export")) return;

    const visibleTables = () => [...page.querySelectorAll("table")].filter(table => table.offsetParent !== null && !table.closest(".no-print, .modal, [hidden]") && table.rows.length > 0);
    const hasOwnExcel = [...page.querySelectorAll("a, button")].some(item => /excel/i.test(item.textContent) && !item.closest(".page-export"));
    const title = (document.querySelector("h1")?.textContent || document.title || "صفحة").trim().replace(/\s+/g, " ");

    const box = document.createElement("div");
    box.className = "page-export no-print";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "ui-btn ui-btn--ghost page-export__toggle";
    toggle.innerHTML = '<i class="bi bi-box-arrow-up" aria-hidden="true"></i> تصدير';
    toggle.setAttribute("aria-haspopup", "true");
    toggle.setAttribute("aria-expanded", "false");
    const menu = document.createElement("div");
    menu.className = "page-export__menu";
    menu.hidden = true;
    const item = (icon, label, action) => {
        const button = document.createElement("button");
        button.type = "button";
        button.innerHTML = `<i class="bi ${icon}" aria-hidden="true"></i> ${label}`;
        button.addEventListener("click", () => { menu.hidden = true; toggle.setAttribute("aria-expanded", "false"); action(); });
        menu.append(button);
        return button;
    };

    // Excel: ملف CSV بترميز UTF-8 يفتحه Excel بالعربي؛ كل جدول بعنوانه، وتُحذف أعمدة الأزرار (no-print)
    const cellText = cell => {
        const copy = cell.cloneNode(true);
        copy.querySelectorAll(".no-print, button, .visually-hidden, script").forEach(node => node.remove());
        copy.querySelectorAll("input, select, textarea").forEach(control => {
            const value = control.type === "checkbox" ? (control.checked ? "✓" : "") : control.tagName === "SELECT" ? (control.selectedOptions[0]?.textContent || "") : control.value;
            control.replaceWith(document.createTextNode(value));
        });
        return copy.textContent.replace(/\s+/g, " ").trim();
    };
    const csv = value => /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
    const exportExcel = () => {
        const tables = visibleTables();
        if (!tables.length) return;
        const lines = [csv(title), csv("تاريخ التصدير: " + new Date().toLocaleDateString("ar-EG")), ""];
        tables.forEach((table, index) => {
            const section = table.closest("section, .ui-card, .ui-section");
            const heading = table.caption?.textContent || section?.querySelector("h2, h3")?.textContent;
            if (tables.length > 1 && heading) lines.push(csv(heading.replace(/\s+/g, " ").trim()));
            [...table.rows].forEach(row => {
                if (row.offsetParent === null || row.classList.contains("no-print")) return;
                const cells = [...row.cells].filter(cell => !cell.classList.contains("no-print"));
                const values = [];
                cells.forEach(cell => { values.push(csv(cellText(cell))); for (let span = 1; span < (cell.colSpan || 1); span++) values.push(""); });
                if (values.some(Boolean)) lines.push(values.join(","));
            });
            if (index < tables.length - 1) lines.push("");
        });
        const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${title.replace(/[\\/:*?"<>|]/g, "-").slice(0, 80)} ${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.append(link);
        link.click();
        setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); }, 1000);
    };

    const excel = hasOwnExcel ? null : item("bi-file-earmark-excel", "Excel (جداول الصفحة)", exportExcel);
    item("bi-printer", "طباعة / حفظ PDF", () => window.print());
    const sync = () => { if (excel) excel.hidden = visibleTables().length === 0; };

    toggle.addEventListener("click", () => {
        sync();
        menu.hidden = !menu.hidden;
        toggle.setAttribute("aria-expanded", String(!menu.hidden));
    });
    document.addEventListener("click", event => { if (!box.contains(event.target)) { menu.hidden = true; toggle.setAttribute("aria-expanded", "false"); } });
    box.append(toggle, menu);
    (header.querySelector(".ui-page-header__actions, .fin-actions") || header).append(box);
})();

// اسم اليوم بجوار كل خانة تاريخ في البرنامج: يُكتب في عنوان الخانة، ويتغير مع التاريخ.
(() => {
    const dayName = value => {
        const parts = String(value || "").split("-");
        if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return "";
        const date = new Date(+parts[0], parts[1] - 1, +parts[2]);
        return isNaN(date) ? "" : date.toLocaleDateString("ar-EG", { weekday: "long" });
    };

    // مكان اسم اليوم: عنوان الخانة (label[for]) أو العنوان المحيط بها، وإلا سطر صغير تحتها
    function holderFor(input) {
        if (input.id) {
            const label = document.querySelector(`label[for="${CSS.escape(input.id)}"]`);
            if (label) return label;
        }
        const wrapping = input.closest("label");
        if (wrapping) return wrapping.querySelector("span, b, strong") || wrapping;
        const previous = input.previousElementSibling;
        if (previous && previous.matches("label, .form-label, span, small")) return previous;
        const parent = input.parentElement;
        if (!parent || parent.matches(".input-group") || getComputedStyle(parent).display.includes("flex")) return null;
        const line = document.createElement("small");
        line.className = "date-day-line";
        input.after(line);
        return line;
    }

    function attach(input) {
        if (input.dataset.dayReady) return;
        input.dataset.dayReady = "1";
        // صفحة السيارة لها اسم يومها الخاص
        if (input.id && document.querySelector(`[data-day-of="${CSS.escape(input.id)}"]`)) return;
        const holder = holderFor(input);
        let tag = null;
        if (holder) {
            tag = holder.classList.contains("date-day-line") ? holder : document.createElement("span");
            if (tag !== holder) {
                tag.className = "date-day";
                holder.append(" ", tag);
            }
        }
        const render = () => {
            const name = dayName(input.value);
            if (tag) tag.textContent = name ? (tag.classList.contains("date-day-line") ? name : `(${name})`) : "";
            input.title = name;
        };
        input.addEventListener("input", render);
        input.addEventListener("change", render);
        input.form?.addEventListener("reset", () => setTimeout(render));
        input._renderDay = render;
        render();
    }

    const scan = root => root.querySelectorAll?.('input[type="date"]').forEach(attach);
    scan(document);
    // خانات تظهر لاحقًا (نوافذ منبثقة) أو تتغير قيمتها من سكربت (زر تعديل)
    new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
        if (node.nodeType !== 1) return;
        if (node.matches?.('input[type="date"]')) attach(node);
        else scan(node);
    }))).observe(document.body, { childList: true, subtree: true });
    document.addEventListener("click", () => setTimeout(() => document.querySelectorAll('input[type="date"]').forEach(input => input._renderDay?.())));
})();

// رسالة تأكيد قبل إرسال أي نموذج عليه data-confirm (حذف ملف، حذف خدمة...) في كل الصفحات
document.addEventListener("submit", event => {
    const form = event.target instanceof HTMLFormElement ? event.target : null;
    if (form?.dataset.confirm && !confirm(form.dataset.confirm)) {
        event.preventDefault();
        event.stopImmediatePropagation();
    }
}, true);

// سطر بحث تلقائي فوق كل جدول طويل (6 صفوف فأكثر) في أي صفحة ليس فيها خانة بحث خاصة بها.
// يتجاهل فروق كتابة الحروف (arabicMatch). لإيقافه في صفحة أو جدول: data-no-auto-search على أي عنصر يحيط به.
(() => {
    const setup = () => {
        const main = document.querySelector(".app-main");
        // data-keep-auto-search: خانة بحث أسر خاصة بالصفحة (قائمة الفصل) لا تُلغي بحث الجدول التلقائي
        if (!main || main.querySelector("input[type=search]:not([data-keep-auto-search]), input[name=search]:not([data-keep-auto-search]), input[name=q]:not([data-keep-auto-search]), input[data-servant-search]")) return;
        main.querySelectorAll("table").forEach((table) => {
            if (table.closest("[data-no-auto-search]") || table.parentElement.closest("td, th")) return;
            const rows = [...table.tBodies].flatMap((body) => [...body.rows]);
            if (rows.length < 6) return;
            const bar = document.createElement("div");
            bar.className = "ui-auto-search no-print";
            bar.innerHTML = '<i class="bi bi-search" aria-hidden="true"></i>'
                + '<input type="search" class="form-control" placeholder="ابحث في هذه القائمة" aria-label="بحث في هذه القائمة" autocomplete="off">'
                + '<span class="ui-auto-search__count" aria-live="polite"></span>';
            const input = bar.querySelector("input");
            const count = bar.querySelector("span");
            (table.closest(".table-responsive") || table).before(bar);
            input.addEventListener("input", () => {
                let shown = 0;
                rows.forEach((row) => {
                    const match = window.arabicMatch(row.textContent, input.value);
                    row.classList.toggle("is-search-hidden", !match);
                    if (match) shown++;
                });
                count.textContent = input.value.trim() ? `${shown} من ${rows.length}` : "";
            });
            // Enter داخل نموذج لا يرسله
            input.addEventListener("keydown", (event) => { if (event.key === "Enter") event.preventDefault(); });
        });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup); else setup();
})();

// «أسر مسجلة على البرنامج» تحت أي خانة بحث: اكتب حرفين فأكثر فتظهر الأسر المطابقة من ملف الأسر (/Families/Find)
// وكل بطاقة تفتح ملف الأسرة. لا يُضاف في سجل الأسر ولا في «الخدمات المقدمة» (لهما بحثهما)، ولإيقافه: data-no-family-search.
(() => {
    const path = location.pathname.toLowerCase();
    if (/^\/families\/?(index)?$/.test(path) || path.startsWith("/brothers/services")) return;
    const attach = (input) => {
        if (input.dataset.familySearch || input.closest("[data-no-family-search]")) return;
        input.dataset.familySearch = "1";
        const panel = document.createElement("div");
        panel.className = "ui-family-hits no-print";
        panel.hidden = true;
        const host = input.closest(".ui-auto-search, .servant-picker__bar, .input-group") || input.closest("form:not([method=post])") || input;
        host.after(panel);
        const newTab = !!input.closest("form[method=post]");
        // الصفحة تحدد ما يفعله اختيار فرد: data-family-pick-url="…?memberId={id}" و data-family-pick-label؛ وإلا يُفتح ملف الفرد
        let pickHost = null;
        // تُقرأ لحظة عرض الأسرة (لا مرة واحدة) لأن بعض الصفحات (التسجيل السريع) تغيّرها حسب الخدمة المختارة
        let pickUrl = "", pickLabel = "فتح ملفه", pickPost = false;
        const readPick = () => {
            pickHost = input.closest("[data-family-pick-url]");
            pickUrl = pickHost?.dataset.familyPickUrl || "";
            pickLabel = pickHost?.dataset.familyPickLabel || "فتح ملفه";
            pickPost = !!pickUrl && (pickHost.dataset.familyPickMethod || "").toLowerCase() === "post";
        };
        readPick();
        // data-family-pick-method="post": الاختيار ينفَّذ مباشرة (حفظ) بدل فتح صفحة، فيُرسل برمز الحماية الموجود في الصفحة
        const postPick = (url) => {
            const token = document.querySelector("input[name=__RequestVerificationToken]");
            if (!token) return;
            const form = document.createElement("form");
            form.method = "post";
            form.action = url;
            form.hidden = true;
            form.append(token.cloneNode());
            document.body.append(form);
            form.submit();
        };
        // «مسجلون في الخدمة» فوق نتائج الأسر: حيث تضع الصفحة data-service-search="رابط البحث" (صفحات نظام التعليم)،
        // ولو بلا ربط بأسرة. وفي خانة عليها data-service-pick (student/teacher) و data-service-class يضم الاختيار صاحبه للفصل.
        const service = document.querySelector(".app-main [data-service-search]");
        const serviceHost = input.closest("[data-service-pick]");
        let servicePanel = null;
        if (service) {
            servicePanel = document.createElement("div");
            servicePanel.className = "ui-family-hits ui-service-hits no-print";
            servicePanel.hidden = true;
            panel.before(servicePanel);
        }
        const renderService = (data) => {
            const items = data.items || [];
            const title = document.createElement("div");
            title.className = "ui-family-hits__title";
            title.innerHTML = '<i class="bi bi-person-check-fill" aria-hidden="true"></i> ';
            title.append(`${service.dataset.serviceTitle} (${data.total})`);
            if (data.total > items.length) title.append(` — يظهر أول ${items.length}، اكتب أكثر لتضييق النتائج`);
            const list = document.createElement("div");
            list.className = "ui-family-hits__list";
            items.forEach((person) => {
                const card = document.createElement("div");
                card.className = "ui-family-hits__item ui-service-hits__item is-" + person.kind;
                const open = document.createElement("a");
                open.href = person.url;
                if (newTab) { open.target = "_blank"; open.rel = "noopener"; }
                const name = document.createElement("span");
                name.textContent = person.name + " ";
                const tag = document.createElement("b");
                tag.className = "ui-service-hits__tag";
                tag.textContent = person.tag;
                name.append(tag);
                const info = document.createElement("small");
                info.textContent = person.info;
                open.append(name, info);
                card.append(open);
                if (person.note) {
                    const note = document.createElement("small");
                    note.className = "ui-service-hits__note";
                    note.textContent = person.note;
                    card.append(note);
                }
                if (person.pick) {
                    const pick = document.createElement("button");
                    pick.type = "button";
                    pick.className = "ui-family-hits__show ui-service-hits__pick";
                    pick.innerHTML = '<i class="bi bi-plus-circle" aria-hidden="true"></i> ';
                    pick.append(person.pick.label);
                    pick.addEventListener("click", () => {
                        if (person.pick.confirm && !confirm(person.pick.confirm)) return;
                        pick.disabled = true;
                        postPick(person.pick.url);
                    });
                    card.append(pick);
                }
                list.append(card);
            });
            servicePanel.replaceChildren(title, list);
            servicePanel.hidden = items.length === 0;
        };
        const searchService = async (text) => {
            if (!service) return;
            const query = new URLSearchParams({ q: text });
            if (serviceHost) {
                query.set("kind", serviceHost.dataset.servicePick);
                query.set("classId", serviceHost.dataset.serviceClass);
            }
            try {
                const response = await fetch(service.dataset.serviceSearch + (service.dataset.serviceSearch.includes("?") ? "&" : "?") + query, { headers: { Accept: "application/json" } });
                if (!response.ok || !(response.headers.get("content-type") || "").includes("json")) return;
                const data = await response.json();
                if (input.value.trim() === text) renderService(data);
            } catch { /* البحث في المسجلين إضافي */ }
        };
        // عرض النتائج بطاقات (الأصل)؛ وحيث تضع الصفحة data-family-views يظهر مفتاح «بطاقات / جدول» ويُحفظ اختيار المستخدم
        const toggleable = !!input.closest("[data-family-views]");
        const getView = () => { try { return localStorage.getItem("familyHitsView") === "table" ? "table" : "cards"; } catch { return "cards"; } };
        const setView = (view) => { try { localStorage.setItem("familyHitsView", view); } catch { /* يبقى لهذه الصفحة */ } };
        let lastFamilies = [];
        // «عرض الأسرة»: أفرادها تحت البطاقة (أو تحت الصف في الجدول) لاختيار واحد منهم
        const wire = (show, members, family, row) => {
            const sync = () => { if (row) row.hidden = members.hidden; };
            const load = async () => {
                readPick();
                if (members.dataset.loaded) { members.hidden = !members.hidden; sync(); return; }
                show.disabled = true;
                try {
                    const reply = await fetch("/Families/FindMembers?familyId=" + family.id, { headers: { Accept: "application/json" } });
                    if (!reply.ok || !(reply.headers.get("content-type") || "").includes("json")) return;
                    const people = await reply.json();
                    members.dataset.loaded = "1";
                    if (!people.length) members.textContent = "لا يوجد أفراد مسجلون في هذه الأسرة.";
                    const bulk = pickPost && !!pickHost?.dataset.familyPickBulk;
                    people.forEach((person) => {
                        const link = document.createElement("a");
                        link.href = pickUrl ? pickUrl.replace("{id}", person.id) : "/Members/Details/" + person.id;
                        if (newTab) { link.target = "_blank"; link.rel = "noopener"; }
                        if (pickPost) link.addEventListener("click", (event) => {
                            event.preventDefault();
                            postPick(link.href);
                        });
                        const label = document.createElement("small");
                        label.textContent = pickLabel;
                        const personName = document.createElement("span");
                        personName.textContent = person.name;
                        link.append(personName, label);
                        link.dataset.memberId = person.id;
                        if (bulk && people.length > 1) {
                            // (2026-12-09، طلب المستخدم) تحديد أكثر من اسم من الأسرة وإضافتهم دفعة واحدة
                            const row = document.createElement("div");
                            row.className = "ui-family-hits__row";
                            const box = document.createElement("input");
                            box.type = "checkbox";
                            box.value = person.id;
                            box.className = "ui-family-hits__check";
                            box.setAttribute("aria-label", "تحديد " + person.name);
                            row.append(box, link);
                            members.append(row);
                        } else members.append(link);
                    });
                    if (bulk && people.length > 1) {
                        const bar = document.createElement("div");
                        bar.className = "ui-family-hits__bulk";
                        const allLabel = document.createElement("label");
                        const all = document.createElement("input");
                        all.type = "checkbox";
                        allLabel.append(all, " تحديد الكل");
                        const go = document.createElement("button");
                        go.type = "button";
                        go.className = "ui-family-hits__show";
                        const boxes = () => [...members.querySelectorAll(".ui-family-hits__check")];
                        const refreshBulk = () => {
                            const chosen = boxes().filter((box) => box.checked).length;
                            go.textContent = `إضافة المحددين (${chosen})`;
                            go.disabled = chosen === 0;
                            all.checked = chosen > 0 && chosen === boxes().length;
                        };
                        all.addEventListener("change", () => { boxes().forEach((box) => { box.checked = all.checked; }); refreshBulk(); });
                        members.addEventListener("change", (event) => { if (event.target.classList?.contains("ui-family-hits__check")) refreshBulk(); });
                        go.addEventListener("click", async () => {
                            const chosen = boxes().filter((box) => box.checked).map((box) => box.value);
                            if (!chosen.length) return;
                            // bulk="each": الصفحة لا تقبل عدة أسماء في طلب واحد، فيُرسل كل اسم بطلبه ثم تُعرض النتيجة
                            if (pickHost.dataset.familyPickBulk === "each") {
                                const token = document.querySelector("input[name=__RequestVerificationToken]");
                                if (!token) return;
                                go.disabled = true;
                                go.textContent = "جارٍ الإضافة…";
                                let done = 0, asked = 0;
                                for (const id of chosen) {
                                    try {
                                        const reply = await fetch(pickUrl.replace("{id}", id), { method: "POST", body: new URLSearchParams({ __RequestVerificationToken: token.value }) });
                                        if (reply.ok && reply.redirected) done++; else asked++;
                                    } catch { asked++; }
                                }
                                alert(`تمت إضافة ${done} من ${chosen.length}.` + (asked ? ` ${asked} يحتاجون اختيارًا أو تأكيدًا؛ أضفهم من اسمهم مباشرة.` : ""));
                                if (pickHost.dataset.familyPickAfter) location.href = pickHost.dataset.familyPickAfter; else location.reload();
                                return;
                            }
                            let url = pickUrl.replace("{id}", chosen[0]);
                            chosen.slice(1).forEach((id) => { url += (url.includes("?") ? "&" : "?") + pickHost.dataset.familyPickBulk + "=" + id; });
                            go.disabled = true;
                            postPick(url);
                        });
                        bar.append(allLabel, go);
                        // (2026-12-09، طلب المستخدم) Enter يضيف المحددين: من خانة البحث أو من أي مربع تحديد
                        const enterAdds = (event) => {
                            if (event.key !== "Enter" || go.disabled || !boxes().some((box) => box.checked)) return;
                            event.preventDefault();
                            go.click();
                        };
                        input.addEventListener("keydown", enterAdds);
                        members.addEventListener("keydown", enterAdds);
                        members.prepend(bar);
                        refreshBulk();
                    }
                    members.hidden = false;
                    sync();
                } catch { /* إضافي */ } finally { show.disabled = false; }
            };
            show.addEventListener("click", load);
            // في «نقل الفرد» زر «تحديد» موجود بمعنى آخر
            if (!input.closest("[data-family-select]")) addJoin(show, members, load, row);
        };
        // (2026-12-28، طلب المستخدم) «تحديد» بجوار «عرض الأسرة» دائمًا: تحديد أفراد منها وضمهم لأي مرحلة أو فصل
        let joinPlaces = null;
        const loadPlaces = () => joinPlaces ||= fetch("/Families/JoinPlaces", { headers: { Accept: "application/json" } })
            .then(reply => reply.ok && (reply.headers.get("content-type") || "").includes("json") ? reply.json() : [])
            .catch(() => []);
        const joinOne = async (place, ids) => {
            const token = document.querySelector("input[name=__RequestVerificationToken]")?.value;
            if (!token) return "تعذر الضم: حدّث الصفحة وحاول مرة أخرى.";
            const post = (url, body) => fetch(url, { method: "POST", body });
            if (place.target) {
                const body = new URLSearchParams({ __RequestVerificationToken: token, op: "extra", target: place.target, returnUrl: "/Help" });
                ids.forEach(id => body.append("ids", id));
                const reply = await post("/Members/Bulk", body);
                const page = new DOMParser().parseFromString(await reply.text(), "text/html");
                return reply.ok && page.querySelector("main .alert-success[role=status]")?.textContent.trim() || "تعذر الضم، حاول مرة أخرى.";
            }
            let done = 0;
            // الضم خادمًا يردّ برسالة لكل اسم (ضُمَّ، أو سنه أصغر، أو يخدم فيه)، والفصول التعليمية تنتقل لصفحة الفصل
            const messages = [];
            for (const id of ids) {
                try {
                    const reply = await post(place.url.replace("{id}", id), new URLSearchParams({ __RequestVerificationToken: token }));
                    if (!reply.ok) continue;
                    if ((reply.headers.get("content-type") || "").startsWith("text/plain")) { messages.push(await reply.text()); done++; }
                    else if (reply.redirected) done++;
                } catch { /* يُحسب فيما لم يتم */ }
            }
            if (messages.length === ids.length) return messages.join(" — ");
            return messages.join(" — ") + `تم ضم ${done} من ${ids.length} إلى ${place.label} (ومن كان مسجلًا فيه لا يتكرر).`
                + (done < ids.length ? " الباقون يحتاجون اختيارًا أو تأكيدًا: أضفهم من صفحة الفصل." : "");
        };
        const addJoin = (show, members, load, row) => loadPlaces().then(places => {
            if (!places.length) return;
            const button = document.createElement("button");
            button.type = "button";
            button.className = "ui-family-hits__show ui-family-hits__join";
            button.innerHTML = '<i class="bi bi-check2-square" aria-hidden="true"></i> تحديد';
            button.setAttribute("aria-pressed", "false");
            // متجاوران في سطر واحد
            const pair = document.createElement("span");
            pair.style.cssText = "display:flex;flex-wrap:wrap;gap:.4rem";
            show.before(pair);
            pair.append(show, button);
            let bar = null;
            button.addEventListener("click", async () => {
                if (bar) {
                    bar.remove();
                    bar = null;
                    members.querySelectorAll(".is-join-check").forEach(box => box.remove());
                    button.setAttribute("aria-pressed", "false");
                    return;
                }
                button.disabled = true;
                if (!members.dataset.loaded) await load();
                button.disabled = false;
                if (!members.dataset.loaded) return;
                members.hidden = false;
                if (row) row.hidden = false;
                const links = [...members.querySelectorAll("a[data-member-id]")];
                if (!links.length) return;
                // الصفحات التي لها تحديد خاص بها: المربعات نفسها تخدم الاثنين
                links.filter(link => !link.parentElement.classList.contains("ui-family-hits__row")).forEach(link => {
                    const wrap = document.createElement("div");
                    wrap.className = "ui-family-hits__row";
                    link.before(wrap);
                    wrap.append(link);
                });
                links.forEach(link => {
                    if (link.parentElement.querySelector(".ui-family-hits__check")) return;
                    const box = document.createElement("input");
                    box.type = "checkbox";
                    box.value = link.dataset.memberId;
                    box.className = "ui-family-hits__check is-join-check";
                    box.setAttribute("aria-label", "تحديد " + link.querySelector("span").textContent);
                    link.before(box);
                });
                const boxes = () => [...members.querySelectorAll(".ui-family-hits__check")];
                bar = document.createElement("div");
                bar.className = "ui-family-hits__bulk";
                const allLabel = document.createElement("label");
                const all = document.createElement("input");
                all.type = "checkbox";
                allLabel.append(all, " تحديد الكل");
                const select = document.createElement("select");
                select.className = "form-select form-select-sm";
                select.style.cssText = "width:auto;max-width:100%";
                select.setAttribute("aria-label", "ضم المحددين إلى");
                select.add(new Option("ضم المحددين إلى…", ""));
                const groups = new Map();
                places.forEach((place, index) => {
                    if (!groups.has(place.group)) {
                        const group = document.createElement("optgroup");
                        group.label = place.group;
                        groups.set(place.group, group);
                        select.append(group);
                    }
                    groups.get(place.group).append(new Option(place.label, index));
                });
                const go = document.createElement("button");
                go.type = "button";
                go.className = "ui-family-hits__show";
                const status = document.createElement("span");
                status.setAttribute("role", "status");
                status.style.flexBasis = "100%";
                const chosen = () => boxes().filter(box => box.checked).map(box => box.value);
                const refresh = () => {
                    const count = chosen().length;
                    go.textContent = `ضم المحددين (${count})`;
                    go.disabled = !count || !select.value;
                    all.checked = count > 0 && count === boxes().length;
                };
                all.addEventListener("change", () => {
                    boxes().forEach(box => { box.checked = all.checked; box.dispatchEvent(new Event("change", { bubbles: true })); });
                });
                const current = bar;
                members.addEventListener("change", () => { if (current.isConnected) refresh(); });
                go.addEventListener("click", async () => {
                    const place = places[select.value];
                    const ids = chosen();
                    if (!place || !ids.length || !confirm(`ضم ${ids.length} إلى «${place.label}» ${place.group.split(" ")[0]}؟`)) return;
                    go.disabled = true;
                    status.textContent = "جارٍ الضم…";
                    try { status.textContent = await joinOne(place, ids); } catch { status.textContent = "تعذر الضم، حاول مرة أخرى."; }
                    go.disabled = false;
                });
                bar.append(allLabel, select, go, status);
                members.prepend(bar);
                button.setAttribute("aria-pressed", "true");
                refresh();
            });
        });
        const showButton = () => {
            const show = document.createElement("button");
            show.type = "button";
            show.className = "ui-family-hits__show";
            show.innerHTML = '<i class="bi bi-people" aria-hidden="true"></i> عرض الأسرة';
            return show;
        };
        const render = () => {
            const families = lastFamilies;
            const mode = toggleable ? getView() : "cards";
            const title = document.createElement("div");
            title.className = "ui-family-hits__title";
            title.innerHTML = '<i class="bi bi-house-heart" aria-hidden="true"></i> ';
            title.append(`أسر مسجلة على البرنامج (${families.length})`);
            if (toggleable) {
                const views = document.createElement("span");
                views.className = "ui-family-hits__views";
                [["cards", "bi-grid-fill", "بطاقات"], ["table", "bi-table", "جدول"]].forEach(([key, icon, label]) => {
                    const button = document.createElement("button");
                    button.type = "button";
                    button.className = "ui-family-hits__view" + (mode === key ? " is-on" : "");
                    button.setAttribute("aria-pressed", mode === key ? "true" : "false");
                    button.innerHTML = `<i class="bi ${icon}" aria-hidden="true"></i> ${label}`;
                    button.addEventListener("click", () => { setView(key); render(); });
                    views.append(button);
                });
                title.append(views);
            }
            let list;
            if (mode === "table") {
                list = document.createElement("div");
                list.className = "ui-family-hits__tablewrap";
                const table = document.createElement("table");
                table.className = "ui-family-hits__table";
                const head = table.createTHead().insertRow();
                ["الأسرة", "الكود", "المطابقة", "الهاتف", ""].forEach((text) => { const th = document.createElement("th"); th.textContent = text; head.append(th); });
                const body = table.createTBody();
                families.forEach((family) => {
                    const row = body.insertRow();
                    const open = document.createElement("a");
                    open.href = "/Families/Profile/" + family.id;
                    if (newTab) { open.target = "_blank"; open.rel = "noopener"; }
                    open.textContent = family.name;
                    row.insertCell().append(open);
                    row.insertCell().textContent = family.code || "";
                    row.insertCell().textContent = family.match || "";
                    const phone = row.insertCell();
                    phone.textContent = family.phone || "";
                    phone.dir = "ltr";
                    const show = showButton();
                    row.insertCell().append(show);
                    const detail = body.insertRow();
                    detail.hidden = true;
                    const cell = detail.insertCell();
                    cell.colSpan = 5;
                    const members = document.createElement("div");
                    members.className = "ui-family-hits__members";
                    members.hidden = true;
                    cell.append(members);
                    wire(show, members, family, detail);
                });
                list.append(table);
            } else {
                list = document.createElement("div");
                list.className = "ui-family-hits__list";
                families.forEach((family) => {
                    const card = document.createElement("div");
                    card.className = "ui-family-hits__item";
                    const open = document.createElement("a");
                    open.href = "/Families/Profile/" + family.id;
                    if (newTab) { open.target = "_blank"; open.rel = "noopener"; }
                    const name = document.createElement("span");
                    name.textContent = family.name;
                    const info = document.createElement("small");
                    info.textContent = [family.code, family.match, family.phone].filter(Boolean).join(" · ");
                    open.append(name, info);
                    const show = showButton();
                    const members = document.createElement("div");
                    members.className = "ui-family-hits__members";
                    members.hidden = true;
                    wire(show, members, family, null);
                    card.append(open, show, members);
                    // data-family-select (صفحة «نقل الفرد»): زر «تحديد» يبلّغ الصفحة بالأسرة المختارة بحدث family-select
                    const selectHost = input.closest("[data-family-select]");
                    if (selectHost && String(family.id) === selectHost.dataset.familySelectExcept) {
                        const current = document.createElement("small");
                        current.textContent = "أسرته الحالية";
                        show.before(current);
                    } else if (selectHost) {
                        const select = document.createElement("button");
                        select.type = "button";
                        select.className = "ui-family-hits__show ui-family-hits__select";
                        select.innerHTML = '<i class="bi bi-check2-circle" aria-hidden="true"></i> تحديد';
                        select.setAttribute("aria-label", "تحديد أسرة " + family.name);
                        select.addEventListener("click", () => {
                            list.querySelectorAll(".is-selected").forEach((item) => item.classList.remove("is-selected"));
                            card.classList.add("is-selected");
                            input.dispatchEvent(new CustomEvent("family-select", { bubbles: true, detail: family }));
                        });
                        show.before(select);
                    }
                    list.append(card);
                });
            }
            panel.replaceChildren(title, list);
            panel.hidden = families.length === 0;
        };
        let timer = null, last = "";
        input.addEventListener("input", () => {
            clearTimeout(timer);
            const text = input.value.trim();
            if (text.length < 2) { last = ""; panel.hidden = true; if (servicePanel) servicePanel.hidden = true; return; }
            timer = setTimeout(async () => {
                if (text === last) return;
                last = text;
                searchService(text);
                try {
                    const response = await fetch("/Families/Find?q=" + encodeURIComponent(text), { headers: { Accept: "application/json" } });
                    if (!response.ok || !(response.headers.get("content-type") || "").includes("json")) return;
                    const families = await response.json();
                    if (input.value.trim() !== text) return;
                    lastFamilies = families;
                    render();
                } catch { /* البحث في الأسر إضافي */ }
            }, 300);
        });
    };
    const setup = () => document.querySelectorAll(".app-main input[type=search], .app-main input[name=search], .app-main input[name=q]").forEach(attach);
    // بعد سطر البحث التلقائي فوق الجداول (يُنشأ عند DOMContentLoaded)
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(setup)); else setTimeout(setup);
})();

// اليوم مع تاريخ الميلاد: تحت أي خانة تاريخ ميلاد (اسمها ينتهي بـ BirthDate أو تحمل data-birth) يظهر اسم يوم الميلاد،
// سواء كُتب التاريخ باليد أو استُخلص من الرقم القومي. وwindow.birthDayName متاحة لباقي السكربتات.
(function () {
    const days = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
    window.birthDayName = (year, month, day) => {
        const date = new Date(year, month - 1, day);
        return year > 1900 && date.getMonth() === month - 1 && date.getDate() === Number(day) ? days[date.getDay()] : "";
    };
    const selector = 'input[type="date"][name$="BirthDate" i], input[type="date"][data-birth]';
    const refresh = () => {
        document.querySelectorAll(selector).forEach((input) => {
            if (input.dataset.birthDayValue === input.value) return;
            input.dataset.birthDayValue = input.value;
            let hint = input.nextElementSibling;
            if (!hint || !hint.classList.contains("birth-day-hint")) {
                hint = document.createElement("small");
                hint.className = "birth-day-hint";
                input.insertAdjacentElement("afterend", hint);
            }
            const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.value);
            const name = parts ? window.birthDayName(+parts[1], +parts[2], +parts[3]) : "";
            hint.textContent = name ? "يوم الميلاد: " + name : "";
            hint.hidden = !name;
        });
    };
    document.addEventListener("DOMContentLoaded", () => {
        refresh();
        document.addEventListener("input", refresh);
        document.addEventListener("change", refresh);
        // القيمة التي تملؤها الصفحة من الرقم القومي لا تُطلق حدثًا دائمًا
        if (document.querySelector(selector) || document.querySelector("[data-nid], [name$='NationalId']")) setInterval(refresh, 700);
    });
})();

// نسخ رقم صاحب المناسبة (يعمل أيضًا مع صفوف التقويم المجلوبة لاحقًا)
document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-copy-phone]");
    if (!button) return;
    const number = button.dataset.copyPhone;
    const done = () => {
        const icon = button.querySelector("i");
        icon.className = "bi bi-check2";
        button.title = "تم النسخ";
        setTimeout(() => { icon.className = "bi bi-copy"; button.title = "نسخ الرقم"; }, 1500);
    };
    const fallback = () => {
        const area = document.createElement("textarea");
        area.value = number;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        try { document.execCommand("copy"); done(); } finally { area.remove(); }
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(number).then(done, fallback);
    else fallback();
});

// «مسجلون في ملفات الأسر» تحت خانة اسم شخص: ضع على الخانة data-person-pick="nid:الخانة phone:الخانة …"
// (nid, birth, age, gender, phone, phone2, address, qualification, job, member). اختيار الفرد يكتب اسمه ويملأ الخانات الفارغة فقط،
// وما مُلئ يحمل data-draft-auto ويُفرَّغ إن تغيّر الاسم. الكتابة اليدوية تبقى كما هي. الأدوار التي لا تفتح الأسر لا يظهر لها شيء.
(() => {
    const setup = () => document.querySelectorAll("input[data-person-pick]").forEach((input, index) => {
        const scope = input.form || input.closest("tr") || document;
        const map = input.dataset.personPick.split(/\s+/).filter(Boolean).map((pair) => pair.split(":"));
        const box = document.createElement("div");
        box.className = "ui-person-hits no-print";
        box.id = "personHits" + index;
        box.hidden = true;
        document.body.append(box);
        input.autocomplete = "off";
        let timer = 0, seq = 0, active = -1, picking = false, picked = "", filled = [];

        const hide = () => { box.hidden = true; box.replaceChildren(); active = -1; };
        const place = () => {
            const rect = input.getBoundingClientRect();
            const width = Math.min(Math.max(rect.width, 300), document.documentElement.clientWidth - 16);
            const left = Math.max(8, Math.min(rect.right - width, document.documentElement.clientWidth - width - 8));
            box.style.width = width + "px";
            box.style.left = (window.scrollX + left) + "px";
            box.style.top = (window.scrollY + rect.bottom + 2) + "px";
        };
        const notify = (field) => {
            field.dispatchEvent(new Event("input", { bubbles: true }));
            field.dispatchEvent(new Event("change", { bubbles: true }));
        };
        const release = (field) => {
            field.removeAttribute("data-draft-auto");
            filled = filled.filter((item) => item.field !== field);
        };
        // ما ملأناه ولم يغيّره المستخدم يُرفع عند تغيير الاسم أو اختيار شخص آخر
        const clearFilled = () => {
            const old = filled;
            filled = [];
            picking = true;
            old.forEach(({ field, value, before }) => {
                field.removeAttribute("data-draft-auto");
                if (field.value !== value) return;
                field.value = before;
                notify(field);
            });
            picking = false;
        };
        const fill = (person) => {
            clearFilled();
            picking = true;
            input.value = person.name;
            picked = person.name;
            if (input.form) input.form.dataset.pickedMember = person.id;
            notify(input);
            map.forEach(([key, name]) => {
                const field = scope.querySelector(`[name="${name}"]`);
                const value = String((key === "member" ? person.id : person[key]) ?? "");
                if (!field || !value || field.value.trim()) return;
                const before = field.value;
                field.value = value;
                if (field.value !== value) { field.value = before; return; }
                field.setAttribute("data-draft-auto", "");
                filled.push({ field, value, before });
                notify(field);
            });
            picking = false;
            hide();
        };
        map.forEach(([, name]) => {
            const field = scope.querySelector(`[name="${name}"]`);
            if (field) ["input", "change"].forEach((type) => field.addEventListener(type, (event) => { if (!picking && event.isTrusted) release(field); }));
        });
        const show = (people) => {
            hide();
            if (!people.length) return;
            const title = document.createElement("div");
            title.className = "ui-person-hits__title";
            title.textContent = `مسجلون في ملفات الأسر (${people.length}${people.length === 12 ? "+" : ""}) — اختر لملء البيانات`;
            box.append(title);
            people.forEach((person) => {
                const row = document.createElement("div");
                row.className = "ui-person-hits__row";
                const button = document.createElement("button");
                button.type = "button";
                const name = document.createElement("b");
                name.textContent = person.name;
                const info = document.createElement("small");
                info.textContent = [person.family ? "أسرة " + person.family : "", person.age != null ? person.age + " سنة" : "", person.phone].filter(Boolean).join(" · ");
                button.append(name, info);
                button.addEventListener("click", () => fill(person));
                row.append(button);
                if (person.familyId) {
                    const link = document.createElement("a");
                    link.href = "/Families/Profile/" + person.familyId;
                    link.target = "_blank";
                    link.rel = "noopener";
                    link.textContent = "ملف الأسرة";
                    row.append(link);
                }
                box.append(row);
            });
            place();
            box.hidden = false;
        };
        // الضغط داخل القائمة لا يُخرج المؤشر من الخانة
        box.addEventListener("mousedown", (event) => event.preventDefault());
        input.addEventListener("input", () => {
            if (picking) return;
            if (picked && input.value !== picked) { picked = ""; delete input.form?.dataset.pickedMember; clearFilled(); }
            clearTimeout(timer);
            const text = input.value.trim(), mine = ++seq;
            if (text.length < 2) { hide(); return; }
            timer = setTimeout(async () => {
                try {
                    const response = await fetch("/Families/FindPeople?q=" + encodeURIComponent(text), { headers: { Accept: "application/json" } });
                    if (!response.ok || !(response.headers.get("content-type") || "").includes("json")) return;
                    const people = await response.json();
                    if (mine === seq && document.activeElement === input) show(people);
                } catch { /* البحث إضافي */ }
            }, 300);
        });
        input.addEventListener("keydown", (event) => {
            if (box.hidden) return;
            const buttons = [...box.querySelectorAll("button")];
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                active = (active + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
                buttons.forEach((button, i) => button.classList.toggle("is-active", i === active));
                buttons[active].scrollIntoView({ block: "nearest" });
            } else if (event.key === "Enter" && active >= 0) {
                event.preventDefault();
                buttons[active].click();
            } else if (event.key === "Escape") {
                event.preventDefault();
                hide();
            }
        });
        input.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== input) hide(); }, 150));
        window.addEventListener("resize", hide);
    });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup); else setup();
})();

// (2026-12-10) تغيير «الدور» من داخل القوائم (_RoleSelect): تأكيد ثم حفظ فوري
document.addEventListener('change', (event) => {
    const select = event.target.closest?.('select[data-role-save]');
    if (!select) return;
    const { person, place, was } = select.dataset;
    const message = select.value === 'مخدوم'
        ? `تسجيل «${person}» مخدومًا في «${place}»؟\nيُرفع تكليفه كخادم من هذا المكان، وتبقى عضويته ومكانه الأساسي كما هما.`
        : `تغيير دور «${person}» في «${place}» من «${was}» إلى «${select.value}»؟`;
    if (!confirm(message)) { select.value = was; return; }
    select.form.requestSubmit();
});

// (2026-12-10) «تعديل القائمة» على كل قائمة تحمل data-list (للكاهن: <body data-lists-url>) ← صفحة «تعديل القوائم»
(function () {
    const url = document.body.dataset.listsUrl;
    if (!url) return;
    const EDIT = '__edit-list__';
    const target = (key) => url + '?key=' + encodeURIComponent(key) + '&returnUrl=' + encodeURIComponent(location.pathname + location.search) + '#list-' + key;

    document.querySelectorAll('.app-main [data-list], .modal [data-list]').forEach((box) => {
        if (box.tagName === 'SELECT') {
            const option = new Option('✎ تعديل القائمة…', EDIT);
            option.defaultSelected = false;
            box.add(option);
            return;
        }
        const link = document.createElement('a');
        link.className = 'list-edit-link';
        link.href = target(box.dataset.list);
        link.innerHTML = '<i class="bi bi-pencil" aria-hidden="true"></i> تعديل القائمة';
        if (box.tagName === 'INPUT') box.insertAdjacentElement('afterend', link);
        else box.appendChild(link);
    });

    // قبل أي معالج على القائمة نفسها (حفظ فوري عند التغيير)، فلا يُحفظ اختيار «تعديل القائمة»
    const previous = new WeakMap();
    document.addEventListener('focusin', (event) => {
        if (event.target.matches?.('select[data-list]')) previous.set(event.target, event.target.value);
    });
    ['input', 'change'].forEach((type) => window.addEventListener(type, (event) => {
        const select = event.target;
        if (!select.matches?.('select[data-list]') || select.value !== EDIT) return;
        event.stopImmediatePropagation();
        // القيمة تُرد عند change لا قبله: ردّها عند input يجعل change يمر لمعالج القائمة
        if (type !== 'change') return;
        const before = previous.get(select);
        if (before !== undefined && before !== EDIT) select.value = before;
        else select.selectedIndex = Math.max(0, [...select.options].findIndex((option) => option.defaultSelected));
        location.href = target(select.dataset.list);
    }, true));
})();

// (2026-12-24) «الفرد المقصود من الأسرة»: قائمة تظهر تحت خانة الاسم متى رُبطت بأسرة (خانتا familyId وmemberId المخفيتان).
// «الأسرة كلها» أو فرد بعينه، واختيار الفرد يكتب اسمه في الخانة. تُعيد دالة refresh(writeName).
window.familyMemberPick = (input, family, member) => {
    const cache = window.familyMemberPick.cache || (window.familyMemberPick.cache = new Map());
    const select = document.createElement("select");
    select.className = "form-select member-pick no-print";
    select.setAttribute("aria-label", "الفرد المقصود من الأسرة");
    select.title = "الأسرة كلها أو فرد بعينه منها";
    select.hidden = true;
    input.after(select);
    let loaded = "", familyName = "";
    const load = (id) => {
        if (!cache.has(id)) cache.set(id, fetch(`/Families/FindMembers?familyId=${id}&withFamily=true`, { headers: { Accept: "application/json" } })
            .then((reply) => reply.ok && (reply.headers.get("content-type") || "").includes("json") ? reply.json() : null)
            .catch(() => null));
        return cache.get(id);
    };
    const write = (name) => {
        if (!name) return;
        input.value = input.maxLength > 0 ? name.slice(0, input.maxLength) : name;
        input.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const refresh = async (writeName) => {
        const id = family.value;
        if (!id) { select.hidden = true; loaded = ""; return; }
        if (id !== loaded) {
            select.hidden = true;
            const data = await load(id);
            if (family.value !== id) return;
            if (!data || !data.members.length) { cache.delete(id); return; }
            loaded = id;
            familyName = data.family || "";
            select.replaceChildren(new Option("الأسرة كلها", ""), ...data.members.map((person) => new Option(person.name, person.id)));
        }
        select.value = member.value;
        if (select.selectedIndex < 0) select.value = "";
        select.hidden = false;
        if (writeName === true && select.value) write(select.selectedOptions[0].text);
    };
    select.addEventListener("change", () => {
        member.value = select.value;
        write(select.value ? select.selectedOptions[0].text : familyName);
    });
    family.addEventListener("change", () => refresh());
    member.addEventListener("change", () => refresh());
    refresh();
    return refresh;
};
