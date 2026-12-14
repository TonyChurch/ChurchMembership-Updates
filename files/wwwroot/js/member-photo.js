// إطار صورة الفرد: تُصغَّر الصورة في المتصفح (صور الموبايل أكبر من 5 ميجا غالبًا) ثم تُحفظ مباشرة.
(() => {
    const shrink = async file => {
        const image = new Image();
        image.src = URL.createObjectURL(file);
        try { await image.decode(); } catch { return file; }
        finally { setTimeout(() => URL.revokeObjectURL(image.src), 0); }
        const scale = Math.min(1, 900 / Math.max(image.naturalWidth, image.naturalHeight));
        if (scale === 1 && file.size <= 600 * 1024) return file;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', .86));
        return blob ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : file;
    };

    document.addEventListener('change', async event => {
        const input = event.target;
        const form = input.closest?.('form[data-member-photo]');
        if (!form || input.type !== 'file' || !input.files.length) return;
        const small = await shrink(input.files[0]);
        const data = new DataTransfer();
        data.items.add(small);
        input.files = data.files;
        form.requestSubmit();
    });
})();
