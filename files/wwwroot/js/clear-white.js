// يرفع الخلفية البيضاء حول الشعار وقت العرض فقط (الأبيض المتصل بالحواف) لكل img[data-clear-white]، والملف المرفوع يبقى كما هو
(() => {
    document.querySelectorAll('img[data-clear-white]').forEach(img => {
        const clear = () => {
            const w = img.naturalWidth, h = img.naturalHeight;
            if (!w || !h) return;
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0);
            const frame = ctx.getImageData(0, 0, w, h), px = frame.data;
            const seen = new Uint8Array(w * h), stack = [];
            const push = i => {
                if (seen[i]) return;
                seen[i] = 1;
                const p = i * 4;
                if (px[p + 3] < 16 || Math.min(px[p], px[p + 1], px[p + 2]) >= 232) { px[p + 3] = 0; stack.push(i); }
            };
            for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
            for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
            while (stack.length) {
                const i = stack.pop(), x = i % w;
                if (x > 0) push(i - 1);
                if (x < w - 1) push(i + 1);
                if (i >= w) push(i - w);
                if (i < w * (h - 1)) push(i + w);
            }
            ctx.putImageData(frame, 0, 0);
            img.src = canvas.toDataURL('image/png');
        };
        if (img.complete) clear(); else img.addEventListener('load', clear, { once: true });
    });
})();
