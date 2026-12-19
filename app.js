const FIREBASE_API_KEY = "AIzaSyBZK4U7wgxvznSNa1CzjW-ZflibcrnTOfE";
const FIREBASE_DB_URL = "https://qurayya-smart-default-rtdb.firebaseio.com";
const AUTH_BASE = "https://identitytoolkit.googleapis.com/v1";
const SECURE_TOKEN_URL = "https://securetoken.googleapis.com/v1/token";
const VAPID_PUBLIC_KEY = "BBsnO09I20YqCX8HvgkLBmP8cb3d6ygsxaWkEmIEQ4deXWCRQKkrrtt50Y7QP4Ucu_e1hckLGKP7qHEZCFAAKa8";
const PUSH_WORKER_URL = "https://qurayya-push.munafjamoll451.workers.dev";
const MAX_AD_IMAGES = 4;
let subImageEntries = []; // [{ type: 'blob', blob, previewUrl, sizeKb } | { type: 'url', url }]
let lightboxImages = [];
let lightboxIndex = 0;

function safeImgUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const u = url.trim();
    if (u.startsWith(PUSH_WORKER_URL + '/img/')) return u;
    if (/^\.\/[a-zA-Z0-9_-]+\.(png|webp|jpg)$/.test(u)) return u;
    return '';
}

function getItemImages(item) {
    if (!item) return [];
    const list = [];
    if (Array.isArray(item.images)) {
        item.images.forEach(u => { const c = safeImgUrl(u); if (c && !list.includes(c)) list.push(c); });
    }
    const single = safeImgUrl(item.imageUrl || '');
    if (single && !list.includes(single)) list.push(single);
    return list;
}

function buildItemImagesGalleryHTML(imgs, title, heightClass = 'h-44') {
    if (!imgs || !imgs.length) return '';
    const safeListAttr = esc(imgs.join('|'));
    if (imgs.length === 1) {
        const u0 = esc(imgs[0]);
        return `<img src="${u0}" alt="${esc(title)}" loading="lazy" data-act="zoom-img" data-url="${u0}" data-imgs="${safeListAttr}" data-idx="0" class="w-full ${heightClass} object-cover rounded-xl mb-2.5 cursor-pointer border border-emerald-500/20 bg-slate-900/20"/>`;
    }
    const gridCols = imgs.length === 2 ? 'grid-cols-2' : (imgs.length === 3 ? 'grid-cols-3' : 'grid-cols-2');
    const tileH = imgs.length >= 3 ? 'h-28' : 'h-36';
    return `<div class="relative mb-2.5"><div class="grid ${gridCols} gap-1.5">${imgs.map((u, idx) => { const su = esc(u); return `<img src="${su}" alt="${esc(title)}" loading="lazy" data-act="zoom-img" data-url="${su}" data-imgs="${safeListAttr}" data-idx="${idx}" class="w-full ${tileH} object-cover rounded-xl cursor-pointer border border-emerald-500/20 bg-slate-900/20"/>`; }).join('')}</div><span class="pointer-events-none absolute top-2 left-2 bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">📷 ${imgs.length} صور</span></div>`;
}

function renderLightboxCurrent() {
    const img = document.getElementById('lightbox-img');
    const prev = document.getElementById('lightbox-prev');
    const next = document.getElementById('lightbox-next');
    const cnt = document.getElementById('lightbox-counter');
    if (!lightboxImages.length) return;
    if (img) img.src = lightboxImages[lightboxIndex];
    const multi = lightboxImages.length > 1;
    if (prev) prev.classList.toggle('hidden', !multi);
    if (next) next.classList.toggle('hidden', !multi);
    if (cnt) {
        cnt.classList.toggle('hidden', !multi);
        cnt.innerText = `${lightboxIndex + 1} / ${lightboxImages.length}`;
    }
}

function openImageLightbox(url, imgsList = null, startIdx = 0) { ensureBackGuardState();
    const list = (Array.isArray(imgsList) && imgsList.length)
        ? imgsList.map(safeImgUrl).filter(Boolean)
        : [safeImgUrl(url)].filter(Boolean);
    if (!list.length) return;
    lightboxImages = list;
    lightboxIndex = Math.max(0, Math.min(startIdx || 0, list.length - 1));
    renderLightboxCurrent();
    const m = document.getElementById('image-lightbox-modal');
    if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
}

function stepImageLightbox(delta) {
    if (lightboxImages.length <= 1) return;
    lightboxIndex = (lightboxIndex + delta + lightboxImages.length) % lightboxImages.length;
    renderLightboxCurrent();
}

function closeImageLightbox() {
    const m = document.getElementById('image-lightbox-modal');
    const img = document.getElementById('lightbox-img');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    if (img) img.src = '';
    lightboxImages = [];
    lightboxIndex = 0;
}

function clearSubImage() {
    subImageEntries.forEach(en => { if (en.previewUrl) try { URL.revokeObjectURL(en.previewUrl); } catch (e) {} });
    subImageEntries = [];
    const inp = document.getElementById('sub-image-input');
    if (inp) inp.value = '';
    renderSubImagesGrid();
}

function removeSubImageAt(idx) {
    const rem = subImageEntries.splice(idx, 1)[0];
    if (rem && rem.previewUrl) try { URL.revokeObjectURL(rem.previewUrl); } catch (e) {}
    renderSubImagesGrid();
}

function renderSubImagesGrid() {
    const grid = document.getElementById('sub-images-grid');
    const box = document.getElementById('sub-image-picker-box');
    const lbl = document.getElementById('sub-image-picker-label');
    const hint = document.getElementById('sub-image-hint');
    if (!grid) return;
    if (!subImageEntries.length) {
        grid.innerHTML = '';
        grid.classList.add('hidden');
        if (box) box.classList.remove('hidden');
        if (lbl) lbl.innerText = `إضافة صور للغرض أو العرض (حتى ${MAX_AD_IMAGES} صور • اختياري)`;
        if (hint) hint.classList.remove('hidden');
        return;
    }
    grid.classList.remove('hidden');
    if (hint) hint.classList.add('hidden');
    if (box) box.classList.toggle('hidden', subImageEntries.length >= MAX_AD_IMAGES);
    if (lbl) lbl.innerText = `إضافة صورة أخرى (${subImageEntries.length}/${MAX_AD_IMAGES})`;
    grid.innerHTML = subImageEntries.map((en, idx) => {
        const src = en.type === 'url' ? en.url : en.previewUrl;
        const badge = en.type === 'url' ? 'مرفقة ✓' : `${en.sizeKb} KB`;
        return `<div class="relative"><img src="${src}" alt="معاينة" class="w-full h-24 object-cover rounded-xl border border-emerald-500/30"/><button type="button" data-act="rm-sub-img" data-idx="${idx}" class="absolute top-1 left-1 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center" title="حذف"><span class="material-symbols-outlined text-[14px]">close</span></button><span class="absolute bottom-1 right-1 bg-black/70 text-emerald-300 text-[9px] font-bold px-1.5 py-0.5 rounded-full">${badge}</span></div>`;
    }).join('');
}

function loadExistingSubImages(item) {
    clearSubImage();
    const imgs = getItemImages(item);
    subImageEntries = imgs.slice(0, MAX_AD_IMAGES).map(u => ({ type: 'url', url: u }));
    renderSubImagesGrid();
}

function compressImageToBlob(file, maxDim = 800, quality = 0.72) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
            img.onload = () => {
                let w = img.naturalWidth || img.width;
                let h = img.naturalHeight || img.height;
                if (w > maxDim || h > maxDim) {
                    if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                    else { w = Math.round((w * maxDim) / h); h = maxDim; }
                }
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, w);
                canvas.height = Math.max(1, h);
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const tryEncode = (mime, q) => new Promise((res) => canvas.toBlob((b) => res(b), mime, q));
                tryEncode('image/webp', quality).then(async (blob) => {
                    if (!blob || blob.type !== 'image/webp') blob = await tryEncode('image/jpeg', quality);
                    if (blob && blob.size > 230000) blob = await tryEncode(blob.type, 0.52);
                    if (!blob) reject(new Error('تعذر ضغط الصورة'));
                    else resolve(blob);
                });
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

async function handleSubImageSelect(e) {
    const files = Array.from((e.target && e.target.files) || []);
    if (!files.length) return;
    const remaining = MAX_AD_IMAGES - subImageEntries.length;
    if (remaining <= 0) {
        showToast(`الحد الأقصى ${MAX_AD_IMAGES} صور لكل إعلان`, 'warning');
        e.target.value = '';
        return;
    }
    const picked = files.slice(0, remaining);
    if (files.length > remaining) showToast(`تم اختيار أول ${remaining} صور فقط (الحد الأقصى ${MAX_AD_IMAGES})`, 'warning');
    for (const file of picked) {
        if (!file.type || !file.type.startsWith('image/')) continue;
        try {
            const blob = await compressImageToBlob(file);
            subImageEntries.push({
                type: 'blob',
                blob,
                previewUrl: URL.createObjectURL(blob),
                sizeKb: Math.max(1, Math.round(blob.size / 1024))
            });
        } catch (err) {
            showToast('تعذر معالجة إحدى الصور', 'error');
        }
    }
    e.target.value = '';
    renderSubImagesGrid();
}

async function uploadCompressedImage(blob) {
    const res = await fetch(`${PUSH_WORKER_URL}/upload-image`, {
        method: 'POST',
        headers: { 'Content-Type': blob.type || 'image/jpeg' },
        body: blob
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) throw new Error(data.error || 'فشل رفع الصورة');
    return data.url;
}

async function deleteRemoteImage(url) {
    const clean = safeImgUrl(url);
    if (!clean || !isStaff()) return;
    try {
        await ensureFreshToken();
        await fetch(`${PUSH_WORKER_URL}/delete-image`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: authSession.idToken, uid: authSession.uid, url: clean })
        });
    } catch (e) {}
}

function deleteAllItemImages(item) {
    getItemImages(item).forEach(u => deleteRemoteImage(u));
}

async function postToTelegramChannel(payload) {
    if (!isStaff() || !(await ensureFreshToken())) return false;
    try {
        const res = await fetch(`${PUSH_WORKER_URL}/telegram-post`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: authSession.idToken, uid: authSession.uid, ...payload })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) return true;
        showToast((data && data.error) ? `تعذر النشر على تليغرام: ${data.error}` : 'تعذر النشر على تليغرام — تأكد من الإنترنت', 'warning');
        return false;
    } catch (e) {
        return false;
    }
}

let broadcastImageBlob = null;
let broadcastImagePreviewUrl = '';

function clearBroadcastImage() {
    if (broadcastImagePreviewUrl) { try { URL.revokeObjectURL(broadcastImagePreviewUrl); } catch (e) {} }
    broadcastImageBlob = null;
    broadcastImagePreviewUrl = '';
    const inp = document.getElementById('broadcast-image-input');
    const wrap = document.getElementById('broadcast-image-preview-wrap');
    const prev = document.getElementById('broadcast-image-preview');
    const btn = document.getElementById('broadcast-image-picker-btn');
    if (inp) inp.value = '';
    if (prev) prev.src = '';
    if (wrap) wrap.classList.add('hidden');
    if (btn) btn.classList.remove('hidden');
}

async function handleBroadcastImageSelect(e) {
    const file = e.target && e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
        showToast('يرجى اختيار ملف صورة فقط', 'error');
        clearBroadcastImage();
        return;
    }
    try {
        const blob = await compressImageToBlob(file, 1000, 0.78);
        if (broadcastImagePreviewUrl) { try { URL.revokeObjectURL(broadcastImagePreviewUrl); } catch (er) {} }
        broadcastImageBlob = blob;
        broadcastImagePreviewUrl = URL.createObjectURL(blob);
        const wrap = document.getElementById('broadcast-image-preview-wrap');
        const prev = document.getElementById('broadcast-image-preview');
        const lbl = document.getElementById('broadcast-image-size-label');
        const btn = document.getElementById('broadcast-image-picker-btn');
        if (prev) prev.src = broadcastImagePreviewUrl;
        if (lbl) lbl.innerText = `${Math.max(1, Math.round(blob.size / 1024))} KB • جاهزة للبث ✓`;
        if (wrap) wrap.classList.remove('hidden');
        if (btn) btn.classList.add('hidden');
    } catch (err) {
        showToast('تعذر معالجة الصورة', 'error');
        clearBroadcastImage();
    }
}

async function adminPostItemToTelegram(itemId) {
    const item = appItems.find(i => i.id === itemId);
    if (!item || !isStaff()) return;
    showToast('جاري النشر على قناة تليغرام...');
    const tgBody = (item.price ? `💰 السعر: ${item.price}\n` : '') + (item.desc || '');
    const deepLink = `https://qurayya-smart.github.io/?cat=${encodeURIComponent(item.category || 'directory')}&item=${encodeURIComponent(item.id)}`;
    const ok = await postToTelegramChannel({
        mode: 'item',
        tag: item.tag,
        title: item.title,
        body: tgBody,
        author: item.author || '',
        phone: (item.phone && item.phone !== 'غير محدد') ? item.phone : '',
        location: item.location,
        deepLink,
        images: getItemImages(item)
    });
    if (ok) {
        logStaffActivity(`نشر على تليغرام: ${item.title}`);
        showToast('تم النشر على قناة تليغرام القريّا الذكي ✓');
    }
}

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
    return outputArray;
}

async function initFcmBackgroundPush(forceResubscribe = false) {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
    if (!('Notification' in window) || Notification.permission !== 'granted') return null;
    try {
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        let subJson = sub ? sub.toJSON() : null;
        if (forceResubscribe || !sub || !subJson || !subJson.endpoint || !subJson.keys || !subJson.keys.p256dh || !subJson.keys.auth) {
            if (sub) { try { await sub.unsubscribe(); } catch (uErr) {} }
            sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
            });
            subJson = sub ? sub.toJSON() : null;
        }
        if (subJson && subJson.endpoint && subJson.keys) {
            const devKey = 'dev_' + subJson.endpoint.slice(-24).replace(/[^a-zA-Z0-9_-]/g, '');
            await fetch(`${FIREBASE_DB_URL}/qurayya_v4/push_subs/${devKey}.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ endpoint: subJson.endpoint, keys: subJson.keys, updatedAt: Date.now() })
            });
        }
        return subJson;
    } catch (e) {
        return null;
    }
}

async function refreshAndTestMyPush() {
    if (!('Notification' in window)) { showToast('جهازك لا يدعم إشعارات النظام', 'warning'); return; }
    if (Notification.permission !== 'granted') {
        await toggleDevicePushNotifications();
        return;
    }
    showToast('جاري تنشيط اشتراك جهازك بالإشعارات...');
    const sub = await initFcmBackgroundPush(true);
    playStrongAlertFeedback(false);
    await showRealOSNotification('اختبار إشعار خاص بجهازك ✓', 'إشعارات القريّا الذكي تعمل بنجاح على جهازك (لم يُرسل لأي مستخدم آخر).', false);
    showToast(sub ? 'تم تنشيط اشتراك جهازك وإرسال إشعار تجريبي خاص بك ✓' : 'تم إرسال إشعار محلي — تأكد من إلغاء تقييد البطارية للتطبيق', sub ? 'success' : 'warning');
}

async function sendBackgroundPushViaWorker(title, body, isEmergency = false, imageUrl = '', url = '') {
    if (!isStaff() || !(await ensureFreshToken())) return { ok: false, sent: 0, total: 0 };
    const BATCH_LIMIT = 35;
    let offset = 0, totalSent = 0, totalCleaned = 0, totalSubs = 0, anyOk = false;
    try {
        for (let step = 0; step < 30; step++) {
            const res = await fetch(PUSH_WORKER_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    idToken: authSession.idToken,
                    uid: authSession.uid,
                    title,
                    body,
                    isEmergency,
                    imageUrl: safeImgUrl(imageUrl),
                    url: url || './',
                    offset,
                    limit: BATCH_LIMIT
                })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.ok) break;
            anyOk = true;
            totalSent += Number(data.sent || 0);
            totalCleaned += Number(data.cleaned || 0);
            if (typeof data.total === 'number') totalSubs = data.total;
            if (data.done || data.nextOffset === null || data.nextOffset === undefined || data.nextOffset <= offset) break;
            offset = Number(data.nextOffset);
        }
        if (anyOk) {
            appPushSubsCount = Math.max(0, totalSubs - totalCleaned);
            renderBroadcastSubsCount();
            return { ok: true, sent: totalSent, total: totalSubs };
        }
    } catch (e) {}
    return { ok: false, sent: 0, total: 0 };
}

function esc(s) {
    return String(s !== null && s !== undefined ? s : '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function safeId(s) {
    return String(s !== null && s !== undefined ? s : '').replace(/[^a-zA-Z0-9_:-]/g, '');
}

const DEFAULT_ITEMS = [];

const DEFAULT_EMERGENCY = [
    { id: 'emg-1', title: 'الإسعاف والطوارئ', subtitle: 'رقم الطوارئ الرسمي', phone: '110', highlight: true },
    { id: 'emg-2', title: 'الإطفاء / الدفاع المدني', subtitle: 'طوارئ الحرائق والإنقاذ', phone: '113', highlight: false },
    { id: 'emg-3', title: 'الهلال الأحمر العربي السوري', subtitle: 'إسعاف الحالات الحرجة', phone: '133', highlight: false },
    { id: 'emg-4', title: 'طوارئ الكهرباء', subtitle: 'الإبلاغ عن الأعطال العامة', phone: '117', highlight: false }
];

const DEFAULT_PULSE = {
    pharmacy: 'بانتظار التحديث اليومي', pharmacyLoc: 'يحدّثه المشرف يومياً',
    transport: 'بانتظار التحديث', transportSub: 'كراج القريّا والمواصلات',
    water: 'بانتظار التحديث', waterSub: 'برنامج ضخ الأحياء',
    bread: 'بانتظار التحديث اليومي',
    tanker: 'بانتظار التحديث اليومي',
    gas: 'بانتظار التحديث اليومي',
    amp: 'بانتظار التحديث اليومي',
    updatedAtTs: 0,
    updatedBy: 'إدارة القريّا الذكي'
};

const DEFAULT_NOTIFICATIONS = [
    { id: 'notif-1', type: 'service', title: 'أهلاً بك في القريّا الذكي 🌿', time: 'اليوم', body: 'دليلك اليومي للخدمات، الصيدليات المناوبة، المواصلات، وعروض أهالي المدينة.', read: false }
];

let appItems = [], appPendingItems = [], appReports = [], appNotifications = [], appEmergencyContacts = [], appMessages = [], appPhonebook = [];
let appRegisteredUsers = [];
let appPushSubsCount = 0;
let appCityPulse = { ...DEFAULT_PULSE };
let appStaffUids = {};
let appStaffMeta = { ownerEmail: '', directive: 'مرحباً بفريق الإشراف! تأكد من تحديث الصيدلية المناوبة والمياه يومياً.', directiveTime: 'محدّث', directiveReplies: [], moderators: [], activityLog: [] };
let userFavorites = [], userVotedIds = [], myLocalSubmissions = [], myDeletedItemIds = safeGet('qurayya_my_deleted_ids', []), mySoldItemIds = safeGet('qurayya_my_sold_ids', []), readNotifIds = safeGet('qurayya_read_notif_ids', []), lastReadNotifTs = Number(safeGet('qurayya_last_read_notif_ts', 0)) || 0, readMessageIds = safeGet('qurayya_read_msg_ids', []), seenMessageIds = safeGet('qurayya_seen_msg_ids', null);
let currentUser = null, authSession = null, anonSession = null, devicePushEnabled = false;
let currentModalSection = 'directory', currentModalFilter = 'الكل', currentModalHood = 'الكل', lastSeenNotifId = '', uniqueVisitorsCount = 1;
let pendingActionAfterRegister = null;
let activeChatPartner = null;
let pendingDeepLink = (() => {
    try {
        const sp = new URLSearchParams(window.location.search || '');
        const item = (sp.get('item') || '').trim();
        const cat = (sp.get('cat') || '').trim();
        return (item || cat) ? { item, cat } : null;
    } catch (e) { return null; }
})();

function tryHandlePendingDeepLink() {
    if (!pendingDeepLink) return;
    const { item, cat } = pendingDeepLink;
    if (item) {
        const found = appItems.find(i => i && (i.id === item || safeId(i.id) === safeId(item)));
        if (!found) return;
        pendingDeepLink = null;
        openSectionModal(found.category || cat || 'directory', 'الكل');
        setTimeout(() => {
            const card = document.querySelector(`[data-item-card="${safeId(found.id)}"]`);
            if (card) {
                if (card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                card.classList.add('ring-2', 'ring-emerald-400', 'ring-offset-2');
                setTimeout(() => card.classList.remove('ring-2', 'ring-emerald-400', 'ring-offset-2'), 3500);
            }
        }, 180);
    } else if (cat) {
        pendingDeepLink = null;
        openSectionModal(cat, 'الكل');
    }
    try { if (window.history && window.history.replaceState) window.history.replaceState(null, '', window.location.pathname); } catch (e) {}
}

function safeGet(k, fb) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch (e) { return fb; } }
function safeSetLocal(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function isStaff() { return Boolean(authSession && authSession.idToken); }
function isOwner() { return Boolean(authSession && authSession.role === 'owner'); }
function getOrCreateStaffDeviceId() {
    try {
        let id = localStorage.getItem('qurayya_staff_device_id_v1');
        if (!id) {
            id = 'dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
            localStorage.setItem('qurayya_staff_device_id_v1', id);
        }
        return id;
    } catch (e) { return 'dev-mem-' + Date.now().toString(36); }
}
function getShortDeviceLabel() {
    try {
        const ua = navigator.userAgent || '';
        if (/Android/i.test(ua)) return 'أندرويد';
        if (/iPhone|iPad|iPod/i.test(ua)) return 'آيفون/آيباد';
        if (/Windows|Macintosh|Linux/i.test(ua)) return 'كمبيوتر';
    } catch (e) {}
    return 'جهاز آخر';
}
function generateStaffSessionId() {
    return 'sess-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}
function authQuery() { return authSession && authSession.idToken ? `?auth=${encodeURIComponent(authSession.idToken)}` : ''; }

function getActiveAuthUid() {
    if (isStaff() && authSession.uid) return authSession.uid;
    return (anonSession && anonSession.uid) ? anonSession.uid : '';
}

function getActiveAuthToken() {
    if (isStaff() && authSession.idToken) return authSession.idToken;
    return (anonSession && anonSession.idToken) ? anonSession.idToken : '';
}

async function ensureAnonSession() {
    if (isStaff()) {
        if (await ensureFreshToken()) return { uid: authSession.uid, idToken: authSession.idToken };
        return null;
    }
    if (!anonSession) anonSession = safeGet('qurayya_anon_session_v1', null);
    if (anonSession && anonSession.uid && anonSession.idToken && anonSession.expiresAt && Date.now() < anonSession.expiresAt) {
        if (currentUser && !currentUser.anonUid) { currentUser.anonUid = anonSession.uid; safeSetLocal('qurayya_user_profile_v3', currentUser); }
        return anonSession;
    }
    if (anonSession && anonSession.refreshToken) {
        try {
            const r = await fetch(`${SECURE_TOKEN_URL}?key=${FIREBASE_API_KEY}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(anonSession.refreshToken)}`
            });
            const d = await r.json();
            if (r.ok && d.id_token) {
                anonSession = {
                    uid: d.user_id || anonSession.uid,
                    idToken: d.id_token,
                    refreshToken: d.refresh_token || anonSession.refreshToken,
                    expiresAt: Date.now() + (Number(d.expires_in || 3600) - 120) * 1000
                };
                safeSetLocal('qurayya_anon_session_v1', anonSession);
                if (currentUser) { currentUser.anonUid = anonSession.uid; safeSetLocal('qurayya_user_profile_v3', currentUser); }
                return anonSession;
            }
        } catch (e) {}
    }
    try {
        const res = await fetch(`${AUTH_BASE}/accounts:signUp?key=${FIREBASE_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ returnSecureToken: true })
        });
        const d = await res.json();
        if (res.ok && d.idToken && d.localId) {
            anonSession = {
                uid: d.localId,
                idToken: d.idToken,
                refreshToken: d.refreshToken || '',
                expiresAt: Date.now() + (Number(d.expiresIn || 3600) - 120) * 1000
            };
            safeSetLocal('qurayya_anon_session_v1', anonSession);
            if (currentUser) { currentUser.anonUid = anonSession.uid; safeSetLocal('qurayya_user_profile_v3', currentUser); }
            return anonSession;
        }
    } catch (e) {}
    return null;
}

async function pullPrivateUserChats() {
    try {
        if (isStaff()) {
            if (!(await ensureFreshToken())) return;
            const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/user_chats.json${authQuery()}`);
            if (!res.ok) return;
            const rootObj = await res.json();
            const byId = new Map();
            if (rootObj && typeof rootObj === 'object') {
                Object.entries(rootObj).forEach(([mailboxUid, msgsObj]) => {
                    if (!msgsObj || typeof msgsObj !== 'object') return;
                    Object.values(msgsObj).forEach(m => {
                        if (!m || !m.id) return;
                        if (!byId.has(m.id)) byId.set(m.id, { ...m, _mailboxUid: mailboxUid });
                    });
                });
            }
            appMessages = Array.from(byId.values()).sort((a, b) => (b.ts || 0) - (a.ts || 0));
            safeSetLocal('qurayya_v4_msgs', appMessages);
            checkAndNotifyNewIncomingMessages();
            return;
        }
        const sess = await ensureAnonSession();
        if (!sess || !sess.uid || !sess.idToken) return;
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/user_chats/${encodeURIComponent(sess.uid)}.json?auth=${encodeURIComponent(sess.idToken)}`);
        if (!res.ok) return;
        const mObj = await res.json();
        appMessages = (mObj && typeof mObj === 'object')
            ? Object.values(mObj).filter(m => m && m.id).map(m => ({ ...m, _mailboxUid: sess.uid })).sort((a, b) => (b.ts || 0) - (a.ts || 0))
            : [];
        safeSetLocal('qurayya_v4_msgs', appMessages);
        checkAndNotifyNewIncomingMessages();
    } catch (e) {}
}

const STAFF_SESSION_KEY = 'qurayya_staff_session_v1';
function saveStaffSession() {
    try {
        if (authSession && authSession.uid && authSession.idToken) {
            safeSetLocal(STAFF_SESSION_KEY, authSession);
        } else {
            localStorage.removeItem(STAFF_SESSION_KEY);
        }
    } catch (e) {}
}

async function ensureFreshToken() {
    if (!authSession || !authSession.idToken) return false;
    if (authSession.expiresAt && Date.now() < authSession.expiresAt) return true;
    if (!authSession.refreshToken) return true;
    try {
        const res = await fetch(`${SECURE_TOKEN_URL}?key=${FIREBASE_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(authSession.refreshToken)}`
        });
        const data = await res.json();
        if (!res.ok || !data.id_token) {
            if (res.status === 400 || res.status === 401 || res.status === 403) {
                authSession = null;
                saveStaffSession();
                const chip = document.getElementById('admin-status-chip');
                const panel = document.getElementById('admin-dashboard-panel');
                if (chip) chip.classList.add('hidden');
                if (panel) panel.classList.add('hidden');
            }
            showToast('انتهت جلسة الإدارة، يرجى إعادة تسجيل الدخول لحفظ التعديلات', 'error');
            return false;
        }
        authSession.idToken = data.id_token;
        authSession.refreshToken = data.refresh_token || authSession.refreshToken;
        authSession.expiresAt = Date.now() + (Number(data.expires_in || 3600) - 120) * 1000;
        saveStaffSession();
        return true;
    } catch (e) { return false; }
}

async function restoreStaffSessionOnBoot() {
    const saved = safeGet(STAFF_SESSION_KEY, null);
    if (!saved || !saved.uid || !saved.idToken || (saved.role !== 'owner' && saved.role !== 'moderator')) return;
    authSession = saved;
    const panel = document.getElementById('admin-dashboard-panel');
    if (panel) panel.classList.remove('hidden');
    applyStaffPermissionsUI();
    try {
        const ok = await ensureFreshToken();
        if (!ok || !authSession) return;
        const staffRes = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/staff/${encodeURIComponent(authSession.uid)}.json${authQuery()}`);
        if (staffRes.ok) {
            const staffRole = await staffRes.json();
            if (staffRole !== 'owner' && staffRole !== 'mod') {
                logoutAdmin(true);
                return;
            }
            authSession.role = staffRole === 'owner' ? 'owner' : 'moderator';
        }
        await pullPrivateStaffData();
        if (authSession && authSession.role === 'moderator') {
            const mod = (appStaffMeta.moderators || []).find(m => (m.email || '').toLowerCase() === (authSession.email || '').toLowerCase());
            if (mod && mod.active === false) {
                logoutAdmin(true);
                showToast('حساب المشرف موقوف من المالك', 'error');
                return;
            }
            if (mod) {
                authSession.name = mod.name || authSession.name;
                authSession.perms = mod.perms || authSession.perms;
            }
        }
        saveStaffSession();
        applyStaffPermissionsUI();
        await pullPrivateUserChats();
        updateAllViews();
    } catch (e) {}
}

function applyDarkMode(isDark) {
    document.documentElement.classList.toggle('dark', isDark);
    const icon = document.getElementById('dark-mode-icon');
    if (icon) icon.innerText = isDark ? 'light_mode' : 'dark_mode';
}
function toggleDarkMode() {
    const next = !document.documentElement.classList.contains('dark');
    applyDarkMode(next); safeSetLocal('qurayya_dark_mode', next);
    showToast(next ? 'تم تفعيل الوضع الليلي 🌙' : 'تم التبديل للوضع النهاري ☀️');
}

let lastPublicWriteTs = 0;
async function pushPublicDataToCloud() {
    if (!isStaff()) return false;
    if (!(await ensureFreshToken())) return false;
    lastPublicWriteTs = Date.now();
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/public.json${authQuery()}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: appItems, itemsCount: appItems.length, notifications: appNotifications, notifsCount: appNotifications.length, emergency: appEmergencyContacts, pulse: appCityPulse, updatedAt: Date.now() })
        });
        if (!res.ok) throw new Error('Auth/Rules rejected');
        lastPublicWriteTs = Date.now();
        updateCloudBadge(true, 'تم الحفظ والمزامنة ✓');
        return true;
    } catch (e) {
        updateCloudBadge(false, 'فشل الحفظ — تأكد من تسجيل الدخول وصلاحياتك');
        showToast('تعذّر الحفظ على السحابة — أعد تسجيل الدخول', 'error');
        return false;
    }
}

let lastStaffMetaWriteTs = 0;
async function pushStaffMetaToCloud() {
    if (!isStaff()) return;
    if (!(await ensureFreshToken())) return;
    lastStaffMetaWriteTs = Date.now();
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/staff_meta.json${authQuery()}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(appStaffMeta)
        });
        if (!res.ok) showToast('تعذّر حفظ بيانات المشرفين — جدّد تسجيل الدخول', 'error');
        lastStaffMetaWriteTs = Date.now();
    } catch (e) {}
}

async function pullPublicFromCloud(silent = false) {
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/public.json`);
        if (res.ok) {
            const data = await res.json();
            if (data && (Date.now() - lastPublicWriteTs > 8000)) {
                if (Array.isArray(data.items)) {
                    appItems = data.items; safeSetLocal('qurayya_v4_items', appItems);
                } else if (data.itemsCount === 0 || data.updatedAt) {
                    appItems = []; safeSetLocal('qurayya_v4_items', []);
                }
                if (Array.isArray(data.emergency)) {
                    appEmergencyContacts = data.emergency; safeSetLocal('qurayya_v4_emg', appEmergencyContacts);
                }
                if (data.pulse) { appCityPulse = { ...DEFAULT_PULSE, ...data.pulse }; safeSetLocal('qurayya_v4_pulse', appCityPulse); }
                if (Array.isArray(data.notifications)) {
                    const syncedNotifs = data.notifications.map(n => ({ ...n, read: isNotifRead(n) }));
                    const newest = syncedNotifs[0];
                    const newestKey = newest ? getNotifKey(newest) : '';
                    if (newest && lastSeenNotifId && newestKey !== lastSeenNotifId) {
                        lastSeenNotifId = newestKey; appNotifications = syncedNotifs; safeSetLocal('qurayya_v4_notifs', appNotifications);
                        if (devicePushEnabled && !isNotifRead(newest)) { playStrongAlertFeedback(newest.type === 'emergency'); showLivePushBanner(newest.title, newest.body); showRealOSNotification(newest.title, newest.body, newest.type === 'emergency'); }
                    } else {
                        if (newest) lastSeenNotifId = newestKey;
                        appNotifications = syncedNotifs; safeSetLocal('qurayya_v4_notifs', appNotifications);
                    }
                    if (currentActiveTab === 'notifications') markAllNotificationsRead(true);
                } else if (data.notifsCount === 0 || data.updatedAt) {
                    appNotifications = []; safeSetLocal('qurayya_v4_notifs', []);
                }
            }
        }
        const statsRes = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/stats/uniqueVisitors.json`);
        if (statsRes.ok) { const v = await statsRes.json(); if (typeof v === 'number' && v >= 1) { uniqueVisitorsCount = Math.max(uniqueVisitorsCount, v); renderVisitorBadge(); } }
        try {
            const pbRes = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/public_phonebook.json`);
            if (pbRes.ok) {
                const pbObj = await pbRes.json();
                appPhonebook = normalizePhonebookList(pbObj);
                safeSetLocal('qurayya_v4_phonebook', appPhonebook);
            }
        } catch (pbErr) {}
        await pullPrivateUserChats();
        if (isStaff()) await pullPrivateStaffData();
        updateAllViews();
        updateCloudBadge(true, 'متصل ومحدّث الآن ✓');
        if (!silent) showToast('تمت المزامنة بنجاح ✓');
    } catch (e) { updateCloudBadge(false, 'وضع عدم الاتصال — عرض آخر نسخة محفوظة'); }
}

async function pullPrivateStaffData(isFreshLogin = false) {
    if (!isStaff()) return;
    if (!(await ensureFreshToken())) return;
    try {
        const [pRes, rRes, sRes, uRes, regRes, subRes] = await Promise.all([
            fetch(`${FIREBASE_DB_URL}/qurayya_v4/private_pending.json${authQuery()}`),
            fetch(`${FIREBASE_DB_URL}/qurayya_v4/reports.json${authQuery()}`),
            fetch(`${FIREBASE_DB_URL}/qurayya_v4/staff_meta.json${authQuery()}`),
            isOwner() ? fetch(`${FIREBASE_DB_URL}/qurayya_v4/staff.json${authQuery()}`) : Promise.resolve({ ok: false }),
            fetch(`${FIREBASE_DB_URL}/qurayya_v4/users.json${authQuery()}`),
            fetch(`${FIREBASE_DB_URL}/qurayya_v4/push_subs.json${authQuery()}`)
        ]);
        if (pRes.ok) { const pObj = await pRes.json(); appPendingItems = pObj ? Object.entries(pObj).map(([k, v]) => ({ ...v, _fbKey: k })).sort((a, b) => (b.ts || 0) - (a.ts || 0)) : []; }
        if (rRes.ok) { const rObj = await rRes.json(); appReports = rObj ? Object.entries(rObj).map(([k, v]) => ({ ...v, _fbKey: k })).sort((a, b) => (b.ts || 0) - (a.ts || 0)) : []; }
        if (sRes.ok && (Date.now() - lastStaffMetaWriteTs > 5000)) {
            const sm = await sRes.json();
            if (sm) appStaffMeta = { ...appStaffMeta, ...sm, directiveReplies: Array.isArray(sm.directiveReplies) ? sm.directiveReplies : [], moderators: Array.isArray(sm.moderators) ? sm.moderators : [], activityLog: Array.isArray(sm.activityLog) ? sm.activityLog : [] };
            if (authSession && authSession.role === 'moderator' && !isFreshLogin) {
                const _m = (appStaffMeta.moderators || []).find(m => (m.email || '').trim().toLowerCase() === (authSession.email || '').trim().toLowerCase());
                if (_m && _m.active === false) { logoutAdmin(true); showToast('حساب المشرف موقوف من المالك', 'error'); return; }
                if (_m) {
                    if (!_m.activeSessionId) {
                        const _bindSess = authSession.sessionId || generateStaffSessionId();
                        const _devId = authSession.deviceId || getOrCreateStaffDeviceId();
                        authSession.sessionId = _bindSess;
                        authSession.deviceId = _devId;
                        _m.activeSessionId = _bindSess;
                        _m.lastDeviceId = _devId;
                        _m.lastDeviceLabel = getShortDeviceLabel();
                        lastStaffMetaWriteTs = Date.now();
                        pushStaffMetaToCloud();
                    } else if (!authSession.sessionId || _m.activeSessionId !== authSession.sessionId) {
                        logoutAdmin(true);
                        showToast('تم تسجيل الخروج لأن حسابك فُتح من جهاز آخر 🔒', 'warning');
                        return;
                    }
                }
                const _nextPerms = (_m && _m.perms) ? _m.perms : {};
                const _prevSig = JSON.stringify(authSession.perms || {});
                const _nextSig = JSON.stringify(_nextPerms);
                if (_m && _m.name) authSession.name = _m.name;
                authSession.perms = _nextPerms;
                saveStaffSession();
                if (_prevSig !== _nextSig) applyStaffPermissionsUI();
            }
            renderStaffDirectiveBox();
        }
        if (uRes && uRes.ok) { const uObj = await uRes.json(); if (uObj && typeof uObj === 'object') appStaffUids = uObj; }
        if (regRes && regRes.ok) {
            const regObj = await regRes.json();
            appRegisteredUsers = regObj && typeof regObj === 'object'
                ? Object.entries(regObj).map(([k, v]) => ({ ...(v || {}), id: (v && v.id) || k })).filter(x => x && x.name && x.name !== 'زائر جديد').sort((a, b) => (b.joinedAt || 0) - (a.joinedAt || 0))
                : [];
        }
        if (subRes && subRes.ok) {
            const subObj = await subRes.json();
            appPushSubsCount = (subObj && typeof subObj === 'object') ? Object.values(subObj).filter(v => v && v.endpoint && v.keys).length : 0;
            renderBroadcastSubsCount();
        }
    } catch (e) {}
}

function updateCloudBadge(ok, msg) {
    const dot = document.getElementById('cloud-status-dot'), lbl = document.getElementById('cloud-status-label');
    if (dot) dot.className = ok ? 'w-2.5 h-2.5 rounded-full bg-emerald-500 pulse-dot' : 'w-2.5 h-2.5 rounded-full bg-amber-500';
    if (lbl && msg) lbl.innerText = msg;
}

async function registerUniqueDailyVisit() {
    const todayKey = 'qurayya_unique_visit_' + new Date().toISOString().slice(0, 10);
    uniqueVisitorsCount = safeGet('qurayya_v4_unique_count', 1);
    renderVisitorBadge();
    if (safeGet(todayKey, false)) return;
    safeSetLocal(todayKey, true);
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/stats/uniqueVisitors.json`);
        const cur = res.ok ? (await res.json()) : 0;
        const next = (typeof cur === 'number' && cur >= 0 ? cur : 0) + 1;
        uniqueVisitorsCount = next; safeSetLocal('qurayya_v4_unique_count', next); renderVisitorBadge();
        await fetch(`${FIREBASE_DB_URL}/qurayya_v4/stats/uniqueVisitors.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) });
    } catch (e) {}
}
function renderVisitorBadge() { const el = document.getElementById('visitor-count-badge'); if (el) el.innerText = Number(uniqueVisitorsCount || 1).toLocaleString('en-US'); }


let currentActiveTab = 'home';
function isModalOpen(id) {
    const el = document.getElementById(id);
    return Boolean(el && !el.classList.contains('hidden'));
}
function hasAnyOpenOverlay() {
    const modalIds = [
        'image-lightbox-modal', 'welcome-register-modal', 'chat-thread-modal',
        'report-modal', 'legal-modal', 'install-guide-modal', 'admin-login-modal',
        'fx-calc-modal', 'weather-radar-modal', 'emergency-modal', 'daily-prices-modal', 'submit-modal', 'phonebook-modal', 'section-modal'
    ];
    if (modalIds.some(isModalOpen)) return true;
    const sBox = document.getElementById('salouhi-results-box');
    if (sBox && !sBox.classList.contains('hidden')) return true;
    return currentActiveTab !== 'home';
}
function ensureBackGuardState() {
    try {
        if (window.history && (!window.history.state || !window.history.state.qurayyaGuard)) {
            window.history.pushState({ qurayyaGuard: true }, '');
        }
    } catch (e) {}
}
function closeTopmostOverlayOrReturnHome() {
    const closeOrder = [
        ['image-lightbox-modal', closeImageLightbox],
        ['welcome-register-modal', dismissWelcomeRegisterModal],
        ['chat-thread-modal', closeDirectMessageModal],
        ['report-modal', closeReportModal],
        ['legal-modal', closeLegalModal],
        ['install-guide-modal', closeInstallGuideModal],
        ['admin-login-modal', closeAdminLoginModal],
        ['fx-calc-modal', closeFxCalcModal],
        ['weather-radar-modal', closeWeatherRadarModal],
        ['emergency-modal', closeEmergencyModal],
        ['daily-prices-modal', closeDailyPricesModal],
        ['submit-modal', closeSubmitModal],
        ['phonebook-modal', closePhonebookModal],
        ['section-modal', closeSectionModal]
    ];
    for (const [id, fn] of closeOrder) {
        if (isModalOpen(id)) {
            fn();
            return true;
        }
    }
    const sBox = document.getElementById('salouhi-results-box');
    if (sBox && !sBox.classList.contains('hidden')) {
        if (typeof clearSalouhiSearch === 'function') clearSalouhiSearch();
        else sBox.classList.add('hidden');
        return true;
    }
    if (currentActiveTab !== 'home') {
        switchTab('home', 0);
        return true;
    }
    return false;
}
function initMobileBackNavigation() {
    try {
        if (window.history && (!window.history.state || !window.history.state.qurayyaBase)) {
            window.history.replaceState({ qurayyaBase: true }, '');
        }
    } catch (e) {}
    window.addEventListener('popstate', () => {
        const handled = closeTopmostOverlayOrReturnHome();
        if (handled && hasAnyOpenOverlay()) {
            ensureBackGuardState();
        }
    });
}

let lastHomeRefreshTapTs = 0;
function handleHomeNavTap() {
    switchTab('home', 0);
    const storiesEl = document.getElementById('home-stories-bar');
    if (storiesEl && typeof storiesEl.scrollIntoView === 'function') {
        try { storiesEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { window.scrollTo({ top: 0, behavior: 'smooth' }); }
    } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    const now = Date.now();
    if (now - lastHomeRefreshTapTs >= 3000) {
        lastHomeRefreshTapTs = now;
        if (typeof window._triggerCitadelRefresh === 'function') {
            window._triggerCitadelRefresh();
        } else {
            Promise.resolve(pullPublicFromCloud(true)).then(() => {
                if (isStaff()) pullPrivateStaffData();
                updateAllViews();
            }).catch(() => {});
        }
    }
}

function switchTab(tabId, navIndex) {
    currentActiveTab = tabId;
    if (tabId !== 'home') ensureBackGuardState();
    document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));
    const target = document.getElementById('view-' + tabId);
    if (target) target.classList.add('active');
    const title = document.getElementById('header-title');
    if (tabId === 'home') title.innerText = 'القريّا الذكي';
    else if (tabId === 'notifications') {
        title.innerText = 'التنبيهات';
        markAllNotificationsRead(true);
    } else if (tabId === 'profile') title.innerText = isStaff() ? (isOwner() ? 'لوحة المالك' : 'لوحة المشرف') : 'حسابي';
    else if (tabId === 'offline') title.innerText = 'طوارئ وبلا إنترنت';
    const spot = document.getElementById('spotlight-indicator');
    if (spot) spot.style.right = (navIndex * 20) + '%';
    document.querySelectorAll('.nav-pill-btn').forEach((btn, idx) => {
        const isAct = idx === navIndex; btn.classList.toggle('active', isAct);
        const ic = btn.querySelector('.nav-icon'); if (ic) ic.classList.toggle('icon-filled', isAct);
    });
    if (window.scrollY > 40) {
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    }
}

function showToast(msg, type = 'success') {
    const c = document.getElementById('toast-container'), d = document.createElement('div');
    if (!c) return;
    d.className = `${type === 'error' ? 'bg-error text-white' : (type === 'warning' ? 'bg-amber-600 text-white' : 'bg-deep-forest text-emerald-300 border border-emerald-500/40')} toast-item px-4 py-3 rounded-2xl shadow-xl text-xs font-bold pointer-events-auto`;
    d.innerText = msg; c.appendChild(d);
    setTimeout(() => { d.classList.add('toast-leave'); setTimeout(() => d.remove(), 260); }, 3200);
}

function playStrongAlertFeedback(isEmergency = false) {
    try { if (navigator.vibrate) navigator.vibrate(isEmergency ? [250, 100, 250] : [180, 80, 180]); } catch (e) {}
    try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ctx = new AC(), now = ctx.currentTime;
        [659.25, 880, 1046.5].forEach((f, i) => {
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.frequency.setValueAtTime(f, now + i * 0.12); g.gain.setValueAtTime(0.18, now + i * 0.12); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.22);
            o.connect(g); g.connect(ctx.destination); o.start(now + i * 0.12); o.stop(now + i * 0.12 + 0.22);
        });
    } catch (e) {}
}

function showLivePushBanner() {}
function dismissLivePushBanner() {}

async function showRealOSNotification(title, body, isEmergency = false, imageUrl = '') {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opts = { body, icon: './icon-192.png', badge: './icon-192.png', dir: 'rtl', lang: 'ar', vibrate: isEmergency ? [250, 100, 250] : [180, 80, 180], tag: 'qurayya-' + Date.now(), renotify: true };
    if (imageUrl) opts.image = imageUrl;
    try {
        if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.ready;
            if (reg && reg.showNotification) { await reg.showNotification('القريّا الذكي: ' + title, opts); return; }
        }
        new Notification('القريّا الذكي: ' + title, opts);
    } catch (e) {
        try { new Notification('القريّا الذكي: ' + title, { body }); } catch (err) {}
    }
}

function triggerDevicePushNotification(title, body, isEmergency = false, imageUrl = '', url = '', sendToAllBackground = true) {
    const cleanImg = safeImgUrl(imageUrl);
    const n = { id: 'notif-' + Date.now(), ts: Date.now(), type: isEmergency ? 'emergency' : 'service', title, time: new Date().toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' }), body, imageUrl: cleanImg, url: url || '', read: false };
    lastSeenNotifId = n.id; appNotifications.unshift(n); safeSetLocal('qurayya_v4_notifs', appNotifications);
    if (isStaff()) {
        pushPublicDataToCloud();
        if (sendToAllBackground) {
            sendBackgroundPushViaWorker(title, body, isEmergency, cleanImg, url || './').catch(() => {});
        }
    }
    renderNotifications();
    if (devicePushEnabled) {
        playStrongAlertFeedback(isEmergency); showLivePushBanner(title, body);
        if (!(isStaff() && sendToAllBackground)) {
            showRealOSNotification(title, body, isEmergency, cleanImg);
        }
    }
}

async function toggleDevicePushNotifications() {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (isIOS && !isStandalone) {
        showToast('على آيفون: ثبّت التطبيق على الشاشة الرئيسية أولاً من زر المشاركة لتعمل الإشعارات', 'warning');
        openInstallGuideModal(); return;
    }
    if (!('Notification' in window)) {
        devicePushEnabled = !devicePushEnabled; safeSetLocal('qurayya_push_enabled', devicePushEnabled);
        showToast(devicePushEnabled ? 'تم تفعيل التنبيهات داخل التطبيق ✓' : 'تم إيقاف التنبيهات', devicePushEnabled ? 'success' : 'warning');
        updatePushToggleUI(); return;
    }
    if (Notification.permission === 'denied') {
        showToast('الإشعارات محظورة من إعدادات المتصفح — فعّلها من أيقونة القفل بجانب رابط الموقع ثم أعد المحاولة', 'error');
        updatePushToggleUI(); return;
    }
    if (!devicePushEnabled || Notification.permission !== 'granted') {
        const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        if (perm === 'granted') {
            devicePushEnabled = true; safeSetLocal('qurayya_push_enabled', true);
            playStrongAlertFeedback(false);
            showLivePushBanner('تم تفعيل الإشعارات بنجاح', 'ستصلك تنبيهات المناوبات والخدمات الجديدة فور نشرها.');
            initFcmBackgroundPush();
            await showRealOSNotification('تم تفعيل الإشعارات بنجاح 🔔', 'ستصلك تنبيهات القريّا الذكي حتى عند إغلاق التطبيق.', false);
            showToast('تم تفعيل إشعارات الجهاز وإرسال إشعار تجريبي ✓');
        } else {
            devicePushEnabled = false; safeSetLocal('qurayya_push_enabled', false);
            showToast('لم يتم منح إذن الإشعارات من المتصفح', 'warning');
        }
    } else {
        devicePushEnabled = false; safeSetLocal('qurayya_push_enabled', false);
        showToast('تم إيقاف إشعارات الجهاز', 'warning');
    }
    updatePushToggleUI();
}
function dismissHomePushBanner() {
    const hb = document.getElementById('home-push-banner');
    if (hb) hb.classList.add('hidden');
    safeSetLocal('qurayya_home_push_dismissed_ts', Date.now());
}
function renderBroadcastSubsCount() {
    const el = document.getElementById('broadcast-subs-count');
    if (el) el.innerText = `${appPushSubsCount} جهاز`;
}
function updatePushToggleUI() {
    const btn = document.getElementById('push-toggle-btn');
    const card = document.getElementById('push-prompt-card');
    const homeBanner = document.getElementById('home-push-banner');
    const supported = 'Notification' in window;
    const actuallyOn = devicePushEnabled && (!supported || Notification.permission === 'granted');
    if (card) card.classList.toggle('hidden', actuallyOn);
    const activeCard = document.getElementById('push-active-status-card');
    if (activeCard) activeCard.classList.toggle('hidden', !actuallyOn);
    if (homeBanner) {
        const dismissedTs = Number(safeGet('qurayya_home_push_dismissed_ts', 0));
        const dismissedRecently = dismissedTs && (Date.now() - dismissedTs) < 7 * 24 * 3600 * 1000;
        const hideHome = !supported || actuallyOn || Notification.permission === 'denied' || dismissedRecently;
        homeBanner.classList.toggle('hidden', hideHome);
    }
    if (!btn) return;
    if (supported && Notification.permission === 'denied') {
        btn.innerText = 'محظورة بالمتصفح';
        btn.className = 'shrink-0 bg-red-500/15 text-error px-3 py-2 rounded-xl text-xs font-bold';
        return;
    }
    btn.innerText = actuallyOn ? 'مفعّل ✓' : 'تفعيل';
    btn.className = actuallyOn ? 'shrink-0 bg-emerald-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold' : 'shrink-0 bg-emerald-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold';
}

function copyTextSafe(text, toastMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(() => {});
    else { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    showToast(toastMsg);
}
function copyPhoneNumber(phone, label) { copyTextSafe(phone, `تم نسخ رقم ${label}: ${phone}`); }
function openWhatsAppChat(phone, title) {
    const d = (phone || '').replace(/[^\d]/g, ''); if (!d) { showToast('لا يوجد رقم واتساب لهذا الإعلان', 'warning'); return; }
    const intl = (d.startsWith('09') && d.length === 10) ? ('963' + d.slice(1)) : d;
    window.open(`https://wa.me/${intl}?text=${encodeURIComponent('مرحباً، أتواصل معك بخصوص إعلانك في تطبيق القريّا الذكي: ' + title)}`, '_blank', 'noopener');
}
function shareItemToWhatsApp(itemId) {
    const item = appItems.find(i => i.id === itemId); if (!item) return;
    copyTextSafe(`📍 *${item.title}*
التصنيف: ${item.tag}
الموقع: ${item.location}
التواصل: ${item.phone || 'عبر رسائل التطبيق'}
التفاصيل: ${item.desc}

عبر القريّا الذكي:
https://qurayya-smart.github.io/?cat=${encodeURIComponent(item.category || 'directory')}&item=${encodeURIComponent(item.id)}`, 'تم نسخ الإعلان للمشاركة على واتساب ✓');
}
function toggleFavorite(itemId) {
    userFavorites = userFavorites.includes(itemId) ? userFavorites.filter(id => id !== itemId) : [itemId, ...userFavorites];
    safeSetLocal('qurayya_favorites_v3', userFavorites);
    showToast(userFavorites.includes(itemId) ? 'تم الحفظ في مفضلتي ❤️' : 'تمت الإزالة من المفضلة', userFavorites.includes(itemId) ? 'success' : 'warning');
    updateAllViews();
    if (!document.getElementById('section-modal').classList.contains('hidden')) renderSectionItems();
}
function isRegisteredUser() {
    return Boolean(currentUser && currentUser.name && currentUser.name !== 'زائر جديد' && currentUser.name !== 'زائر من القريّا' && currentUser.name !== 'مواطن');
}

function requireRegisteredUser(reasonText, onDone) {
    if (isRegisteredUser() || isStaff()) {
        return true;
    }
    pendingActionAfterRegister = typeof onDone === 'function' ? onDone : null;
    const rEl = document.getElementById('wel-reason-text');
    if (rEl) rEl.innerText = reasonText || 'سجّل اسمك خلال 10 ثواني لإتمام هذه الخطوة';
    const m = document.getElementById('welcome-register-modal');
    if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    return false;
}

function upvoteItemRating(itemId) {
    if (!requireRegisteredUser('سجّل اسمك خلال 10 ثواني لتقييم هذه الخدمة ⭐', () => upvoteItemRating(itemId))) return;
    if (userVotedIds.includes(itemId)) { showToast('لقد قيّمت هذه الخدمة مسبقاً ⭐'); return; }
    const item = appItems.find(i => i.id === itemId); if (!item) return;
    item.votes = (item.votes || 1) + 1; item.rating = Math.min(5.0, Number(((item.rating || 4.8) + 0.05).toFixed(1)));
    userVotedIds.push(itemId); safeSetLocal('qurayya_voted_v3', userVotedIds);
    showToast(`شكراً لتقييمك! (${item.votes} تقييم ⭐)`);
    if (!document.getElementById('section-modal').classList.contains('hidden')) renderSectionItems();
}

function openReportModal(itemId, itemTitle) { ensureBackGuardState();
    document.getElementById('report-item-id').value = itemId; document.getElementById('report-item-title').innerText = itemTitle;
    document.getElementById('report-reason').value = 'رقم خاطئ أو لا يرد'; document.getElementById('report-notes').value = '';
    document.getElementById('report-modal').classList.remove('hidden'); document.getElementById('report-modal').classList.add('flex');
}
function closeReportModal() { document.getElementById('report-modal').classList.add('hidden'); document.getElementById('report-modal').classList.remove('flex'); }
async function submitAbuseReport(e) {
    e.preventDefault();
    const payload = { id: 'rep-' + Date.now(), itemId: document.getElementById('report-item-id').value, itemTitle: document.getElementById('report-item-title').innerText, reason: document.getElementById('report-reason').value, notes: document.getElementById('report-notes').value.trim(), reporter: currentUser ? currentUser.name : 'زائر', ts: Date.now(), time: new Date().toLocaleString('ar-SY', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) };
    let ok = false;
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/reports.json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        ok = Boolean(res && res.ok);
    } catch (err) { ok = false; }
    if (!ok) { showToast('تعذّر إرسال البلاغ — تأكد من الإنترنت وحاول مجدداً', 'error'); return; }
    closeReportModal(); showToast('تم إرسال البلاغ بسرية لفريق الإشراف ✓');
}

function updateAllViews() {
    const dirN = appItems.filter(i => i.category === 'directory').length, mkN = appItems.filter(i => i.category === 'marketplace').length, offN = appItems.filter(i => i.category === 'offers').length, trN = appItems.filter(i => i.category === 'transport').length, jbN = appItems.filter(i => i.category === 'jobs').length, inN = appItems.filter(i => i.category === 'initiatives').length;
    document.getElementById('badge-count-directory').innerText = dirN ? `${dirN} خدمات` : 'أضف أول خدمة';
    const mkBadge = document.getElementById('badge-count-marketplace'); if (mkBadge) mkBadge.innerText = mkN ? `${mkN} إعلانات` : 'أضف أول إعلان';
    document.getElementById('badge-count-offers').innerText = offN ? `${offN} عروض` : 'لا عروض اليوم';
    document.getElementById('badge-count-transport').innerText = trN ? `${trN} خطوط` : 'تحديث قريباً';
    document.getElementById('badge-count-jobs').innerText = jbN ? `${jbN} فرص` : 'لا فرص بعد';
    document.getElementById('badge-count-initiatives').innerText = inN ? `${inN} مبادرات` : 'لا مبادرات بعد';
    document.getElementById('stat-approved-count').innerText = appItems.length;
    const prunedLocalPending = myLocalSubmissions.filter(p => !appItems.some(x => x.id === p.id) && (Date.now() - (p.ts || 0) < 7 * 86400000));
    if (prunedLocalPending.length !== myLocalSubmissions.length) { myLocalSubmissions = prunedLocalPending; safeSetLocal('qurayya_my_pending', myLocalSubmissions); }
    document.getElementById('stat-pending-count').innerText = isStaff() ? appPendingItems.length : myLocalSubmissions.length;
    document.getElementById('admin-pending-num').innerText = appPendingItems.length;
    const repNum = document.getElementById('admin-reports-num'); if (repNum) repNum.innerText = appReports.length;

    const favCount = userFavorites.filter(id => appItems.some(i => i.id === id)).length;
    document.getElementById('profile-fav-count').innerText = favCount;
    const hFav = document.getElementById('header-fav-count'); hFav.innerText = favCount; hFav.classList.toggle('hidden', favCount === 0);

    const navBadge = document.getElementById('nav-admin-badge'), headDot = document.getElementById('header-pending-dot');
    const totalAlerts = appPendingItems.length + appReports.length;
    if (isStaff() && totalAlerts > 0) { navBadge.innerText = totalAlerts; navBadge.classList.remove('hidden'); headDot.classList.remove('hidden'); }
    else { navBadge.classList.add('hidden'); headDot.classList.add('hidden'); }

    const pbBadge = document.getElementById('badge-count-phonebook'); if (pbBadge) pbBadge.innerText = appPhonebook.length ? `${appPhonebook.length} رقم` : 'اختياري';
    renderHomeLatestStrip(); renderPulseAndDailyViews(); renderUserProfileCard(); renderUserMessages(); renderUserSubmissions(); renderNotifications(); renderEmergencyViews(); if (isStaff()) renderStaffDirectiveBox(); tryHandlePendingDeepLink();
    if (isStaff()) { renderAdminLists(); if (isOwner()) renderOwnerManagementPanel(); }
}

function renderPulseAndDailyViews() {
    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val || ''; };
    setTxt('pulse-pharmacy-name', appCityPulse.pharmacy); setTxt('pulse-pharmacy-sub', appCityPulse.pharmacyLoc);
    setTxt('pulse-transport-title', appCityPulse.transport); setTxt('pulse-transport-sub', appCityPulse.transportSub);
    setTxt('pulse-water-title', appCityPulse.water); setTxt('pulse-water-sub', appCityPulse.waterSub);
    const ts = appCityPulse.updatedAtTs || Date.now(), hoursOld = Math.floor((Date.now() - ts) / 3600000);
    const timeStr = new Date(ts).toLocaleString('ar-SY', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const stampEl = document.getElementById('pulse-freshness-stamp');
    if (stampEl) {
        stampEl.innerText = hoursOld >= 24 ? `⚠️ آخر تحديث منذ أكثر من يوم (${timeStr}) • بحاجة لتحديث` : `✓ آخر تحديث: ${timeStr} • بواسطة ${appCityPulse.updatedBy || 'الإدارة'}`;
        stampEl.className = hoursOld >= 24 ? 'text-[10px] text-amber-300 font-bold mt-2.5 block' : 'text-[10px] text-emerald-200/90 mt-2.5 block';
    }
    setTxt('daily-view-water', `${appCityPulse.water} — ${appCityPulse.waterSub}`); setTxt('daily-view-bread', appCityPulse.bread); setTxt('daily-view-tanker', appCityPulse.tanker); setTxt('daily-view-gas', appCityPulse.gas); setTxt('daily-view-amp', appCityPulse.amp);
    setTxt('daily-view-stamp', `آخر تحديث: ${timeStr} (${appCityPulse.updatedBy || 'الإدارة'})`);
    populateAdminDailyForm(false);
    renderFxHomeBar();
    populateAdminSpecializedForms(false);
}



let fxCalcMode = 'buy';
function formatSypNumber(n) {
    const num = Number(n);
    if (!Number.isFinite(num) || num <= 0) return '--';
    return Math.round(num).toLocaleString('en-US') + ' ل.س';
}

function renderFxHomeBar() {
    const curtain = document.getElementById('fx-curtain-overlay');
    const liveWrap = document.getElementById('fx-live-content');
    const buyEl = document.getElementById('fx-view-buy');
    const sellEl = document.getElementById('fx-view-sell');
    const timeEl = document.getElementById('fx-view-time');
    const noteEl = document.getElementById('fx-view-note');
    const partnerLbl = document.getElementById('fx-partner-label');
    const partnerLogo = document.getElementById('fx-partner-logo');
    const isCurtainOn = appCityPulse.fxCurtain !== false;
    if (curtain) curtain.classList.toggle('hidden', !isCurtainOn);
    if (liveWrap) liveWrap.classList.toggle('blur-sm', isCurtainOn);
    if (buyEl) buyEl.innerText = formatSypNumber(appCityPulse.fxBuy || 11450);
    if (sellEl) sellEl.innerText = formatSypNumber(appCityPulse.fxSell || 11550);
    if (timeEl) {
        if (appCityPulse.fxUpdatedAt) {
            const tStr = new Date(appCityPulse.fxUpdatedAt).toLocaleString('ar-SY', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
            timeEl.innerText = `آخر تحديث: ${tStr}`;
        } else {
            timeEl.innerText = 'يُحدَّث يومياً الساعة 10 صباحاً';
        }
    }
    if (noteEl) {
        const nt = String(appCityPulse.fxNote || '').trim();
        noteEl.classList.toggle('hidden', !nt);
        noteEl.innerText = nt;
    }
    const pName = String(appCityPulse.fxPartnerName || 'منيار إكستشينج').trim();
    if (partnerLbl) partnerLbl.innerText = `✓ معتمد من ${pName}`;
    if (partnerLogo) {
        const lUrl = safeImgUrl(appCityPulse.fxPartnerLogo || './icon-192.png');
        if (lUrl) { partnerLogo.src = lUrl; partnerLogo.classList.remove('hidden'); }
        else { partnerLogo.classList.add('hidden'); }
    }
}

function populateAdminSpecializedForms(force = false) {
    const setIf = (id, val) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (!el.dataset.dirtyWired) {
            el.dataset.dirtyWired = '1';
            el.addEventListener('input', () => { el.dataset.dirty = '1'; });
        }
        if (force || (el.dataset.dirty !== '1' && document.activeElement !== el)) {
            el.value = (val !== null && val !== undefined) ? val : '';
            if (force) el.dataset.dirty = '0';
        }
    };
    setIf('fx-edit-buy', appCityPulse.fxBuy || '');
    setIf('fx-edit-sell', appCityPulse.fxSell || '');
    setIf('fx-edit-note', appCityPulse.fxNote || '');
    setIf('fx-edit-partner-name', appCityPulse.fxPartnerName || 'شريك الصرافة');
    const curtChk = document.getElementById('fx-edit-curtain');
    if (curtChk) {
        if (!curtChk.dataset.dirtyWired) {
            curtChk.dataset.dirtyWired = '1';
            curtChk.addEventListener('change', () => { curtChk.dataset.dirty = '1'; });
        }
        if (force || (curtChk.dataset.dirty !== '1' && document.activeElement !== curtChk)) {
            curtChk.checked = appCityPulse.fxCurtain !== false;
            if (force) curtChk.dataset.dirty = '0';
        }
    }
    const ownerCfg = document.getElementById('fx-owner-config-wrap');
    if (ownerCfg) ownerCfg.classList.toggle('hidden', !isOwner());

    setIf('pharma-only-name', appCityPulse.pharmacy || '');
    setIf('pharma-only-loc', appCityPulse.pharmacyLoc || '');
}

function openFxCalcModal() {
    ensureBackGuardState();
    const m = document.getElementById('fx-calc-modal');
    if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    setFxCalcMode(fxCalcMode || 'buy');
    const u = document.getElementById('fx-calc-usd');
    if (u && !u.value) u.value = '100';
    calcFxFromUsd();
}
function closeFxCalcModal() {
    const m = document.getElementById('fx-calc-modal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}
function setFxCalcMode(mode) {
    fxCalcMode = mode === 'sell' ? 'sell' : 'buy';
    const bBuy = document.getElementById('fx-calc-mode-buy');
    const bSell = document.getElementById('fx-calc-mode-sell');
    if (bBuy) bBuy.className = fxCalcMode === 'buy' ? 'py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white' : 'py-2 rounded-xl text-xs font-extrabold bg-slate-100 dark:bg-slate-800';
    if (bSell) bSell.className = fxCalcMode === 'sell' ? 'py-2 rounded-xl text-xs font-extrabold bg-amber-600 text-white' : 'py-2 rounded-xl text-xs font-extrabold bg-slate-100 dark:bg-slate-800';
    const rate = getActiveFxCalcRate();
    const hint = document.getElementById('fx-calc-rate-hint');
    if (hint) hint.innerText = `السعر المعتمد (${fxCalcMode === 'buy' ? 'شراء' : 'مبيع'}): ${formatSypNumber(rate)} لكل 1$`;
    calcFxFromUsd();
}
function getActiveFxCalcRate() {
    const buy = Number(appCityPulse.fxBuy || 11450);
    const sell = Number(appCityPulse.fxSell || 11550);
    return fxCalcMode === 'sell' ? (sell > 0 ? sell : 11550) : (buy > 0 ? buy : 11450);
}
function calcFxFromUsd() {
    const usdEl = document.getElementById('fx-calc-usd'), sypEl = document.getElementById('fx-calc-syp');
    if (!usdEl || !sypEl) return;
    const v = parseFloat(usdEl.value);
    sypEl.value = (Number.isFinite(v) && v >= 0) ? Math.round(v * getActiveFxCalcRate()) : '';
}
function calcFxFromSyp() {
    const usdEl = document.getElementById('fx-calc-usd'), sypEl = document.getElementById('fx-calc-syp');
    if (!usdEl || !sypEl) return;
    const v = parseFloat(sypEl.value);
    const r = getActiveFxCalcRate();
    usdEl.value = (Number.isFinite(v) && v >= 0 && r > 0) ? (v / r).toFixed(2) : '';
}

async function saveFxRateAdmin() {
    if (!isStaff() || (!isOwner() && !(authSession && authSession.perms && authSession.perms.fx))) return;
    const btn = document.getElementById('fx-save-btn');
    const _fxBuyEl = document.getElementById('fx-edit-buy'); const buy = Number((_fxBuyEl && _fxBuyEl.value) || 0);
    const _fxSellEl = document.getElementById('fx-edit-sell'); const sell = Number((_fxSellEl && _fxSellEl.value) || 0);
    const _fxNoteEl = document.getElementById('fx-edit-note'); const note = ((_fxNoteEl && _fxNoteEl.value) || '').trim().slice(0, 100);
    const curtainVal = false;
    if (!curtainVal && (buy <= 0 || sell <= 0)) {
        showToast('أدخل سعر الشراء والمبيع بشكل صحيح أولاً', 'error');
        return;
    }
    if (btn) { btn.disabled = true; btn.innerText = 'جاري الحفظ... ⏳'; }
    try {
        const nextFx = {
            fxBuy: buy > 0 ? Math.round(buy) : (appCityPulse.fxBuy || 11450),
            fxSell: sell > 0 ? Math.round(sell) : (appCityPulse.fxSell || 11550),
            fxNote: note,
            fxCurtain: curtainVal,
            fxUpdatedAt: Date.now(),
            fxUpdatedBy: authSession ? authSession.name : 'الإدارة'
        };
        nextFx.fxPartnerLogo = './icon-192.png';
        if (isOwner()) {
            const _fxPnEl = document.getElementById('fx-edit-partner-name'); nextFx.fxPartnerName = ((_fxPnEl && _fxPnEl.value) || 'شريك الصرافة').trim().slice(0, 60) || 'شريك الصرافة';
        }
        appCityPulse = { ...appCityPulse, ...nextFx };
        safeSetLocal('qurayya_v4_pulse', appCityPulse);
        const ok = await pushPublicDataToCloud();
        if (!ok) { showToast('تعذّر الحفظ — تأكد من الإنترنت وحاول مجدداً', 'error'); return; }
        ['fx-edit-buy','fx-edit-sell','fx-edit-note','fx-edit-partner-name'].forEach(id => { const el = document.getElementById(id); if (el) el.dataset.dirty = '0'; });
        logStaffActivity(`حدّث سعر الدولار: شراء ${nextFx.fxBuy} / مبيع ${nextFx.fxSell}`);
        renderPulseAndDailyViews();
        if (!curtainVal) {
            const pName = String(appCityPulse.fxPartnerName || 'شريك الصرافة').trim();
            const buyStr = formatSypNumber(nextFx.fxBuy);
            const sellStr = formatSypNumber(nextFx.fxSell);
            const pushBody = `شراء: ${buyStr} • مبيع: ${sellStr} — معتمد من ${pName}`;
            triggerDevicePushNotification('💵 سعر الدولار الآن في القريّا', pushBody);
            sendBackgroundPushViaWorker('💵 سعر الدولار الآن في القريّا', pushBody, false).catch(() => {});
            const tgBody = `🟢 الشراء: ${buyStr}\n🟡 المبيع: ${sellStr}${nextFx.fxNote ? '\n📝 ' + nextFx.fxNote : ''}\n✓ معتمد من: ${pName}`;
            const tgOk = await postToTelegramChannel({ mode: 'broadcast', title: '💵 سعر صرف الدولار اليوم في القريّا', body: tgBody, isEmergency: false, images: [] });
            showToast(tgOk ? 'تم تحديث سعر الصرف ونشره على تليغرام ✓' : 'تم تحديث سعر الصرف للجميع ✓');
        } else {
            showToast(curtainVal ? 'تم حفظ إعدادات ستارة التشويق ✓' : 'تم تحديث سعر الصرف للجميع ✓');
        }
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = 'حفظ وتحديث سعر الدولار الآن ✓'; }
    }
}

async function savePharmacyOnlyAdmin() {
    if (!isStaff() || (!isOwner() && !(authSession && authSession.perms && (authSession.perms.pharmacy || authSession.perms.daily)))) return;
    const btn = document.getElementById('pharma-only-save-btn');
    const _phNameEl = document.getElementById('pharma-only-name'); const name = ((_phNameEl && _phNameEl.value) || '').trim();
    const _phLocEl = document.getElementById('pharma-only-loc'); const loc = ((_phLocEl && _phLocEl.value) || '').trim();
    if (!name) { showToast('أدخل اسم الصيدلية المناوبة اليوم', 'error'); return; }
    if (btn) { btn.disabled = true; btn.innerText = 'جاري الحفظ... ⏳'; }
    try {
        appCityPulse = { ...appCityPulse, pharmacy: name, pharmacyLoc: loc || 'القريّا', updatedAtTs: Date.now(), updatedBy: authSession ? authSession.name : 'الإدارة' };
        safeSetLocal('qurayya_v4_pulse', appCityPulse);
        const ok = await pushPublicDataToCloud();
        if (!ok) { showToast('تعذّر الحفظ — تأكد من الإنترنت وحاول مجدداً', 'error'); return; }
        ['pharma-only-name', 'pharma-only-loc'].forEach(id => { const el = document.getElementById(id); if (el) el.dataset.dirty = '0'; });
        logStaffActivity(`حدّث الصيدلية المناوبة: ${name}`);
        renderPulseAndDailyViews();
        const byWho = (authSession && authSession.name) ? authSession.name : 'إدارة القريّا الذكي';
        const tgBody = `🏥 الصيدلية: ${name}\n📍 الموقع: ${loc || 'القريّا'}\n✓ محدّث بواسطة: ${byWho}`;
        const tgOk = await postToTelegramChannel({ mode: 'broadcast', title: '💊 الصيدلية المناوبة اليوم في القريّا', body: tgBody, isEmergency: false, images: [] });
        showToast(tgOk ? 'تم تحديث الصيدلية المناوبة ونشرها على تليغرام ✓' : 'تم تحديث الصيدلية المناوبة بنجاح ✓');
        const _phNotifEl = document.getElementById('pharma-only-notify'); if (_phNotifEl && _phNotifEl.checked) {
            const pBody = `الصيدلية المناوبة اليوم في القريّا: ${name}${loc ? ' — ' + loc : ''}`;
            triggerDevicePushNotification('💊 الصيدلية المناوبة اليوم', pBody);
            sendBackgroundPushViaWorker('💊 الصيدلية المناوبة اليوم', pBody, false).catch(() => {});
        }
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = 'حفظ الصيدلية المناوبة اليوم ✓'; }
    }
}

function openWeatherRadarModal() {
    ensureBackGuardState();
    const m = document.getElementById('weather-radar-modal');
    if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    const ifr = document.getElementById('weather-radar-iframe');
    if (ifr && !ifr.dataset.loaded) {
        ifr.src = 'https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km/h&zoom=8&overlay=clouds&product=ecmwf&level=surface&lat=32.5425&lon=36.5969';
        ifr.dataset.loaded = '1';
    }
    const cached = safeGet('qurayya_v4_weather_cache', null);
    renderWeatherForecastGrid(cached && Array.isArray(cached.daily) ? cached.daily : []);
    if (!cached || !Array.isArray(cached.daily) || !cached.daily.length) fetchRealQurayyaWeather(false);
}
function closeWeatherRadarModal() {
    const m = document.getElementById('weather-radar-modal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}
function weatherCodeToMeta(code) {
    if (code === 1 || code === 2) return { cond: 'غائم جزئياً', icon: 'partly_cloudy_day' };
    if (code === 3) return { cond: 'غائم', icon: 'cloud' };
    if (code === 45 || code === 48) return { cond: 'ضباب', icon: 'foggy' };
    if (code >= 51 && code <= 67) return { cond: 'ممطر', icon: 'rainy' };
    if (code >= 71 && code <= 86) return { cond: 'ثلوج', icon: 'ac_unit' };
    if (code >= 95) return { cond: 'عاصفة', icon: 'thunderstorm' };
    return { cond: 'صافي', icon: 'wb_sunny' };
}
function renderWeatherForecastGrid(days) {
    const g = document.getElementById('weather-forecast-grid');
    if (!g) return;
    if (!days || !days.length) {
        g.innerHTML = `<div class="col-span-3 text-center py-4 text-xs text-slate-400">جاري جلب توقعات 3 أيام لالقريّا...</div>`;
        return;
    }
    g.innerHTML = days.slice(0, 3).map((d, idx) => {
        const meta = weatherCodeToMeta(d.code);
        const label = idx === 0 ? 'اليوم' : (idx === 1 ? 'غداً' : new Date(d.date + 'T12:00:00').toLocaleDateString('ar-SY', { weekday: 'long' }));
        return `<div class="emerald-card p-2.5 rounded-2xl text-center space-y-1"><span class="text-[11px] font-extrabold block">${esc(label)}</span><span class="material-symbols-outlined text-emerald-600 text-[24px]">${meta.icon}</span><span class="text-[10px] text-slate-500 dark:text-slate-300 block">${meta.cond}</span><div class="text-xs font-extrabold" dir="ltr">${d.max}° / <span class="text-slate-400">${d.min}°</span></div><span class="text-[10px] text-sky-600 dark:text-sky-300 font-bold block">💧 ${d.rain}%</span></div>`;
    }).join('');
}

function populateAdminDailyForm(force = false) {
    const map = [
        ['pulse-edit-pharmacy', appCityPulse.pharmacy],
        ['pulse-edit-pharmacy-loc', appCityPulse.pharmacyLoc],
        ['pulse-edit-trans', appCityPulse.transport],
        ['pulse-edit-trans-sub', appCityPulse.transportSub],
        ['pulse-edit-water', appCityPulse.water],
        ['pulse-edit-water-sub', appCityPulse.waterSub],
        ['daily-edit-bread', appCityPulse.bread],
        ['daily-edit-tanker', appCityPulse.tanker],
        ['daily-edit-gas', appCityPulse.gas],
        ['daily-edit-amp', appCityPulse.amp]
    ];
    map.forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (!el) return;
        const cleanVal = (val && !String(val).startsWith('بانتظار التحديث')) ? val : '';
        if (force || (el.dataset.dirty !== '1' && document.activeElement !== el)) {
            el.value = cleanVal;
            if (force) el.dataset.dirty = '0';
        }
        if (!el.dataset.dirtyWired) {
            el.dataset.dirtyWired = '1';
            el.addEventListener('input', () => { el.dataset.dirty = '1'; });
        }
    });
    if (force) showToast('تمت تعبئة الخانات بالقيم الحالية ✓');
}

function formatArabicRelativeTime(ts, fallback = 'اليوم') {
    if (!ts || isNaN(ts)) return fallback;
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'الآن';
    const mins = Math.floor(diffSec / 60);
    if (mins === 1) return 'منذ دقيقة';
    if (mins === 2) return 'منذ دقيقتين';
    if (mins < 11) return `منذ ${mins} دقائق`;
    if (mins < 60) return `منذ ${mins} دقيقة`;
    const hrs = Math.floor(mins / 60);
    if (hrs === 1) return 'منذ ساعة';
    if (hrs === 2) return 'منذ ساعتين';
    if (hrs < 11) return `منذ ${hrs} ساعات`;
    if (hrs < 24) return `منذ ${hrs} ساعة`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return 'منذ يوم';
    if (days === 2) return 'منذ يومين';
    if (days < 11) return `منذ ${days} أيام`;
    return new Date(ts).toLocaleDateString('ar-SY', { month: 'short', day: 'numeric' });
}

function resolveNotificationTarget(n) {
    if (!n) return null;
    if (typeof n.url === 'string' && n.url.includes('item=')) {
        try {
            const u = new URL(n.url, 'https://qurayya-smart.github.io/');
            const itemId = u.searchParams.get('item');
            const cat = u.searchParams.get('cat') || 'directory';
            if (itemId) {
                const found = appItems.find(i => i && (i.id === itemId || safeId(i.id) === safeId(itemId)));
                if (found) return { kind: 'item', item: found, cat: found.category || cat, label: 'عرض الخدمة في التطبيق' };
            }
        } catch (e) {}
    }
    if (typeof n.body === 'string') {
        const m = n.body.match(/"([^"]+)"/);
        if (m && m[1]) {
            const qTitle = m[1].trim();
            const found = appItems.find(i => i && i.title && i.title.trim() === qTitle);
            if (found) return { kind: 'item', item: found, cat: found.category || 'directory', label: 'عرض الخدمة في التطبيق' };
        }
    }
    if (typeof n.title === 'string' && n.title.includes('الخدمات اليومية')) {
        return { kind: 'daily', label: 'عرض الخدمات اليومية' };
    }
    if (typeof n.title === 'string' && n.title.includes('طوارئ')) {
        return { kind: 'emergency', label: 'عرض أرقام الطوارئ' };
    }
    return null;
}

function openNotificationTarget(notifId) {
    const n = appNotifications.find(x => safeId(x.id) === notifId || x.id === notifId);
    if (!n) return;
    if (n.id && !readNotifIds.includes(n.id)) {
        readNotifIds.push(n.id);
        safeSetLocal('qurayya_read_notif_ids', readNotifIds);
        n.read = true;
        renderNotifications();
    }
    const target = resolveNotificationTarget(n);
    if (!target) { showToast('هذه الخدمة لم تعد متوفرة حالياً', 'warning'); return; }
    if (target.kind === 'daily') { openDailyPricesModal(); return; }
    if (target.kind === 'emergency') { openEmergencyModal(); return; }
    if (target.kind === 'item' && target.item) {
        pendingDeepLink = { item: target.item.id, cat: target.cat };
        tryHandlePendingDeepLink();
    }
}

function renderNotifications() {
    const list = document.getElementById('notifications-list'), dot = document.getElementById('nav-notif-dot');
    if (dot) dot.style.display = appNotifications.some(n => !n.read) ? 'block' : 'none';
    const canDel = isStaff() && (isOwner() || Boolean(authSession && authSession.perms && authSession.perms.broadcast));
    list.innerHTML = !appNotifications.length ? `<p class="text-xs text-slate-400 text-center py-6">لا توجد إشعارات حالياً.</p>` : appNotifications.map(n => {
        const displayTime = n.ts ? formatArabicRelativeTime(n.ts, n.time) : (n.time || 'اليوم');
        const target = resolveNotificationTarget(n);
        const jumpBtn = target ? `<div class="mt-2.5 pt-2 border-t border-emerald-500/15 flex justify-end"><button data-act="open-notif-target" data-id="${safeId(n.id)}" class="bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1.5"><span class="material-symbols-outlined text-[15px]">open_in_new</span><span>${esc(target.label)}</span></button></div>` : '';
        return `<div class="emerald-card border-r-4 ${n.type === 'emergency' ? 'border-r-error' : 'border-r-emerald-500'} rounded-2xl p-4"><div class="flex justify-between items-center gap-2 mb-1"><span class="font-extrabold text-xs ${n.type === 'emergency' ? 'text-error' : 'text-emerald-700 dark:text-emerald-300'}">${esc(n.title)}</span><div class="flex items-center gap-1.5 shrink-0"><span class="text-[10px] text-slate-400">${esc(displayTime)}</span>${canDel ? `<button data-act="del-notif" data-id="${safeId(n.id)}" class="p-1 rounded-lg bg-red-500/15 text-error" title="حذف الإشعار"><span class="material-symbols-outlined text-[15px]">delete</span></button>` : ''}</div></div>${safeImgUrl(n.imageUrl) ? `<img src="${safeImgUrl(n.imageUrl)}" alt="${esc(n.title)}" loading="lazy" data-act="zoom-img" data-url="${safeImgUrl(n.imageUrl)}" class="w-full h-44 object-cover rounded-xl my-2 cursor-pointer border border-emerald-500/20"/>` : ''}<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${esc(n.body)}</p>${jumpBtn}</div>`;
    }).join('');
}
async function deleteNotificationItem(id) {
    if (!isStaff()) return;
    if (!confirm('هل تريد حذف هذا الإشعار من التطبيق للجميع؟')) return;
    const targetNotif = appNotifications.find(n => n.id === id);
    if (targetNotif && targetNotif.imageUrl) deleteRemoteImage(targetNotif.imageUrl);
    appNotifications = appNotifications.filter(n => n.id !== id);
    safeSetLocal('qurayya_v4_notifs', appNotifications);
    await pushPublicDataToCloud();
    logStaffActivity('حذف إشعاراً من القائمة');
    renderNotifications();
    showToast('تم حذف الإشعار للجميع ✓');
}
function getNotifKey(n) {
    if (!n) return '';
    return n.id ? String(n.id) : (`n-${n.ts || 0}-${String(n.title || '').slice(0, 32)}`);
}
function isNotifRead(n) {
    if (!n) return true;
    const k = getNotifKey(n);
    if (k && readNotifIds.includes(k)) return true;
    if (lastReadNotifTs > 0 && Number(n.ts || 0) <= lastReadNotifTs) return true;
    return false;
}
function markAllNotificationsRead(silent = false) {
    let maxTs = Date.now();
    appNotifications.forEach(n => {
        const k = getNotifKey(n);
        if (k && !readNotifIds.includes(k)) readNotifIds.push(k);
        if (Number(n.ts || 0) > maxTs) maxTs = Number(n.ts || 0);
    });
    readNotifIds = readNotifIds.slice(-150);
    lastReadNotifTs = Math.max(lastReadNotifTs, maxTs);
    safeSetLocal('qurayya_read_notif_ids', readNotifIds);
    safeSetLocal('qurayya_last_read_notif_ts', lastReadNotifTs);
    appNotifications = appNotifications.map(n => ({ ...n, read: true }));
    safeSetLocal('qurayya_v4_notifs', appNotifications);
    renderNotifications();
    if (!silent) showToast('تم تحديد الكل كمقروء ✓');
}

function handleSalouhiSearch(q) {
    const box = document.getElementById('salouhi-results-box'), list = document.getElementById('salouhi-results-list'), cnt = document.getElementById('salouhi-results-count'), clr = document.getElementById('clear-search-btn'), clean = q.trim().toLowerCase();
    if (clean === '#admin' || clean === '*1234#' || clean === 'ادمن القريّا') { document.getElementById('salouhi-search-input').value = ''; box.classList.add('hidden'); clr.classList.add('hidden'); openAdminLoginModal(); return; }
    if (!clean) { box.classList.add('hidden'); clr.classList.add('hidden'); return; }
    clr.classList.remove('hidden'); box.classList.remove('hidden'); ensureBackGuardState();
    const matches = appItems.filter(i => i.title.toLowerCase().includes(clean) || i.desc.toLowerCase().includes(clean) || i.tag.toLowerCase().includes(clean) || i.location.toLowerCase().includes(clean));
    cnt.innerText = `${matches.length} نتيجة`;
    list.innerHTML = matches.length === 0 ? `<div class="text-center py-3"><p class="text-xs text-slate-500 mb-2">لا توجد نتيجة لـ "${esc(q)}"</p><button onclick="openSubmitModal()" class="text-xs bg-emerald-600 text-white px-3 py-1.5 rounded-xl font-bold">+ أضف هذه الخدمة</button></div>` : matches.map(item => buildItemCardHTML(item)).join('');
}
function quickSearch(t) { document.getElementById('salouhi-search-input').value = t; handleSalouhiSearch(t); }
function clearSalouhiSearch() { document.getElementById('salouhi-search-input').value = ''; handleSalouhiSearch(''); }
function triggerSalouhiButton() { const v = document.getElementById('salouhi-search-input').value.trim(); v ? handleSalouhiSearch(v) : quickSearch('صيدلية'); }

function getItemTimestamp(item) {
    if (item && typeof item.ts === 'number' && item.ts > 1e12) return item.ts;
    const m = String((item && item.id) || '').match(/(\d{13})/);
    return m ? Number(m[1]) : 0;
}

function isItemSold(item) {
    return Boolean(item && (item.sold === true || mySoldItemIds.includes(item.id)));
}

const NO_RATING_TAGS = ['طبيب / عيادة', 'مخابر وأشعة', 'صيدلية', 'خدمات تمريضية', 'عيادة بيطرية', 'دواء متوفر / مطلوب'];
function shouldShowRating(item) {
    if (!item) return false;
    if (item.category === 'initiatives') return false;
    return !NO_RATING_TAGS.includes(item.tag || '');
}

function buildProminentPriceHTML(price, sold = false) {
    if (!price || !String(price).trim()) return '';
    return `<div class="price-callout my-2 px-3 py-2 rounded-xl flex items-center justify-between gap-2"><span class="text-[11px] font-bold text-teal-800 dark:text-teal-200 flex items-center gap-1 shrink-0"><span class="material-symbols-outlined text-[16px]">payments</span><span>السعر</span></span><span class="text-base sm:text-lg font-extrabold text-teal-800 dark:text-teal-200 tracking-tight break-words text-left ${sold ? 'line-through opacity-60' : ''}">${esc(price)}</span></div>`;
}

function renderHomeLatestStrip() {
    const sec = document.getElementById('home-latest-section');
    const strip = document.getElementById('home-latest-strip');
    if (!sec || !strip) return;
    const latest = [...appItems]
        .filter(i => !myDeletedItemIds.includes(i.id) && !isItemSold(i))
        .sort((a, b) => (b.ts || 0) - (a.ts || 0))
        .slice(0, 6);
    if (!latest.length) { sec.classList.add('hidden'); return; }
    sec.classList.remove('hidden');
    strip.innerHTML = latest.map(item => {
        const imgs = getItemImages(item);
        const thumb = imgs.length
            ? `<img src="${esc(imgs[0])}" alt="${esc(item.title)}" loading="lazy" class="w-full h-24 object-cover rounded-xl mb-2 border border-emerald-500/15"/>`
            : `<div class="w-full h-14 rounded-xl mb-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 flex items-center justify-center"><span class="material-symbols-outlined text-[24px]">${item.category === 'offers' ? 'local_offer' : item.category === 'marketplace' ? 'shopping_bag' : item.category === 'transport' ? 'local_taxi' : 'storefront'}</span></div>`;
        const priceHtml = item.price ? `<div class="text-xs sm:text-sm font-extrabold text-teal-700 dark:text-teal-300 mt-1 truncate">💰 ${esc(item.price)}</div>` : '';
        return `<button type="button" data-act="open-home-item" data-id="${safeId(item.id)}" data-cat="${esc(item.category || 'directory')}" class="w-48 sm:w-52 shrink-0 emerald-card rounded-2xl p-2.5 text-right flex flex-col justify-between hover:border-emerald-500/50 active:scale-[0.98] transition-transform">${thumb}<div class="min-w-0"><span class="inline-block text-[9px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full mb-1 max-w-full truncate">${esc(item.tag)}</span><h4 class="font-extrabold text-xs leading-snug line-clamp-2">${esc(item.title)}</h4>${priceHtml}<p class="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate flex items-center gap-0.5"><span class="material-symbols-outlined text-[12px] text-emerald-500">location_on</span><span class="truncate">${esc(item.location || 'القريّا')}</span></p></div></button>`;
    }).join('');
}

function buildItemCardHTML(item) {
    const sid = safeId(item.id);
    const isFav = userFavorites.includes(item.id), hasPhone = item.phone && item.phone !== 'غير محدد';
    const cleanPhoneDigits = String(item.phone || '').replace(/\D/g, '');
    const isMobilePhone = /^09\d{8}$/.test(cleanPhoneDigits) || /^9639\d{8}$/.test(cleanPhoneDigits);
    const canStaffDel = isStaff() && (isOwner() || Boolean(authSession && authSession.perms && authSession.perms.approved));
    const isMyPost = Boolean(currentUser && ((item.authorId && item.authorId === currentUser.id) || (currentUser.name && currentUser.name !== 'زائر جديد' && item.author === currentUser.name)));
    if (!canStaffDel && myDeletedItemIds.includes(item.id)) return '';
    const sold = isItemSold(item);
    const soldBadgeHtml = sold ? `<span class="text-[10px] bg-rose-600 text-white font-extrabold px-2.5 py-0.5 rounded-full">✓ تم البيع</span>` : '';
    const ratingBtnHtml = shouldShowRating(item)
        ? `<button data-act="upvote" data-id="${sid}" class="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold px-2 py-0.5 rounded-full whitespace-nowrap">⭐ ${esc(item.rating || 4.9)} (${esc(item.votes || 5)})</button>`
        : '';
    const priceCalloutHtml = buildProminentPriceHTML(item.price, sold);
    const soldActionHtml = item.category === 'marketplace'
        ? (canStaffDel
            ? `<button data-act="toggle-sold-staff" data-id="${sid}" class="${sold ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-teal-600 text-white'} px-2.5 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1" title="${sold ? 'إعادة الإعلان للبيع' : 'تحديد كـ تم البيع'}"><span class="material-symbols-outlined text-[14px]">${sold ? 'replay' : 'sell'}</span><span>${sold ? 'إعادة للبيع' : 'تم البيع ✓'}</span></button>`
            : (isMyPost && !sold ? `<button data-act="mark-sold-user" data-id="${sid}" class="bg-teal-600 text-white px-2.5 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1" title="تحديد غرضي كـ تم البيع"><span class="material-symbols-outlined text-[14px]">sell</span><span>تم البيع ✓</span></button>` : ''))
        : '';
    const deleteBtnHtml = canStaffDel
        ? `<button data-act="del-post-staff" data-id="${sid}" class="bg-red-500/15 text-error px-2.5 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 mr-auto" title="حذف المنشور"><span class="material-symbols-outlined text-[14px]">delete</span><span>حذف</span></button>`
        : (isMyPost ? `<button data-act="del-post-user" data-id="${sid}" class="bg-red-500/15 text-error px-2.5 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 mr-auto" title="حذف منشوري"><span class="material-symbols-outlined text-[14px]">delete</span><span>حذف منشوري</span></button>` : '');
    const canDmItem = !item.postedOnBehalf && Boolean(item.authorAnonUid || item.authorId);
    const contactActionsHtml = sold
        ? `<span class="text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2.5 py-1.5 rounded-xl flex items-center gap-1"><span class="material-symbols-outlined text-[14px]">sell</span><span>تم البيع — التواصل مغلق</span></span>`
        : `${hasPhone && isMobilePhone ? `<button data-act="wa" data-id="${sid}" class="bg-emerald-600 text-white px-2.5 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 shrink-0"><span class="material-symbols-outlined text-[14px]">chat</span><span>واتساب</span></button>` : ''}${hasPhone ? `<button data-act="call" data-id="${sid}" class="bg-deep-forest text-emerald-300 px-2.5 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 shrink-0"><span class="material-symbols-outlined text-[14px]">call</span><span dir="ltr">${esc(item.phone)}</span></button>` : ''}${canDmItem ? `<button data-act="dm-item" data-id="${sid}" class="bg-amber-500/15 text-amber-800 dark:text-amber-300 px-2.5 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 shrink-0"><span class="material-symbols-outlined text-[14px]">mail</span><span>رسالة</span></button>` : ''}`;
    return `<div data-item-card="${sid}" class="emerald-card p-3.5 sm:p-4 rounded-2xl ${sold ? 'opacity-80 border-rose-500/30' : ''}"><div class="flex justify-between items-start gap-2 mb-1.5"><div class="flex items-center gap-1.5 flex-wrap min-w-0"><span class="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold px-2.5 py-0.5 rounded-full">${esc(item.tag)}</span>${soldBadgeHtml}${ratingBtnHtml}</div><div class="flex items-center gap-0.5 shrink-0"><button data-act="fav" data-id="${sid}" class="p-1 rounded-lg ${isFav ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'}"><span class="material-symbols-outlined text-[18px] ${isFav ? 'icon-filled' : ''}">favorite</span></button><button data-act="share" data-id="${sid}" class="p-1 rounded-lg text-slate-400 hover:text-emerald-500"><span class="material-symbols-outlined text-[18px]">share</span></button><button data-act="report" data-id="${sid}" class="p-1 rounded-lg text-slate-400 hover:text-error" title="إبلاغ"><span class="material-symbols-outlined text-[17px]">flag</span></button></div></div>${buildItemImagesGalleryHTML(getItemImages(item), item.title, "h-44")}<h4 class="font-extrabold text-sm sm:text-[15px] mb-1 break-words ${sold ? 'line-through text-slate-500' : ''}">${esc(item.title)}</h4>${priceCalloutHtml}<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-2.5 break-words">${esc(item.desc)}</p><div class="text-[11px] text-slate-500 dark:text-slate-400 mb-3 flex items-start gap-1 min-w-0"><span class="material-symbols-outlined text-[15px] text-emerald-500 shrink-0 mt-0.5">location_on</span><span class="break-words min-w-0">${esc(item.location)}${item.author && item.author !== 'مواطن' && item.author !== 'زائر جديد' ? ' • <strong>' + esc(item.author) + '</strong>' : ''}</span></div><div class="flex items-center gap-1.5 flex-wrap pt-2 border-t border-emerald-500/15">${contactActionsHtml}${soldActionHtml}${deleteBtnHtml}</div></div>`;
}

function renderHoodFilterPills() {
    const hoodBar = document.getElementById('modal-hood-bar');
    if (!hoodBar) return;
    if (currentModalSection !== 'marketplace') { hoodBar.classList.add('hidden'); return; }
    const baseHoods = ['الكل', 'ساحة الضريح', 'الحي الشرقي', 'الحي الغربي', 'الحي الشمالي', 'الحي الجنوبي', 'وسط البلد', 'طريق السويداء'];
    const hoods = [...baseHoods];
    appItems.filter(i => i.category === 'marketplace' && i.location).forEach(i => {
        const loc = String(i.location).trim();
        if (!loc || loc.length > 26 || loc === 'القريّا') return;
        const covered = hoods.some(h => h !== 'الكل' && (loc.includes(h) || h.includes(loc)));
        if (!covered) hoods.push(loc);
    });
    hoodBar.classList.remove('hidden');
    hoodBar.innerHTML = `<span class="text-[10px] font-extrabold text-teal-700 dark:text-teal-300 shrink-0 flex items-center gap-0.5"><span class="material-symbols-outlined text-[14px]">location_on</span>الحي:</span>` + hoods.map(h => `<button type="button" data-act="filter-hood" data-hood="${esc(h)}" class="px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${currentModalHood === h ? 'bg-teal-600 text-white' : 'bg-white dark:bg-deep-forest border border-teal-500/25 text-slate-700 dark:text-slate-200'}">${esc(h === 'الكل' ? 'كل الأحياء' : h)}</button>`).join('');
}

function setModalHoodFilter(hood) {
    currentModalHood = hood || 'الكل';
    renderHoodFilterPills();
    renderSectionItems();
}

function openSectionModal(section, presetFilter = 'الكل') { ensureBackGuardState();
    if (section !== currentModalSection) currentModalHood = 'الكل';
    currentModalSection = section; currentModalFilter = presetFilter;
    const modal = document.getElementById('section-modal'), title = document.getElementById('modal-section-title'), sub = document.getElementById('modal-section-subtitle'), icon = document.getElementById('modal-section-icon'), filterBar = document.getElementById('modal-filter-bar'), hoodBar = document.getElementById('modal-hood-bar'), addBtn = document.getElementById('modal-add-btn');
    modal.classList.remove('hidden'); modal.classList.add('flex');
    if (hoodBar) hoodBar.classList.add('hidden');
    if (section === 'history') { icon.innerText = 'account_balance'; title.innerText = 'عن القريّا الضريح والتاريخ'; sub.innerText = 'موطن القائد سلطان باشا الأطرش'; filterBar.classList.add('hidden'); addBtn.classList.add('hidden'); document.getElementById('modal-section-body').innerHTML = `<div class="emerald-hero text-white p-5 rounded-3xl"><h4 class="text-lg font-extrabold text-emerald-300 mb-1">بلدة القريّا وضريح سلطان باشا الأطرش</h4><p class="text-xs text-gray-200 leading-relaxed">تقع بلدة القريّا على ارتفاع حوالي 1055 متراً عن سطح البحر جنوب محافظة السويداء، وتشتهر بتاريخها الوطني العريق بوصفها مسقط رأس القائد العام للثورة السورية الكبرى سلطان باشا الأطرش، وفيها يشمخ صرح وضريح القائد كأبرز معالم المنطقة.</p></div>`; return; }
    if (section === 'duty-pharmacy') {
        icon.innerText = 'local_pharmacy';
        title.innerText = 'الصيدلية المناوبة اليوم';
        sub.innerText = 'تحديث يومي مباشر لبلدة القريّا';
        filterBar.classList.add('hidden');
        addBtn.classList.add('hidden');
        const pName = String(appCityPulse.pharmacy || 'بانتظار التحديث اليومي').trim();
        const pLoc = String(appCityPulse.pharmacyLoc || 'القريّا').trim();
        const pTs = appCityPulse.updatedAtTs || Date.now();
        const pTime = new Date(pTs).toLocaleString('ar-SY', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const pBy = String(appCityPulse.updatedBy || 'الإدارة').trim();
        const normName = pName.replace(/صيدلية/g, '').trim().toLowerCase();
        const matched = normName.length >= 2 ? appItems.filter(i => !myDeletedItemIds.includes(i.id) && i.tag === 'صيدلية' && (String(i.title || '').toLowerCase().includes(normName) || normName.includes(String(i.title || '').replace(/صيدلية/g, '').trim().toLowerCase()))).slice(0, 2) : [];
        const matchedHtml = matched.length ? `<div class="space-y-2"><p class="text-[11px] font-bold text-slate-500 dark:text-slate-300 px-1">📞 بيانات التواصل للصيدلية المناوبة:</p>${matched.map(item => buildItemCardHTML(item)).join('')}</div>` : '';
        document.getElementById('modal-section-body').innerHTML = `<div class="space-y-3"><div class="emerald-hero text-white p-5 rounded-3xl border border-emerald-500/40 shadow-lg space-y-2.5"><div class="flex items-center justify-between gap-2"><span class="text-[10px] font-extrabold bg-emerald-500/25 text-emerald-200 px-2.5 py-1 rounded-full">🟢 مناوبة الآن • القريّا</span><span class="material-symbols-outlined text-emerald-300 text-2xl">local_pharmacy</span></div><h4 class="text-xl font-extrabold text-white leading-snug">${esc(pName)}</h4><p class="text-xs text-emerald-100/90 flex items-center gap-1"><span class="material-symbols-outlined text-[16px] text-emerald-300">location_on</span><span>${esc(pLoc)}</span></p><div class="pt-2 border-t border-white/10 text-[11px] text-emerald-200/90 font-bold">✓ آخر تحديث: ${esc(pTime)} • بواسطة ${esc(pBy)}</div></div>${matchedHtml}<button type="button" onclick="openSectionModal('directory', 'صيدلية')" class="w-full py-3 rounded-2xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 text-xs font-extrabold">عرض دليل جميع صيدليات القريّا ←</button></div>`;
        return;
    }
    if (section === 'favorites') { icon.innerText = 'favorite'; title.innerText = 'مفضلتي المحفوظة ❤️'; sub.innerText = 'أرقامك وخدماتك المفضلة'; filterBar.classList.add('hidden'); addBtn.classList.add('hidden'); renderSectionItems(); return; }
    filterBar.classList.remove('hidden'); addBtn.classList.remove('hidden');
    if (section === 'directory') { icon.innerText = 'storefront'; title.innerText = 'دليل القريّا الشامل'; sub.innerText = 'أطباء، صيدليات، تجميل، Gym، ومعلمو الصيانة'; renderFilterPills(['الكل', 'معلم صحية / كهربائي / صيانة أجهزة', 'صيدلية', 'طبيب / عيادة', 'مخابر وأشعة', 'خدمات تمريضية', 'عيادة بيطرية', 'كوافير رجالي', 'كوافير نسائي', 'عناية بالبشرة وتجميل', 'نادي رياضي / Gym', 'طاقة شمسية وكهربائيات', 'منجرة ونجارة', 'حدادة وألمنيوم', 'بناء وبلاط ودهان', 'خياطة وتفصيل', 'ميكانيك وكهرباء سيارات', 'ميكانيك ميتورات ودراجات', 'حرف وصناعات يدوية أخرى', 'مطاعم ومأكولات', 'ملحمة ولحوم', 'سوبرماركت وميني ماركت', 'محلات دخان ومشروبات', 'مكتبة وقرطاسية', 'ألبسة', 'ألبسة أوروبية', 'محل أحذية', 'موبايلات وإكسسوارات وصيانة', 'خضار وفواكه', 'مخبز ومعجنات', 'مفروشات وأدوات منزلية', 'محلات تجارية أخرى']); }
    else if (section === 'offers') { icon.innerText = 'local_offer'; title.innerText = 'عروض وحسومات اليوم'; sub.innerText = 'أقوى العروض اليومية في محلات ومطاعم القريّا'; renderFilterPills(['الكل', 'عروض وحسومات']); }
    else if (section === 'transport') { icon.innerText = 'local_taxi'; title.innerText = 'المواصلات، التكاسي، والدليفري'; sub.innerText = 'تحديثات السرافيس والتكاسي والتوصيل المنزلي'; renderFilterPills(['الكل', 'سرافيس وباصات', 'تكسي وتوصيل', 'دليفري طلبات', 'نقل طلاب وموظفين']); }
    else if (section === 'jobs') { icon.innerText = 'campaign'; title.innerText = 'الوظائف، التعليم، والعقارات'; sub.innerText = 'فرص العمل، الدورات، والإعلانات'; renderFilterPills(['الكل', 'تعليم ودورات', 'فرصة عمل', 'عقارات وإيجارات']); }
    else if (section === 'marketplace') { icon.innerText = 'shopping_bag'; title.innerText = 'البيع الحر والمستعمل في القريّا'; sub.innerText = 'بيع أغراض منزلية، وكالة أو مستعمل، إلكترونيات، وسيارات'; renderFilterPills(['الكل', 'بيع مستعمل', 'بيع وكالة / جديد', 'أثاث وأجهزة منزلية', 'موبايلات وإلكترونيات', 'سيارات ودراجات']); renderHoodFilterPills(); }
    else if (section === 'initiatives') { icon.innerText = 'handshake'; title.innerText = 'المبادرات المجتمعية والتكافل'; sub.innerText = 'منشورات أهلية مستقلة للأدوية ونداءات الدم'; renderFilterPills(['الكل', 'دواء متوفر / مطلوب', 'مبادرة مجتمعية وتكافل']); }
    renderSectionItems();
}
function renderFilterPills(tags) { const bar = document.getElementById('modal-filter-bar'); bar.innerHTML = tags.map(t => `<button type="button" data-act="filter-tag" data-section="${esc(currentModalSection)}" data-tag="${esc(t)}" data-active="${currentModalFilter === t ? '1' : '0'}" class="px-3 py-1.5 rounded-full text-xs font-bold shrink-0 whitespace-nowrap leading-snug ${currentModalFilter === t ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-deep-forest border border-emerald-500/20'}">${esc(t)}</button>`).join(''); const act = bar.querySelector('[data-active="1"]'); if (act && act.scrollIntoView) setTimeout(() => act.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }), 50); }
function renderSectionItems() {
    const body = document.getElementById('modal-section-body');
    let items = currentModalSection === 'favorites' ? appItems.filter(i => userFavorites.includes(i.id)) : appItems.filter(i => i.category === currentModalSection);
    if (currentModalSection !== 'favorites' && currentModalFilter !== 'الكل') items = items.filter(i => i.tag === currentModalFilter);
    if (currentModalSection === 'marketplace' && currentModalHood !== 'الكل') {
        const hk = currentModalHood.toLowerCase();
        items = items.filter(i => (i.location || '').toLowerCase().includes(hk));
    }
    if (currentModalSection === 'marketplace') {
        items = [...items].sort((a, b) => Number(isItemSold(a)) - Number(isItemSold(b)));
    }
    const medBanner = currentModalSection === 'initiatives' ? `<div class="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed mb-2"><strong>⚠️ إخلاء مسؤولية طبية:</strong> المنصة وسيط مجتمعي فقط لتسهيل التكافل؛ يرجى التأكد من صلاحية أي دواء واستشارة طبيب أو صيدلي مختص قبل استخدامه.</div>` : '';
    body.innerHTML = items.length === 0 ? medBanner + `<div class="text-center py-8 text-xs text-slate-500">لا توجد بيانات منشورة في هذا التصنيف بعد. كن أول من يضيف!</div>` : medBanner + items.map(item => buildItemCardHTML(item)).join('');
}
function closeSectionModal() { document.getElementById('section-modal').classList.add('hidden'); document.getElementById('section-modal').classList.remove('flex'); }
function openDailyPricesModal() { ensureBackGuardState(); document.getElementById('daily-prices-modal').classList.remove('hidden'); document.getElementById('daily-prices-modal').classList.add('flex'); }
function closeDailyPricesModal() { document.getElementById('daily-prices-modal').classList.add('hidden'); document.getElementById('daily-prices-modal').classList.remove('flex'); }
function openLegalModal() { ensureBackGuardState(); document.getElementById('legal-modal').classList.remove('hidden'); document.getElementById('legal-modal').classList.add('flex'); }
function closeLegalModal() { document.getElementById('legal-modal').classList.add('hidden'); document.getElementById('legal-modal').classList.remove('flex'); }

function renderUserProfileCard() {
    if (!currentUser) return;
    const reg = isRegisteredUser();
    document.getElementById('profile-display-name').innerText = reg ? currentUser.name : 'أهلاً بك في القريّا الذكي';
    document.getElementById('profile-display-bio').innerText = reg ? currentUser.bio : 'اضغط «إعداد حسابي» لتسجيل اسمك خلال 10 ثواني';
    document.getElementById('profile-display-contact').innerText = currentUser.contact ? `وسيلة الاتصال: ${currentUser.contact}` : 'التواصل مفعل عبر رسائل الحساب الداخلية';
    document.getElementById('stat-my-submissions').innerText = appItems.filter(i => i.authorId === currentUser.id || i.author === currentUser.name).length + myLocalSubmissions.length;
}
function toggleEditProfileForm() {
    const f = document.getElementById('user-profile-form');
    if (f.classList.contains('hidden')) {
        document.getElementById('prof-name-input').value = currentUser.name !== 'زائر جديد' ? currentUser.name : '';
        const areaEl = document.getElementById('prof-area-type');
        if (areaEl) areaEl.value = currentUser.areaType === 'village' ? 'village' : 'qurayya';
        document.getElementById('prof-identity-input').value = currentUser.identityProof || '';
        toggleAreaInputMode('prof');
        document.getElementById('prof-bio-input').value = currentUser.bio || '';
        document.getElementById('prof-contact-input').value = currentUser.contact || '';
        const pbChk = document.getElementById('prof-phonebook-optin');
        if (pbChk) pbChk.checked = Boolean(currentUser.phonebookOptIn);
        f.classList.remove('hidden');
    } else f.classList.add('hidden');
}
async function syncUserProfileToCloud() {
    if (!currentUser || !currentUser.id || !currentUser.name || currentUser.name === 'زائر جديد') return;
    if (!currentUser.joinedAt) currentUser.joinedAt = Date.now();
    currentUser.lastActive = Date.now();
    safeSetLocal('qurayya_user_profile_v3', currentUser);
    const uidKey = safeId(currentUser.id);
    if (!uidKey) return;
    const payload = {
        id: uidKey,
        name: String(currentUser.name).slice(0, 80),
        identityProof: String(currentUser.identityProof || '').slice(0, 120),
        contact: String(currentUser.contact || '').slice(0, 60),
        bio: String(currentUser.bio || '').slice(0, 160),
        joinedAt: currentUser.joinedAt,
        lastActive: currentUser.lastActive
    };
    try {
        await fetch(`${FIREBASE_DB_URL}/qurayya_v4/users/${encodeURIComponent(uidKey)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
    } catch (e) {}
    return await syncPhonebookEntry();
}

function toggleAreaInputMode(prefix) {
    const sel = document.getElementById(prefix === 'wel' ? 'wel-area-type' : 'prof-area-type');
    const inp = document.getElementById(prefix === 'wel' ? 'wel-identity' : 'prof-identity-input');
    if (!sel || !inp) return;
    if (sel.value === 'village') {
        inp.required = true;
        inp.placeholder = 'اسم القرية (إجباري — مثال: عرمان، القريا، ملح، امتان...)';
    } else {
        inp.required = false;
        inp.placeholder = prefix === 'wel' ? 'الحي في القريّا (اختياري — مثال: ساحة الضريح)' : 'الحي في القريّا (اختياري)';
    }
}

function normalizePhoneDigits(p) {
    const d = String(p || '').replace(/\D/g, '');
    if (d.startsWith('9639') && d.length === 12) return '0' + d.slice(3);
    return d;
}

function normalizePhonebookList(pbObj) {
    if (!pbObj || typeof pbObj !== 'object') return [];
    const byPhone = new Map();
    Object.entries(pbObj).forEach(([k, v]) => {
        if (!v || !v.name || !v.contact) return;
        const norm = normalizePhoneDigits(v.contact) || k;
        const prev = byPhone.get(norm);
        if (!prev || (v.updatedAt || 0) >= (prev.updatedAt || 0)) {
            byPhone.set(norm, { ...v, _pbKey: k });
        }
    });
    return Array.from(byPhone.values()).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ar'));
}

async function syncPhonebookEntry() {
    if (!currentUser || !currentUser.id || !currentUser.name || currentUser.name === 'زائر جديد') return { ok: false };
    const rawKey = safeId(currentUser.id);
    if (!rawKey) return { ok: false };
    const cleanContact = String(currentUser.contact || '').trim();
    const normDigits = normalizePhoneDigits(cleanContact);
    const pbKeyId = normDigits.length >= 5 ? ('pb_' + normDigits) : rawKey;
    const pbKey = encodeURIComponent(pbKeyId);
    const legacyKeys = new Set([rawKey, safeId(getActiveAuthUid() || ''), safeId(currentUser.anonUid || '')].filter(Boolean));
    appPhonebook.forEach(x => {
        if (normDigits && normalizePhoneDigits(x.contact) === normDigits && x._pbKey) legacyKeys.add(x._pbKey);
    });
    const displayAddr = currentUser.areaType === 'village'
        ? (currentUser.identityProof ? `قرية ${String(currentUser.identityProof).replace(/^قرية\s+/, '').trim()}` : '')
        : String(currentUser.identityProof || '').trim();
    if (currentUser.phonebookOptIn && cleanContact.length >= 5) {
        const entry = {
            id: pbKeyId,
            name: String(currentUser.name).slice(0, 80),
            contact: cleanContact.slice(0, 40),
            address: displayAddr.slice(0, 100),
            areaType: currentUser.areaType === 'village' ? 'village' : 'qurayya',
            updatedAt: Date.now()
        };
        try {
            const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/public_phonebook/${pbKey}.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry)
            });
            if (res.ok) {
                for (const lk of legacyKeys) {
                    if (lk !== pbKeyId) {
                        fetch(`${FIREBASE_DB_URL}/qurayya_v4/public_phonebook/${encodeURIComponent(lk)}.json`, { method: 'DELETE' }).catch(() => {});
                    }
                }
                appPhonebook = [...appPhonebook.filter(x => x._pbKey !== pbKeyId && (!normDigits || normalizePhoneDigits(x.contact) !== normDigits)), { ...entry, _pbKey: pbKeyId }]
                    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ar'));
                safeSetLocal('qurayya_v4_phonebook', appPhonebook);
                const pbBadge = document.getElementById('badge-count-phonebook');
                if (pbBadge) pbBadge.innerText = `${appPhonebook.length} رقم`;
                return { ok: true };
            }
            return { ok: false, status: res.status };
        } catch (e) { return { ok: false }; }
    } else {
        legacyKeys.add(pbKeyId);
        try {
            await Promise.all(Array.from(legacyKeys).map(lk =>
                fetch(`${FIREBASE_DB_URL}/qurayya_v4/public_phonebook/${encodeURIComponent(lk)}.json`, { method: 'DELETE' }).catch(() => {})
            ));
            appPhonebook = appPhonebook.filter(x => !legacyKeys.has(x._pbKey) && (!normDigits || normalizePhoneDigits(x.contact) !== normDigits));
            safeSetLocal('qurayya_v4_phonebook', appPhonebook);
            const pbBadge = document.getElementById('badge-count-phonebook');
            if (pbBadge) pbBadge.innerText = appPhonebook.length ? `${appPhonebook.length} رقم` : 'اختياري';
            return { ok: true };
        } catch (e) { return { ok: false }; }
    }
}

function openPhonebookModal() { ensureBackGuardState();
    if (!appPhonebook.length) {
        const cached = safeGet('qurayya_v4_phonebook', []);
        if (Array.isArray(cached) && cached.length) appPhonebook = cached;
    }
    const m = document.getElementById('phonebook-modal');
    if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    const bizWrap = document.getElementById('staff-phonebook-biz-wrap');
    if (bizWrap) bizWrap.classList.toggle('hidden', !isStaff());
    renderPhonebookList();
    fetch(`${FIREBASE_DB_URL}/qurayya_v4/public_phonebook.json`).then(r => r.ok ? r.json() : null).then(pbObj => {
        if (pbObj && typeof pbObj === 'object') {
            appPhonebook = normalizePhonebookList(pbObj);
            safeSetLocal('qurayya_v4_phonebook', appPhonebook);
            const pbBadge = document.getElementById('badge-count-phonebook');
            if (pbBadge) pbBadge.innerText = appPhonebook.length ? `${appPhonebook.length} رقم` : 'اختياري';
            renderPhonebookList();
        }
    }).catch(() => {});
}

function closePhonebookModal() {
    const m = document.getElementById('phonebook-modal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}

function openPhonebookOptInFromModal() {
    closePhonebookModal();
    if (!isRegisteredUser()) {
        const m = document.getElementById('welcome-register-modal');
        if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
        return;
    }
    switchTab('profile', 3);
    const f = document.getElementById('user-profile-form');
    if (f && f.classList.contains('hidden')) toggleEditProfileForm();
    setTimeout(() => { const _el = document.getElementById('prof-contact-input'); if (_el) _el.focus(); }, 120);
}

function renderPhonebookList() {
    const listEl = document.getElementById('phonebook-list');
    if (!listEl) return;
    const _pbSearchEl = document.getElementById('phonebook-search-input'); const q = ((_pbSearchEl && _pbSearchEl.value) || '').trim().toLowerCase();
    const filtered = q ? appPhonebook.filter(p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.address || '').toLowerCase().includes(q) ||
        (p.contact || '').toLowerCase().includes(q)
    ) : appPhonebook;
    if (!filtered.length) {
        listEl.innerHTML = `<div class="text-center py-8 space-y-2"><span class="material-symbols-outlined text-4xl text-emerald-500/50">contacts</span><p class="text-xs text-slate-500 dark:text-slate-400">${q ? 'لا توجد نتائج مطابقة للبحث.' : 'لا توجد أرقام مضافة بعد — كن أول من يشارك رقمه اختيارياً في دليل الأهالي!'}</p></div>`;
        return;
    }
    listEl.innerHTML = filtered.map(p => {
        const digits = String(p.contact || '').replace(/\D/g, '');
        const isMob = /^09\d{8}$/.test(digits) || /^9639\d{8}$/.test(digits);
        const pbKey = safeId(p._pbKey || p.id || '');
        const ownerDel = isOwner() ? `<button type="button" data-act="pb-del-owner" data-key="${pbKey}" class="p-1.5 rounded-xl bg-red-500/15 text-error shrink-0" title="حذف من الدليل"><span class="material-symbols-outlined text-[15px]">delete</span></button>` : '';
        return `<div class="emerald-card p-3 rounded-2xl flex items-center justify-between gap-2.5"><div class="min-w-0 flex-1"><div class="flex items-center gap-1.5 min-w-0"><h4 class="font-extrabold text-xs sm:text-sm truncate">${esc(p.name)}</h4>${p.isBusiness ? `<span class="text-[9px] bg-amber-500/20 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded-full font-bold shrink-0">🏪 تجاري</span>` : ''}</div>${p.address ? `<p class="text-[10px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-0.5"><span class="material-symbols-outlined text-[12px] text-emerald-500">location_on</span><span>${esc(p.address)}</span></p>` : ''}<p class="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 mt-0.5" dir="ltr" style="text-align:right">${esc(p.contact)}</p></div><div class="flex items-center gap-1.5 shrink-0">${isMob ? `<button type="button" data-act="pb-wa" data-key="${pbKey}" class="bg-emerald-600 text-white px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1"><span class="material-symbols-outlined text-[14px]">chat</span><span>واتساب</span></button>` : ''}<button type="button" data-act="pb-call" data-key="${pbKey}" class="bg-deep-forest text-emerald-300 px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1"><span class="material-symbols-outlined text-[14px]">call</span><span>اتصال</span></button>${ownerDel}</div></div>`;
    }).join('');
}

function toggleStaffBizPhoneForm() {
    if (!isStaff()) return;
    const f = document.getElementById('staff-phonebook-biz-form');
    const ic = document.getElementById('pb-biz-toggle-icon');
    if (!f) return;
    const willShow = f.classList.contains('hidden');
    f.classList.toggle('hidden', !willShow);
    if (ic) ic.innerText = willShow ? 'expand_less' : 'expand_more';
    if (willShow) setTimeout(() => { const _el = document.getElementById('pb-biz-name'); if (_el) _el.focus(); }, 80);
}

let isSavingBizPhone = false;
async function handleStaffAddBusinessPhone(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!isStaff() || isSavingBizPhone) return;
    const nameEl = document.getElementById('pb-biz-name');
    const contactEl = document.getElementById('pb-biz-contact');
    const addrEl = document.getElementById('pb-biz-address');
    const btn = document.getElementById('pb-biz-submit-btn');
    const name = ((nameEl && nameEl.value) || '').trim().slice(0, 80);
    const contact = ((contactEl && contactEl.value) || '').trim().slice(0, 40);
    const address = ((addrEl && addrEl.value) || '').trim().slice(0, 80);
    const digits = contact.replace(/\D/g, '');
    if (name.length < 2) { showToast('أدخل اسم الفعالية التجارية بشكل صحيح', 'error'); return; }
    if (digits.length < 5) { showToast('أدخل رقم موبايل أو هاتف صحيح', 'error'); return; }
    isSavingBizPhone = true;
    const origTxt = btn ? btn.innerText : 'حفظ الفعالية التجارية في الدليل ✓';
    if (btn) { btn.disabled = true; btn.innerText = 'جاري الحفظ... ⏳'; }
    try {
        const pbKey = 'pb_' + digits;
        const payload = {
            id: pbKey,
            name,
            contact,
            address,
            isBusiness: true,
            addedByStaff: (authSession && authSession.name) ? authSession.name : 'الإدارة',
            updatedAt: Date.now()
        };
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/public_phonebook/${encodeURIComponent(pbKey)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            showToast('تعذّر الحفظ — تأكد من الإنترنت وحاول مجدداً', 'error');
            return;
        }
        const entry = { ...payload, _pbKey: pbKey };
        appPhonebook = [entry, ...appPhonebook.filter(x => safeId(x._pbKey || x.id) !== pbKey && String(x.contact || '').replace(/\D/g, '') !== digits)];
        safeSetLocal('qurayya_v4_phonebook', appPhonebook);
        if (nameEl) nameEl.value = '';
        if (contactEl) contactEl.value = '';
        if (addrEl) addrEl.value = '';
        toggleStaffBizPhoneForm();
        renderPhonebookList();
        updateAllViews();
        logStaffActivity(`أضاف فعالية تجارية لدليل الأرقام: ${name}`);
        showToast('تمت إضافة الفعالية التجارية إلى دليل الأرقام ✓');
    } catch (err) {
        showToast('تعذّر الاتصال بالسحابة، حاول مجدداً', 'error');
    } finally {
        isSavingBizPhone = false;
        if (btn) { btn.disabled = false; btn.innerText = origTxt; }
    }
}

async function adminDeletePhonebookEntry(pbKey) {
    if (!isOwner() || !pbKey) return;
    if (!confirm('حذف هذا الرقم من دليل أرقام أهالي القريّا؟')) return;
    if (!(await ensureFreshToken())) return;
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/public_phonebook/${encodeURIComponent(pbKey)}.json${authQuery()}`, { method: 'DELETE' });
        if (res.ok) {
            appPhonebook = appPhonebook.filter(x => safeId(x._pbKey || x.id) !== pbKey);
            safeSetLocal('qurayya_v4_phonebook', appPhonebook);
            renderPhonebookList();
            updateAllViews();
            showToast('تم حذف الرقم من الدليل ✓', 'warning');
        }
    } catch (e) { showToast('تعذر الحذف', 'error'); }
}

function maybeOpenWelcomeRegisterModal() { ensureBackGuardState();
    if (!currentUser || (currentUser.name && currentUser.name !== 'زائر جديد')) return;
    if (safeGet('qurayya_welcome_dismissed', false)) return;
    if (isStaff()) return;
    const m = document.getElementById('welcome-register-modal');
    if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
}

function dismissWelcomeRegisterModal() {
    pendingActionAfterRegister = null;
    safeSetLocal('qurayya_welcome_dismissed', true);
    const m = document.getElementById('welcome-register-modal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}

async function handleWelcomeRegisterSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('wel-name').value.trim();
    const _welAreaEl = document.getElementById('wel-area-type'); const areaType = (_welAreaEl && _welAreaEl.value === 'village') ? 'village' : 'qurayya';
    const _welIdEl = document.getElementById('wel-identity'); const identityProof = ((_welIdEl && _welIdEl.value) || '').trim();
    const _welContEl = document.getElementById('wel-contact'); const contact = ((_welContEl && _welContEl.value) || '').trim();
    const _welOptEl = document.getElementById('wel-phonebook-optin'); const phonebookOptIn = Boolean(_welOptEl && _welOptEl.checked);
    if (!name) return;
    if (areaType === 'village' && identityProof.length < 2) {
        showToast('يرجى كتابة اسم القرية (إجباري للقرى المجاورة)', 'warning');
        const _welIdF = document.getElementById('wel-identity'); if (_welIdF) _welIdF.focus();
        return;
    }
    if (phonebookOptIn && contact.length < 5) {
        showToast('أدخل رقم موبايل صالح لإظهاره في دليل الأرقام، أو ألغِ خيار الدليل', 'warning');
        return;
    }
    currentUser = {
        id: currentUser.id,
        name,
        areaType,
        identityProof,
        bio: 'عضو مسجّل في القريّا الذكي',
        contact,
        phonebookOptIn,
        joinedAt: currentUser.joinedAt || Date.now(),
        lastActive: Date.now()
    };
    const nextFn = typeof pendingActionAfterRegister === 'function' ? pendingActionAfterRegister : null;
    safeSetLocal('qurayya_user_profile_v3', currentUser);
    safeSetLocal('qurayya_welcome_dismissed', true);
    dismissWelcomeRegisterModal();
    updateAllViews();
    const pbRes = await syncUserProfileToCloud();
    if (phonebookOptIn && pbRes && !pbRes.ok) {
        showToast(`أهلاً بك يا ${name} 💚 — تعذر نشر رقمك بالدليل حالياً، تأكد من الإنترنت وأعد الحفظ`, 'warning');
    } else {
        showToast(phonebookOptIn ? `أهلاً بك يا ${name} وتمت إضافة رقمك لدليل الأهالي 💚` : `أهلاً بك يا ${name} في القريّا الذكي 💚`);
    }
    if (nextFn) {
        setTimeout(() => nextFn(), 120);
    }
}

function renderAdminUsersList() {
    const numEl = document.getElementById('admin-users-num');
    const totEl = document.getElementById('admin-users-total');
    const listEl = document.getElementById('admin-users-list');
    if (numEl) numEl.innerText = appRegisteredUsers.length;
    if (totEl) totEl.innerText = appRegisteredUsers.length;
    if (!listEl) return;
    const _auSearchEl = document.getElementById('admin-users-search'); const q = ((_auSearchEl && _auSearchEl.value) || '').trim().toLowerCase();
    const filtered = q ? appRegisteredUsers.filter(u =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.identityProof || '').toLowerCase().includes(q) ||
        (u.contact || '').toLowerCase().includes(q)
    ) : appRegisteredUsers;
    if (!filtered.length) {
        listEl.innerHTML = `<p class="text-xs text-center text-slate-400 py-4">${appRegisteredUsers.length ? 'لا توجد نتائج مطابقة للبحث.' : 'لا توجد حسابات مسجّلة بعد.'}</p>`;
        return;
    }
    listEl.innerHTML = filtered.map(u => {
        const postsCount = appItems.filter(i => i.authorId === u.id || (u.name && i.author === u.name)).length;
        const joinedStr = u.joinedAt ? new Date(u.joinedAt).toLocaleDateString('ar-SY', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
        const delBtn = isOwner() ? `<button data-act="del-user" data-id="${esc(u.id)}" class="text-[10px] bg-red-500/15 text-error px-2 py-0.5 rounded-full font-bold hover:bg-red-500/25">حذف</button>` : '';
        return `<div class="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/15 text-xs space-y-1"><div class="flex justify-between items-center gap-2"><strong class="text-emerald-800 dark:text-emerald-300">${esc(u.name)}</strong><div class="flex items-center gap-1.5"><span class="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">${postsCount} منشور</span>${delBtn}</div></div><div class="text-[11px] text-slate-600 dark:text-slate-300">📍 ${esc(u.identityProof || 'غير محدد')}${u.contact ? ` • 📞 ${esc(u.contact)}` : ''}</div><div class="text-[10px] text-slate-400">تاريخ الانضمام: ${esc(joinedStr)}</div></div>`;
    }).join('');
}

async function adminDeleteUser(uid) {
    if (!isOwner() || !uid) return;
    const u = appRegisteredUsers.find(x => safeId(x.id) === uid || x.id === uid);
    const label = u ? u.name : uid;
    if (!confirm(`هل تريد حذف سجل المستخدم "${label}" من قائمة المسجّلين؟`)) return;
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/users/${encodeURIComponent(u ? u.id : uid)}.json${authQuery()}`, { method: 'DELETE' });
        if (!res.ok) {
            showToast('تعذر الحذف — تأكد من نشر قواعد Firebase المحدّثة (database.rules.json)', 'error');
            return;
        }
        appRegisteredUsers = appRegisteredUsers.filter(x => x.id !== (u ? u.id : uid));
        renderAdminUsersList();
        logStaffActivity(`حذف سجل مستخدم مكرر: ${label}`);
        showToast('تم حذف سجل المستخدم بنجاح ✓');
    } catch (e) {
        showToast('تعذر الاتصال بالخادم لحذف المستخدم', 'error');
    }
}

function csvCell(val) {
    let raw = String(val !== null && val !== undefined ? val : '');
    if (/^[\s]*[=+\-@\t\r]/.test(raw)) raw = "'" + raw;
    const s = raw.replace(/"/g, '""');
    return `"${s}"`;
}

function exportUsersToExcel() {
    if (!isStaff()) return;
    if (!appRegisteredUsers.length) { showToast('لا توجد حسابات مسجّلة للتصدير بعد', 'warning'); return; }
    const headers = ['الاسم والكنية', 'الحي / الصفة', 'رقم التواصل', 'النبذة', 'عدد المنشورات', 'تاريخ الانضمام', 'آخر نشاط'];
    const rows = appRegisteredUsers.map(u => {
        const postsCount = appItems.filter(i => i.authorId === u.id || (u.name && i.author === u.name)).length;
        const joined = u.joinedAt ? new Date(u.joinedAt).toLocaleString('ar-SY') : '';
        const active = u.lastActive ? new Date(u.lastActive).toLocaleString('ar-SY') : '';
        const phoneSafe = u.contact ? `="${String(u.contact).replace(/"/g, '')}"` : '""';
        return [
            csvCell(u.name || ''),
            csvCell(u.identityProof || ''),
            phoneSafe,
            csvCell(u.bio || ''),
            csvCell(postsCount),
            csvCell(joined),
            csvCell(active)
        ].join(',');
    });
    const csvContent = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qurayya_users_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    logStaffActivity(`صدّر قائمة الحسابات (${appRegisteredUsers.length} حساب) إلى Excel`);
    showToast(`تم تنزيل ملف Excel لـ ${appRegisteredUsers.length} حساب ✓`);
}

async function saveUserProfile(e) {
    e.preventDefault();
    const name = document.getElementById('prof-name-input').value.trim();
    const _profAreaEl = document.getElementById('prof-area-type'); const areaType = (_profAreaEl && _profAreaEl.value === 'village') ? 'village' : 'qurayya';
    const _profIdEl = document.getElementById('prof-identity-input'); const identityProof = ((_profIdEl && _profIdEl.value) || '').trim();
    const _profBioEl = document.getElementById('prof-bio-input'); const bio = ((_profBioEl && _profBioEl.value) || '').trim() || 'عضو مسجّل في القريّا الذكي';
    const _profContEl = document.getElementById('prof-contact-input'); const contact = ((_profContEl && _profContEl.value) || '').trim();
    const _profOptEl = document.getElementById('prof-phonebook-optin'); const phonebookOptIn = Boolean(_profOptEl && _profOptEl.checked);
    if (!name) return;
    if (areaType === 'village' && identityProof.length < 2) {
        showToast('يرجى كتابة اسم القرية (إجباري للقرى المجاورة)', 'warning');
        const _profIdF = document.getElementById('prof-identity-input'); if (_profIdF) _profIdF.focus();
        return;
    }
    if (phonebookOptIn && contact.length < 5) {
        showToast('أدخل رقم موبايل صالح لإظهاره في دليل الأرقام، أو ألغِ خيار الدليل', 'warning');
        return;
    }
    currentUser = { id: currentUser.id, name, areaType, identityProof, bio, contact, phonebookOptIn, joinedAt: currentUser.joinedAt || Date.now(), lastActive: Date.now() };
    safeSetLocal('qurayya_user_profile_v3', currentUser); safeSetLocal('qurayya_welcome_dismissed', true);
    document.getElementById('user-profile-form').classList.add('hidden'); updateAllViews();
    const pbRes = await syncUserProfileToCloud();
    if (phonebookOptIn && pbRes && !pbRes.ok) {
        showToast('تم حفظ حسابك محلياً، لكن تعذر رفع رقمك لدليل الأهالي — تأكد من الإنترنت وحاول مجدداً', 'warning');
    } else {
        showToast(phonebookOptIn ? `تم حفظ حسابك وإضافة رقمك لدليل الأهالي ✓` : `تم حفظ حسابك باسم "${currentUser.name}" ✓`);
    }
}
let pinnedChatKeys = safeGet('qurayya_pinned_chats', []);
if (!Array.isArray(pinnedChatKeys)) pinnedChatKeys = [];
let deletedChatMap = safeGet('qurayya_deleted_chats', {});
if (!deletedChatMap || typeof deletedChatMap !== 'object' || Array.isArray(deletedChatMap)) deletedChatMap = {};
let pinnedSubmissionIds = safeGet('qurayya_pinned_posts', []);
if (!Array.isArray(pinnedSubmissionIds)) pinnedSubmissionIds = [];
let myDeleteRequestedIds = safeGet('qurayya_my_delreq_ids', []);
if (!Array.isArray(myDeleteRequestedIds)) myDeleteRequestedIds = [];

function toggleProfileAccordion(which) {
    const body = document.getElementById(which === 'messages' ? 'profile-messages-body' : 'profile-submissions-body');
    const chev = document.getElementById(which === 'messages' ? 'messages-chevron' : 'submissions-chevron');
    if (!body) return;
    const willOpen = body.classList.contains('hidden');
    body.classList.toggle('hidden', !willOpen);
    if (chev) chev.style.transform = willOpen ? 'rotate(180deg)' : 'rotate(0deg)';
}

function togglePinChat(key) {
    if (!key) return;
    if (pinnedChatKeys.includes(key)) {
        pinnedChatKeys = pinnedChatKeys.filter(k => k !== key);
        showToast('تم إلغاء تثبيت المحادثة');
    } else {
        pinnedChatKeys.unshift(key);
        showToast('تم تثبيت المحادثة بالأعلى 📌');
    }
    safeSetLocal('qurayya_pinned_chats', pinnedChatKeys);
    renderUserMessages();
}

function deleteChatThreadLocal(key, partnerName) {
    if (!key) return;
    if (!confirm(`هل تريد حذف المحادثة مع "${partnerName || 'هذا المستخدم'}" من عندك؟`)) return;
    deletedChatMap[key] = Date.now();
    pinnedChatKeys = pinnedChatKeys.filter(k => k !== key);
    safeSetLocal('qurayya_deleted_chats', deletedChatMap);
    safeSetLocal('qurayya_pinned_chats', pinnedChatKeys);
    if (activeChatPartner && activeChatPartner.key === key) closeDirectMessageModal();
    renderUserMessages();
    showToast('تم حذف المحادثة من جهازك ✓');
}

function togglePinSubmission(id) {
    if (!id) return;
    if (pinnedSubmissionIds.includes(id)) {
        pinnedSubmissionIds = pinnedSubmissionIds.filter(x => x !== id);
        showToast('تم إلغاء تثبيت المنشور');
    } else {
        pinnedSubmissionIds.unshift(id);
        showToast('تم تثبيت المنشور بالأعلى 📌');
    }
    safeSetLocal('qurayya_pinned_posts', pinnedSubmissionIds);
    renderUserSubmissions();
}

function renderUserSubmissions() {
    const c = document.getElementById('user-submissions-list');
    const pub = appItems.filter(i => !myDeletedItemIds.includes(i.id) && (i.authorId === currentUser.id || (currentUser.name !== 'زائر جديد' && i.author === currentUser.name))).map(i => ({ ...i, _st: 'approved' }));
    const pend = myLocalSubmissions.filter(p => !pub.some(x => x.id === p.id)).map(i => ({ ...i, _st: 'pending' }));
    const all = [...pend, ...pub].sort((a, b) => {
        const pa = pinnedSubmissionIds.includes(a.id) ? 1 : 0;
        const pb = pinnedSubmissionIds.includes(b.id) ? 1 : 0;
        return pb - pa;
    });
    const cntEl = document.getElementById('my-submissions-count');
    if (cntEl) cntEl.innerText = all.length;
    c.innerHTML = !all.length ? `<p class="text-xs text-slate-400 text-center py-2">لا توجد منشورات أو طلبات مرسلة من جهازك بعد.</p>` : all.map(item => {
        const sold = isItemSold(item);
        const isPinned = pinnedSubmissionIds.includes(item.id);
        const isDelReq = myDeleteRequestedIds.includes(item.id);
        const soldBtn = (item._st === 'approved' && item.category === 'marketplace')
            ? (sold ? `<span class="text-[10px] font-bold px-2 py-1 rounded-full bg-rose-500/15 text-rose-600">✓ تم البيع</span>` : `<button data-act="${isStaff() ? 'toggle-sold-staff' : 'mark-sold-user'}" data-id="${safeId(item.id)}" class="text-[10px] font-bold px-2 py-1 rounded-xl bg-teal-600 text-white" title="تحديد كـ تم البيع">تم البيع ✓</button>`)
            : '';
        const statusBadge = isDelReq
            ? `<span class="text-[10px] font-bold px-2 py-1 rounded-full bg-rose-500/15 text-rose-600">⏳ طلب حذف</span>`
            : `<span class="text-[10px] font-bold px-2 py-1 rounded-full ${item._st === 'approved' ? 'bg-emerald-500/20 text-emerald-700' : 'bg-amber-500/20 text-amber-800'}">${item._st === 'approved' ? '✓ منشور' : '⏳ مراجعة'}</span>`;
        return `<div class="p-3 rounded-2xl ${isPinned ? 'bg-amber-500/10 border-2 border-amber-500/40' : 'bg-emerald-500/5 border border-emerald-500/15'} flex justify-between items-center gap-2"><div class="min-w-0"><span class="text-xs font-bold block truncate">${isPinned ? '📌 ' : ''}${esc(item.title)}</span><span class="text-[10px] text-slate-500">${esc(item.tag)} • ${esc(item.location)}${item.price ? ' • 💰 ' + esc(item.price) : ''}</span></div><div class="flex items-center gap-1 shrink-0">${soldBtn}${statusBadge}<button type="button" data-act="pin-my-post" data-id="${safeId(item.id)}" class="p-1.5 rounded-xl ${isPinned ? 'bg-amber-500/25 text-amber-700 dark:text-amber-300' : 'bg-slate-500/10 text-slate-500'}" title="${isPinned ? 'إلغاء التثبيت' : 'تثبيت بالأعلى'}"><span class="material-symbols-outlined text-[15px]">push_pin</span></button><button type="button" data-act="${item._st === 'approved' ? (isStaff() ? 'del-post-staff' : 'del-post-user') : 'del-my-pending'}" data-id="${safeId(item.id)}" class="p-1.5 rounded-xl bg-red-500/15 text-error" title="${item._st === 'approved' && !isStaff() ? 'طلب حذف من الإدارة' : 'حذف'}"><span class="material-symbols-outlined text-[15px]">delete</span></button></div></div>`;
    }).join('');
}

function deleteMyPendingPost(id) {
    if (!confirm('هل تريد حذف هذا الطلب؟')) return;
    myLocalSubmissions = myLocalSubmissions.filter(p => p.id !== id);
    pinnedSubmissionIds = pinnedSubmissionIds.filter(x => x !== id);
    safeSetLocal('qurayya_my_pending', myLocalSubmissions);
    safeSetLocal('qurayya_pinned_posts', pinnedSubmissionIds);
    updateAllViews();
    showToast('تم حذف الطلب من جهازك ✓');
}

async function confirmAndDeletePost(id, asStaff) {
    const item = appItems.find(i => i.id === id);
    if (!item) return;
    if (asStaff && isStaff()) {
        if (!confirm(`هل أنت متأكد من حذف المنشور "${item.title}"؟`)) return;
        await adminDeleteItem(id);
        return;
    }
    if (myDeleteRequestedIds.includes(id)) {
        showToast('تم إرسال طلب حذف هذا المنشور مسبقاً وبانتظار موافقة الإدارة ⏳', 'info');
        return;
    }
    if (!confirm(`هل تريد إرسال طلب لحذف المنشور "${item.title}"؟ سيظهر للإدارة للموافقة أو الرفض.`)) return;
    const payload = { id: 'delreq-' + Date.now(), ts: Date.now(), itemId: id, itemTitle: item.title, reason: 'طلب حذف من صاحب الإعلان', notes: `الناشر (${currentUser.name}) طلب حذف منشوره من التطبيق.`, reporter: currentUser.name, time: new Date().toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' }) };
    let ok = false;
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/reports.json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        ok = Boolean(res && res.ok);
    } catch (e) { ok = false; }
    if (!ok) { showToast('تعذّر إرسال طلب الحذف — تأكد من الإنترنت وحاول مجدداً', 'error'); return; }
    if (!myDeleteRequestedIds.includes(id)) {
        myDeleteRequestedIds.push(id);
        safeSetLocal('qurayya_my_delreq_ids', myDeleteRequestedIds);
    }
    updateAllViews();
    showToast('تم إرسال طلب الحذف إلى الإدارة (بانتظار الموافقة) ✓');
}
async function toggleItemSoldStaff(id) {
    if (!isStaff()) return;
    const item = appItems.find(i => i.id === id);
    if (!item) return;
    item.sold = !Boolean(item.sold);
    safeSetLocal('qurayya_v4_items', appItems);
    const saved = await pushPublicDataToCloud();
    if (!saved) {
        item.sold = !item.sold;
        safeSetLocal('qurayya_v4_items', appItems);
        return;
    }
    logStaffActivity(`${item.sold ? 'حدّد كـ تم البيع' : 'أعاد للبيع'}: ${item.title}`);
    updateAllViews();
    if (!document.getElementById('section-modal').classList.contains('hidden')) renderSectionItems();
    showToast(item.sold ? 'تم تحديد الإعلان كـ «تم البيع ✓»' : 'تمت إعادة الإعلان للبيع ✓');
}

async function markItemSoldByUser(id) {
    const item = appItems.find(i => i.id === id);
    if (!item) return;
    if (!confirm(`هل تم بيع "${item.title}"؟ سيتم إغلاق التواصل وإشعار الإدارة فوراً.`)) return;
    if (!mySoldItemIds.includes(id)) {
        mySoldItemIds.push(id);
        safeSetLocal('qurayya_my_sold_ids', mySoldItemIds);
    }
    const payload = {
        id: 'soldreq-' + Date.now(),
        ts: Date.now(),
        itemId: id,
        itemTitle: item.title,
        reason: 'تم البيع ✓ — طلب إغلاق من المعلن',
        notes: `المعلن (${(currentUser && currentUser.name) || 'صاحب الإعلان'}) أكد بيع هذا الغرض وطلب إيقاف الاتصالات.`, 
        reporter: (currentUser && currentUser.name) || 'المعلن',
        time: new Date().toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' })
    };
    try {
        await fetch(`${FIREBASE_DB_URL}/qurayya_v4/reports.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
    } catch (e) {}
    updateAllViews();
    if (!document.getElementById('section-modal').classList.contains('hidden')) renderSectionItems();
    showToast('تم إرسال تأكيد «تم البيع ✓» للإدارة لإغلاق التواصل للجميع ✓');
}

async function approveSoldFromReport(itemId, fbKey) {
    if (!isStaff()) return;
    const item = appItems.find(i => i.id === itemId);
    if (item && !item.sold) {
        item.sold = true;
        safeSetLocal('qurayya_v4_items', appItems);
        await pushPublicDataToCloud();
        logStaffActivity(`أكّد «تم البيع ✓» بطلب المعلن: ${item.title}`);
    }
    await dismissReport(fbKey);
    if (!document.getElementById('section-modal').classList.contains('hidden')) renderSectionItems();
    showToast('تم تأكيد «تم البيع ✓» وإغلاق الطلب بنجاح');
}

function getMyIncomingMessages() {
    if (!currentUser) return [];
    const myUid = getActiveAuthUid();
    return appMessages.filter(m => {
        if (!m || !m.id || isMyOwnMessage(m)) return false;
        const toMeByUid = Boolean(myUid && (m.toUserId === myUid || m._mailboxUid === myUid));
        const toMeById = Boolean(m.toUserId && m.toUserId === currentUser.id);
        const toAdmin = Boolean(isStaff() && (m.toName || '').includes('إدارة'));
        return toMeByUid || toMeById || toAdmin;
    });
}

function checkAndNotifyNewIncomingMessages() {
    const incoming = getMyIncomingMessages();
    if (seenMessageIds === null) {
        seenMessageIds = incoming.map(m => m.id).slice(0, 150);
        safeSetLocal('qurayya_seen_msg_ids', seenMessageIds);
        return;
    }
    const brandNew = incoming.filter(m => !seenMessageIds.includes(m.id));
    if (!brandNew.length) return;
    brandNew.forEach(m => seenMessageIds.push(m.id));
    seenMessageIds = seenMessageIds.slice(-150);
    safeSetLocal('qurayya_seen_msg_ids', seenMessageIds);
    const newest = brandNew[0];
    playStrongAlertFeedback(false);
    showToast(`📩 رسالة جديدة من ${newest.fromName || 'مستخدم'}: ${newest.subject || ''}`);
    showRealOSNotification(`رسالة جديدة من ${newest.fromName || 'مستخدم'}`, `${newest.subject || ''} — ${newest.body || ''}`, false);
}

function markMyMessagesRead(silent = false) {
    const incoming = getMyIncomingMessages();
    incoming.forEach(m => { if (m.id && !readMessageIds.includes(m.id)) readMessageIds.push(m.id); });
    readMessageIds = readMessageIds.slice(-200);
    safeSetLocal('qurayya_read_msg_ids', readMessageIds);
    renderUserMessages();
    if (!silent) showToast('تم تحديد جميع الرسائل كمقروءة ✓');
}

function isMyOwnMessage(m) {
    if (!m || !currentUser) return false;
    const myUid = getActiveAuthUid();
    if (myUid && m.fromUid === myUid) return true;
    if (m.fromUserId === currentUser.id) return true;
    if (isStaff() && m.viaAdmin) return true;
    return false;
}

function getPartnerKeyForMessage(m) {
    if (!m || !currentUser) return '';
    const mine = isMyOwnMessage(m);
    if (!mine && m.viaAdmin && !isStaff()) return 'admin-support';
    const pId = mine
        ? (m.toUserId || (isStaff() ? (m._mailboxUid || '') : ''))
        : (m.fromUid || m.fromUserId || (isStaff() ? (m._mailboxUid || '') : ''));
    const pName = (mine ? (m.toName || '') : (m.fromName || '')).trim();
    if (!isStaff() && (pId === 'support-team' || pName.includes('إدارة') || pName.includes('دعم القريّا'))) return 'admin-support';
    return pId ? ('uid:' + pId) : ('name:' + pName.toLowerCase());
}

function buildChatThreads() {
    if (!currentUser) return [];
    const myUid = getActiveAuthUid();
    const myMsgs = appMessages.filter(m =>
        m && (
            (myUid && (m._mailboxUid === myUid || m.fromUid === myUid || m.toUserId === myUid)) ||
            m.toUserId === currentUser.id ||
            m.fromUserId === currentUser.id ||
            (isStaff() && (m.viaAdmin || (m.toName || '').includes('إدارة') || Boolean(m._mailboxUid)))
        )
    );
    const map = new Map();
    myMsgs.forEach(m => {
        const key = getPartnerKeyForMessage(m);
        if (!key) return;
        const delTs = Number(deletedChatMap[key] || 0);
        if (delTs > 0 && (m.ts || 0) <= delTs) return;
        const mine = isMyOwnMessage(m);
        const pId = mine
            ? (m.toUserId || (isStaff() ? (m._mailboxUid || '') : ''))
            : (m.fromUid || m.fromUserId || (isStaff() ? (m._mailboxUid || '') : ''));
        const pName = (mine ? (m.toName || '') : (m.fromName || '')).trim() || 'مستخدم';
        const displayName = key === 'admin-support' ? 'إدارة القريّا الذكي' : pName;
        if (!map.has(key)) {
            map.set(key, { key, partnerId: key === 'admin-support' ? '' : pId, partnerName: displayName, messages: [], unread: 0, lastTs: 0 });
        }
        const th = map.get(key);
        th.messages.push(m);
        if (!mine && !readMessageIds.includes(m.id)) th.unread++;
        if ((m.ts || 0) > th.lastTs) th.lastTs = m.ts || 0;
    });
    map.forEach(th => th.messages.sort((a, b) => (b.ts || 0) - (a.ts || 0)));
    return Array.from(map.values()).sort((a, b) => {
        const pa = pinnedChatKeys.includes(a.key) ? 1 : 0;
        const pb = pinnedChatKeys.includes(b.key) ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return b.lastTs - a.lastTs;
    });
}

function renderActiveChatBubbles() {
    const modal = document.getElementById('chat-thread-modal');
    const cont = document.getElementById('chat-bubbles-container');
    if (!modal || modal.classList.contains('hidden') || !cont || !activeChatPartner) return;
    const pKey = activeChatPartner.key;
    const msgs = appMessages
        .filter(m => {
            if (!m) return false;
            const myUid = getActiveAuthUid();
            const belongsToMe = (myUid && (m._mailboxUid === myUid || m.fromUid === myUid || m.toUserId === myUid)) || m.toUserId === currentUser.id || m.fromUserId === currentUser.id || (isStaff() && (m.viaAdmin || (m.toName || '').includes('إدارة') || Boolean(m._mailboxUid)));
            const delTs = Number(deletedChatMap[pKey] || 0);
            if (delTs > 0 && (m.ts || 0) <= delTs) return false;
            return belongsToMe && getPartnerKeyForMessage(m) === pKey;
        })
        .sort((a, b) => (a.ts || 0) - (b.ts || 0));

    let markedAny = false;
    msgs.forEach(m => {
        if (!isMyOwnMessage(m) && m.id && !readMessageIds.includes(m.id)) {
            readMessageIds.push(m.id);
            markedAny = true;
        }
    });
    if (markedAny) {
        readMessageIds = readMessageIds.slice(-200);
        safeSetLocal('qurayya_read_msg_ids', readMessageIds);
    }

    cont.innerHTML = !msgs.length
        ? `<div class="text-center py-10 text-xs text-slate-400"><span class="material-symbols-outlined text-4xl text-emerald-500/35 block mb-2">chat_bubble</span>ابدأ المحادثة مع ${esc(activeChatPartner.partnerName)} الآن 👇</div>`
        : msgs.map(m => {
            const mine = isMyOwnMessage(m);
            const relTime = m.ts ? formatArabicRelativeTime(m.ts, m.time || 'الآن') : (m.time || 'الآن');
            const ctxHtml = (m.subject && m.subject !== 'رسالة مباشرة' && !m.subject.startsWith('محادثة'))
                ? `<span class="block text-[10px] font-bold mb-1 ${mine ? 'text-emerald-100/90' : 'text-emerald-700 dark:text-emerald-300'}">${esc(m.subject)}</span>`
                : '';
            return `<div class="flex ${mine ? 'justify-start' : 'justify-end'}"><div class="max-w-[82%] px-3.5 py-2.5 shadow-sm ${mine ? 'bg-emerald-600 text-white rounded-2xl rounded-tr-sm' : 'bg-white dark:bg-deep-forest text-slate-800 dark:text-slate-100 border border-emerald-500/15 rounded-2xl rounded-tl-sm'}">${ctxHtml}<p class="text-xs leading-relaxed whitespace-pre-line break-words">${esc(m.body)}</p><span class="block text-[9px] mt-1 text-left ${mine ? 'text-emerald-100/80' : 'text-slate-400'}">${esc(relTime)} ${mine ? '✓' : ''}</span></div></div>`;
        }).join('');
    cont.scrollTop = cont.scrollHeight;
}

function renderUserMessages() {
    const c = document.getElementById('user-messages-list');
    if (!c || !currentUser) return;
    const threads = buildChatThreads();
    const unreadCount = threads.reduce((sum, th) => sum + (th.unread || 0), 0);

    const cntEl = document.getElementById('my-messages-count');
    if (cntEl) cntEl.innerText = threads.length;
    const unreadBadge = document.getElementById('my-unread-msgs-badge');
    if (unreadBadge) {
        unreadBadge.innerText = `${unreadCount} جديدة`;
        unreadBadge.classList.toggle('hidden', unreadCount === 0);
    }
    const readBar = document.getElementById('my-msgs-read-bar');
    if (readBar) readBar.classList.toggle('hidden', unreadCount === 0);
    const navDot = document.getElementById('nav-msg-dot');
    if (navDot) navDot.classList.toggle('hidden', unreadCount === 0);
    const cardEl = document.getElementById('profile-messages-card');
    if (cardEl) {
        cardEl.classList.toggle('border-emerald-500', unreadCount > 0);
        cardEl.classList.toggle('border-emerald-500/30', unreadCount === 0);
    }

    c.innerHTML = !threads.length
        ? `<div class="text-center py-5 text-xs text-slate-400"><span class="material-symbols-outlined text-3xl text-emerald-500/40 block mb-1">forum</span>لا توجد محادثات بعد — اضغط «راسل الإدارة» أو زر «رسالة» على أي إعلان.</div>`
        : threads.map(th => {
            const last = th.messages[0];
            const relTime = (last && last.ts) ? formatArabicRelativeTime(last.ts, (last && last.time) || 'الآن') : ((last && last.time) || 'الآن');
            const initial = th.key === 'admin-support' ? '🛡️' : esc(th.partnerName.slice(0, 1));
            const preview = (isMyOwnMessage(last) ? 'أنت: ' : '') + ((last && last.body) || '');
            const isPinned = pinnedChatKeys.includes(th.key);
            return `<div class="p-2.5 rounded-2xl flex items-center gap-2 transition ${th.unread > 0 ? 'bg-emerald-500/15 border-2 border-emerald-500/50' : (isPinned ? 'bg-amber-500/10 border-2 border-amber-500/40' : 'bg-slate-500/5 border border-emerald-500/15')}"><button type="button" data-act="open-chat" data-key="${esc(th.key)}" data-id="${safeId(th.partnerId)}" data-name="${esc(th.partnerName)}" class="flex-1 min-w-0 text-right flex items-center gap-2.5"><div class="w-10 h-10 rounded-full bg-deep-forest text-emerald-300 flex items-center justify-center font-extrabold text-sm shrink-0">${initial}</div><div class="flex-1 min-w-0"><div class="flex justify-between items-center gap-2"><strong class="text-xs truncate">${isPinned ? '📌 ' : ''}${esc(th.partnerName)}</strong><span class="text-[10px] text-slate-400 shrink-0">${esc(relTime)}</span></div><div class="flex justify-between items-center gap-2 mt-0.5"><p class="text-[11px] text-slate-500 dark:text-slate-300 truncate">${esc(preview)}</p>${th.unread > 0 ? `<span class="bg-emerald-600 text-white text-[10px] font-extrabold min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center shrink-0">${th.unread}</span>` : ''}</div></div></button><div class="flex items-center gap-1 shrink-0"><button type="button" data-act="pin-chat" data-key="${esc(th.key)}" class="p-1.5 rounded-xl ${isPinned ? 'bg-amber-500/25 text-amber-700 dark:text-amber-300' : 'bg-slate-500/10 text-slate-500'}" title="${isPinned ? 'إلغاء التثبيت' : 'تثبيت المحادثة'}"><span class="material-symbols-outlined text-[15px]">push_pin</span></button><button type="button" data-act="del-chat" data-key="${esc(th.key)}" data-name="${esc(th.partnerName)}" class="p-1.5 rounded-xl bg-red-500/15 text-error" title="حذف المحادثة"><span class="material-symbols-outlined text-[15px]">delete</span></button></div></div>`;
        }).join('');
    renderActiveChatBubbles();
}

function openDirectMessageModal(toId = '', toName = '', subj = '') { ensureBackGuardState();
    if (!requireRegisteredUser('سجّل اسمك خلال 10 ثواني لبدء المحادثة 💬', () => openDirectMessageModal(toId, toName, subj))) return;
    const cleanName = (toName || 'إدارة القريّا الذكي').trim();
    const isAdminTarget = !toId && (cleanName.includes('إدارة') || cleanName.includes('دعم'));
    const key = isAdminTarget ? 'admin-support' : (toId ? ('uid:' + toId) : ('name:' + cleanName.toLowerCase()));
    activeChatPartner = { key, partnerId: isAdminTarget ? '' : toId, partnerName: isAdminTarget ? 'إدارة القريّا الذكي' : cleanName };
    document.getElementById('dm-to-userid').value = activeChatPartner.partnerId;
    document.getElementById('dm-to-name').value = activeChatPartner.partnerName;
    document.getElementById('dm-subject').value = subj ? ('بخصوص: ' + subj) : 'محادثة مباشرة';
    document.getElementById('dm-body').value = '';
    const av = document.getElementById('chat-partner-avatar');
    if (av) av.innerText = isAdminTarget ? '🛡️' : activeChatPartner.partnerName.slice(0, 1);
    const nm = document.getElementById('chat-partner-name');
    if (nm) nm.innerText = activeChatPartner.partnerName;
    const sb = document.getElementById('chat-partner-sub');
    if (sb) sb.innerText = subj ? ('بخصوص: ' + subj) : 'محادثة مباشرة داخل القريّا الذكي';
    const modal = document.getElementById('chat-thread-modal');
    if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
    renderActiveChatBubbles();
    renderUserMessages();
    setTimeout(() => { const inp = document.getElementById('dm-body'); if (inp) inp.focus(); }, 100);
}

function closeDirectMessageModal() {
    activeChatPartner = null;
    const modal = document.getElementById('chat-thread-modal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
}

async function handleSendDirectMessage(e) {
    e.preventDefault();
    const body = document.getElementById('dm-body').value.trim();
    if (!body) return;
    const sess = await ensureAnonSession();
    if (!sess || !sess.uid || !sess.idToken) {
        showToast('تأكد من تفعيل الدخول الآمن والإنترنت وحاول مجدداً', 'error');
        return;
    }
    const myUid = sess.uid;
    const token = sess.idToken;
    const toUserId = document.getElementById('dm-to-userid').value.trim();
    const toName = document.getElementById('dm-to-name').value.trim() || 'إدارة القريّا الذكي';
    const msg = {
        id: 'msg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        ts: Date.now(),
        fromUid: myUid,
        fromUserId: myUid,
        fromName: isStaff() ? 'إدارة القريّا الذكي' : currentUser.name,
        viaAdmin: isStaff(),
        toUserId,
        toName,
        subject: document.getElementById('dm-subject').value.trim() || 'محادثة مباشرة',
        body,
        time: 'الآن'
    };
    const primaryMailbox = isStaff() ? (toUserId || myUid) : myUid;
    appMessages.unshift({ ...msg, _mailboxUid: primaryMailbox });
    safeSetLocal('qurayya_v4_msgs', appMessages);
    document.getElementById('dm-body').value = '';
    document.getElementById('dm-subject').value = 'محادثة مباشرة';
    renderActiveChatBubbles();
    renderUserMessages();
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/user_chats/${encodeURIComponent(primaryMailbox)}.json?auth=${encodeURIComponent(token)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg)
        });
        if (!res.ok) {
            showToast('تعذّر إرسال الرسالة للسحابة، تأكد من تحديث القواعد', 'error');
            return;
        }
        if (!isStaff() && toUserId && toUserId !== myUid && !toUserId.startsWith('usr-')) {
            fetch(`${FIREBASE_DB_URL}/qurayya_v4/user_chats/${encodeURIComponent(toUserId)}.json?auth=${encodeURIComponent(token)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(msg)
            }).catch(() => {});
        }
    } catch (err) {
        showToast('انقطع الاتصال، تأكد من الإنترنت وحاول مجدداً', 'error');
    }
}

const CATEGORY_TAGS_MAP = {
    directory: [
        ['صيدلية', '💊 صيدلية'],
        ['طبيب / عيادة', '🩺 طبيب / عيادة'],
        ['مخابر وأشعة', '🔬 مخابر تحاليل وأشعة'],
        ['خدمات تمريضية', '💉 خدمات تمريضية (إبر، ضماد، رعاية منزلية)'],
        ['عيادة بيطرية', '🐾 عيادة بيطرية'],
        ['نادي رياضي / Gym', '🏋️ نادي رياضي / Gym'],
        ['كوافير رجالي', '💈 كوافير رجالي'],
        ['كوافير نسائي', '💇‍♀️ كوافير نسائي'],
        ['عناية بالبشرة وتجميل', '✨ عناية بالبشرة وتجميل'],
        ['معلم صحية / كهربائي / صيانة أجهزة', '🛠️ بدي معلم الآن (صحية/كهرباء/صيانة)'],
        ['طاقة شمسية وكهربائيات', '☀️ طاقة شمسية وإنفرترات'],
        ['منجرة ونجارة', '🪚 منجرة ونجارة'],
        ['حدادة وألمنيوم', '⚒️ حدادة وألمنيوم'],
        ['بناء وبلاط ودهان', '🧱 بناء وبلاط ودهان'],
        ['خياطة وتفصيل', '🧵 خياطة وتفصيل'],
        ['ميكانيك وكهرباء سيارات', '🔧 ميكانيك وكهرباء سيارات'],
        ['ميكانيك ميتورات ودراجات', '🏍️ ميكانيك ميتورات ودراجات'],
        ['حرف وصناعات يدوية أخرى', '🛠️ حرف وصناعات يدوية أخرى'],
        ['مطاعم ومأكولات', '🥙 مطعم / حلويات'],
        ['ملحمة ولحوم', '🥩 ملحمة ولحوم'],
        ['سوبرماركت وميني ماركت', '🛒 سوبرماركت وميني ماركت'],
        ['محلات دخان ومشروبات', '🥤 محلات دخان ومشروبات'],
        ['مكتبة وقرطاسية', '📚 مكتبة وقرطاسية'],
        ['ألبسة', '👕 ألبسة'],
        ['ألبسة أوروبية', '🧥 ألبسة أوروبية'],
        ['محل أحذية', '👟 محل أحذية'],
        ['موبايلات وإكسسوارات وصيانة', '📱 موبايلات وإكسسوارات وصيانة'],
        ['خضار وفواكه', '🥬 خضار وفواكه'],
        ['مخبز ومعجنات', '🥖 مخبز ومعجنات'],
        ['مفروشات وأدوات منزلية', '🛋️ مفروشات وأدوات منزلية'],
        ['محلات تجارية أخرى', '🏪 محلات تجارية أخرى']
    ],
    offers: [
        ['عروض وحسومات', '🏷️ عرض خاص / حسم اليوم']
    ],
    transport: [
        ['تكسي وتوصيل', '🚕 تكسي طلبات'],
        ['دليفري طلبات', '🛵 دليفري توصيل'],
        ['سرافيس وباصات', '🚌 سرافيس وباصات']
    ],
    jobs: [
        ['فرصة عمل', '📢 فرصة عمل'],
        ['تعليم ودورات', '📐 تعليم ودورات'],
        ['عقارات وإيجارات', '🏠 عقارات وإيجارات']
    ],
    marketplace: [
        ['بيع مستعمل', '🏷️ بيع مستعمل (من البيت)'],
        ['بيع وكالة / جديد', '✨ بيع وكالة / جديد'],
        ['أثاث وأجهزة منزلية', '🛋️ أثاث وأجهزة منزلية'],
        ['موبايلات وإلكترونيات', '📱 موبايلات وإلكترونيات'],
        ['سيارات ودراجات', '🚗 سيارات ودراجات']
    ],
    initiatives: [
        ['دواء متوفر / مطلوب', '❤️ دواء متوفر / نداء دم / تكافل'],
        ['مبادرة مجتمعية وتكافل', '🤝 مبادرة مجتمعية وتكافل أهالي']
    ]
};

function syncSubTagsForCategory(preferredTag = '') {
    const catEl = document.getElementById('sub-category'), tagEl = document.getElementById('sub-tag');
    if (!catEl || !tagEl) return;
    const cat = catEl.value || 'directory';
    const opts = CATEGORY_TAGS_MAP[cat] || CATEGORY_TAGS_MAP.directory;
    const prevVal = preferredTag || tagEl.value || '';
    tagEl.innerHTML = opts.map(([val, lbl]) => `<option value="${esc(val)}">${esc(lbl)}</option>`).join('');
    if (opts.some(([val]) => val === prevVal)) {
        tagEl.value = prevVal;
    } else if (opts.length) {
        tagEl.value = opts[0][0];
    }
}

function togglePriceFieldVisibility(preferredTag = '') {
    const catEl = document.getElementById('sub-category');
    const wrap = document.getElementById('sub-price-wrap');
    if (!catEl) return;
    syncSubTagsForCategory(preferredTag);
    if (!wrap) return;
    const show = catEl.value === 'marketplace' || catEl.value === 'offers';
    wrap.classList.toggle('hidden', !show);
}
function openSubmitModal(defaultCat = 'directory') { ensureBackGuardState();
    if (!requireRegisteredUser('سجّل اسمك خلال 10 ثواني لإضافة خدمة أو إعلان ✍️', () => openSubmitModal(defaultCat))) return;
    document.getElementById('sub-edit-item-id').value = ''; const pkEl0 = document.getElementById('sub-edit-pending-key'); if (pkEl0) pkEl0.value = ''; const sbEl0 = document.getElementById('sub-submit-btn'); if (sbEl0) sbEl0.innerText = 'إرسال الطلب للمشرفين'; document.getElementById('sub-category').value = defaultCat;
    const pEl = document.getElementById('sub-price'); if (pEl) pEl.value = '';
    togglePriceFieldVisibility();
    clearSubImage();
    const obWrap = document.getElementById('sub-on-behalf-wrap');
    const obChk = document.getElementById('sub-on-behalf');
    if (obWrap) obWrap.classList.toggle('hidden', !isStaff());
    if (obChk) obChk.checked = isStaff();
    if (isStaff()) {
        document.getElementById('sub-author-realname').value = '';
        document.getElementById('sub-identity-proof').value = 'نشر إدارة بالنيابة';
    } else {
        if (currentUser.name !== 'زائر جديد') document.getElementById('sub-author-realname').value = currentUser.name;
        if (currentUser.identityProof) document.getElementById('sub-identity-proof').value = currentUser.identityProof;
    }
    document.getElementById('submit-modal').classList.remove('hidden'); document.getElementById('submit-modal').classList.add('flex');
}
function openSubmitModalFromSection() { const cat = ['directory', 'marketplace', 'offers', 'transport', 'jobs', 'initiatives'].includes(currentModalSection) ? currentModalSection : 'directory'; closeSectionModal(); openSubmitModal(cat); }
function openEditItemModal(itemId) { ensureBackGuardState();
    const t = appItems.find(i => i.id === itemId); if (!t || !isStaff()) return;
    document.getElementById('sub-edit-item-id').value = t.id;
    const pkEl = document.getElementById('sub-edit-pending-key'); if (pkEl) pkEl.value = '';
    const sbEl = document.getElementById('sub-submit-btn'); if (sbEl) sbEl.innerText = 'حفظ التعديلات ✓';
    document.getElementById('sub-author-realname').value = t.author || ''; document.getElementById('sub-identity-proof').value = 'تعديل مشرف';
    const obWrap = document.getElementById('sub-on-behalf-wrap');
    const obChk = document.getElementById('sub-on-behalf');
    if (obWrap) obWrap.classList.remove('hidden');
    if (obChk) obChk.checked = Boolean(t.postedOnBehalf || (!t.authorId && !t.authorAnonUid));
    document.getElementById('sub-category').value = t.category; document.getElementById('sub-title').value = t.title;
    const pEl = document.getElementById('sub-price'); if (pEl) pEl.value = t.price || '';
    togglePriceFieldVisibility(t.tag || '');
    document.getElementById('sub-location').value = t.location; document.getElementById('sub-phone').value = t.phone === 'غير محدد' ? '' : (t.phone || ''); document.getElementById('sub-desc').value = t.desc;
    loadExistingSubImages(t);
    document.getElementById('submit-modal').classList.remove('hidden'); document.getElementById('submit-modal').classList.add('flex');
}
function openEditPendingModal(fbKey) { ensureBackGuardState();
    if (!isStaff() || !hasAdminTabPerm('pending')) return;
    const t = appPendingItems.find(i => i._fbKey === fbKey); if (!t) return;
    document.getElementById('sub-edit-item-id').value = '';
    const pkEl = document.getElementById('sub-edit-pending-key'); if (pkEl) pkEl.value = fbKey;
    const sbEl = document.getElementById('sub-submit-btn'); if (sbEl) sbEl.innerText = 'حفظ تعديل الطلب ✓';
    document.getElementById('sub-author-realname').value = t.author || '';
    document.getElementById('sub-identity-proof').value = t.identityProof || '';
    const obWrap = document.getElementById('sub-on-behalf-wrap');
    const obChk = document.getElementById('sub-on-behalf');
    if (obWrap) obWrap.classList.remove('hidden');
    if (obChk) obChk.checked = Boolean(t.postedOnBehalf);
    document.getElementById('sub-category').value = t.category || 'directory';
    document.getElementById('sub-title').value = t.title || '';
    const pEl = document.getElementById('sub-price'); if (pEl) pEl.value = t.price || '';
    togglePriceFieldVisibility(t.tag || '');
    document.getElementById('sub-location').value = t.location || '';
    document.getElementById('sub-phone').value = t.phone === 'غير محدد' ? '' : (t.phone || '');
    document.getElementById('sub-desc').value = t.desc || '';
    loadExistingSubImages(t);
    document.getElementById('submit-modal').classList.remove('hidden'); document.getElementById('submit-modal').classList.add('flex');
}
function closeSubmitModal() { clearSubImage(); const eId = document.getElementById('sub-edit-item-id'); if (eId) eId.value = ''; const pkEl = document.getElementById('sub-edit-pending-key'); if (pkEl) pkEl.value = ''; const sbEl = document.getElementById('sub-submit-btn'); if (sbEl) sbEl.innerText = 'إرسال الطلب للمشرفين'; document.getElementById('submit-modal').classList.add('hidden'); document.getElementById('submit-modal').classList.remove('flex'); }

let isSubmittingItem = false;
let lastSubmittedSig = '';
let lastSubmittedTs = 0;

async function handleUserSubmission(e) {
    e.preventDefault();
    if (isSubmittingItem) return;
    const editId = document.getElementById('sub-edit-item-id').value;
    const _subEditPendEl = document.getElementById('sub-edit-pending-key'); const editPendingKey = ((_subEditPendEl && _subEditPendEl.value) || '').trim();
    const preCategory = document.getElementById('sub-category').value;
    const preTitle = document.getElementById('sub-title').value.trim();
    const sig = `${preCategory}|${preTitle.toLowerCase()}`;
    if (!editId && !editPendingKey && sig === lastSubmittedSig && (Date.now() - lastSubmittedTs < 15000)) {
        showToast('تم إرسال هذا الإعلان للتو، يرجى عدم التكرار ✓', 'warning');
        return;
    }
    if (!isStaff()) {
        const now = Date.now(), recent = safeGet('qurayya_rate_limit', []).filter(ts => now - ts < 3600000);
        if (recent.length >= 2) { showToast('الحد الأقصى طلبان كل ساعة لمنع إساءة الاستخدام؛ يرجى المحاولة لاحقاً', 'error'); return; }
    }
    isSubmittingItem = true;
    const subBtn = document.getElementById('sub-submit-btn');
    const origBtnText = subBtn ? subBtn.innerText : 'إرسال الطلب للمشرفين';
    const finalImages = [];
    const blobsCount = subImageEntries.filter(x => x.type === 'blob').length;
    let uploadedSoFar = 0;
    if (subBtn) {
        subBtn.disabled = true;
        subBtn.innerText = blobsCount > 0 ? `جاري رفع الصور (1/${blobsCount})...` : 'جاري النشر... ⏳';
    }
    try {
        try {
            for (const en of subImageEntries) {
                if (en.type === 'url') {
                    const c = safeImgUrl(en.url);
                    if (c) finalImages.push(c);
                } else if (en.type === 'blob') {
                    uploadedSoFar++;
                    if (subBtn) subBtn.innerText = `جاري رفع الصور (${uploadedSoFar}/${blobsCount})...`;
                    const u = await uploadCompressedImage(en.blob);
                    finalImages.push(u);
                }
            }
        } catch (err) {
            showToast('تعذر رفع الصور — تأكد من الإنترنت أو أزل الصور وحاول مجدداً', 'error');
            return;
        }
        if (subBtn) subBtn.innerText = 'جاري الحفظ والنشر... ⏳';
        const imageUrl = finalImages[0] || '';
        const realName = document.getElementById('sub-author-realname').value.trim(), idProof = document.getElementById('sub-identity-proof').value.trim(), category = document.getElementById('sub-category').value, tag = document.getElementById('sub-tag').value, title = document.getElementById('sub-title').value.trim(), price = ((document.getElementById('sub-price') && document.getElementById('sub-price').value) || '').trim().slice(0, 60), location = document.getElementById('sub-location').value.trim(), phone = document.getElementById('sub-phone').value.trim() || currentUser.contact || 'غير محدد', desc = document.getElementById('sub-desc').value.trim();
        if (!isStaff()) { currentUser.name = realName; currentUser.identityProof = idProof; if (phone && phone !== 'غير محدد' && !currentUser.contact) currentUser.contact = phone; safeSetLocal('qurayya_user_profile_v3', currentUser); safeSetLocal('qurayya_welcome_dismissed', true); syncUserProfileToCloud(); }

        const _subBehalfEl = document.getElementById('sub-on-behalf'); const onBehalf = isStaff() && Boolean(_subBehalfEl && _subBehalfEl.checked);
        if (editPendingKey && isStaff() && hasAdminTabPerm('pending')) {
            const pend = appPendingItems.find(i => i._fbKey === editPendingKey);
            if (!pend) { showToast('هذا الطلب لم يعد موجوداً في القائمة', 'error'); closeSubmitModal(); return; }
            if (!(await ensureFreshToken())) { showToast('انتهت جلسة المشرف — أعد تسجيل الدخول', 'error'); return; }
            const updatedFields = { category, tag, title, price, location, phone, desc, imageUrl, images: finalImages, author: realName, identityProof: idProof || pend.identityProof || '', postedOnBehalf: onBehalf };
            let patchOk = false;
            try {
                const patchRes = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/private_pending/${encodeURIComponent(editPendingKey)}.json${authQuery()}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updatedFields) });
                patchOk = Boolean(patchRes && patchRes.ok);
            } catch (_) { patchOk = false; }
            if (!patchOk) { showToast('تعذر حفظ التعديل على الطلب — تأكد من الإنترنت وحاول مجدداً', 'error'); return; }
            getItemImages(pend).forEach(oldU => { if (!finalImages.includes(oldU)) deleteRemoteImage(oldU); });
            Object.assign(pend, updatedFields);
            logStaffActivity(`عدّل طلباً معلقاً: ${title}`);
            closeSubmitModal(); updateAllViews(); showToast('تم حفظ تعديل الطلب — يمكنك الآن الموافقة عليه ✓'); return;
        }
        if (editId && isStaff()) {
            const ex = appItems.find(i => i.id === editId);
            if (ex) {
                getItemImages(ex).forEach(oldU => { if (!finalImages.includes(oldU)) deleteRemoteImage(oldU); });
                Object.assign(ex, { category, tag, title, price, location, phone, desc, imageUrl, images: finalImages, author: realName, postedOnBehalf: onBehalf, createdAt: 'معدّل الآن' });
                if (onBehalf) { ex.authorId = ''; ex.authorAnonUid = ''; }
            }
            safeSetLocal('qurayya_v4_items', appItems); await pushPublicDataToCloud(); logStaffActivity(`عدّل الإعلان: ${title}`);
            closeSubmitModal(); updateAllViews(); showToast('تم حفظ التعديلات ✓'); return;
        }
        if (isStaff()) {
            const newItem = { id: 'item-' + Date.now(), ts: Date.now(), category, tag, title, price, sold: false, location, phone, desc, imageUrl, images: finalImages, status: 'approved', author: realName, postedOnBehalf: onBehalf, authorId: onBehalf ? '' : currentUser.id, authorAnonUid: onBehalf ? '' : getActiveAuthUid(), rating: 5.0, votes: 1, createdAt: 'الآن' };
            appItems.unshift(newItem);
            safeSetLocal('qurayya_v4_items', appItems); await pushPublicDataToCloud(); logStaffActivity(`نشر خدمة مباشرة: ${title}`);
            lastSubmittedSig = sig; lastSubmittedTs = Date.now();
            document.getElementById('user-submit-form').reset(); closeSubmitModal(); updateAllViews();
            const directDeepLink = `https://qurayya-smart.github.io/?cat=${encodeURIComponent(newItem.category || 'directory')}&item=${encodeURIComponent(newItem.id)}`;
            triggerDevicePushNotification(`إضافة جديدة: ${tag}`, `تم نشر "${title}" في القريّا الذكي.`, false, newItem.imageUrl || '', directDeepLink, true);
            showToast('تم النشر مباشرة مع إرسال التنبيه ✓'); return;
        }
        const anonForSub = await ensureAnonSession();
        const pendingObj = { id: 'item-' + Date.now(), ts: Date.now(), category, tag, title, price, location, phone, desc, imageUrl, images: finalImages, author: realName, authorId: currentUser.id, authorAnonUid: (anonForSub && anonForSub.uid) || '', authorContact: currentUser.contact || '', identityProof: idProof, createdAt: 'الآن' };
        let postOk = false;
        try {
            const postRes = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/private_pending.json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pendingObj) });
            postOk = Boolean(postRes && postRes.ok);
        } catch (err) { postOk = false; }
        if (!postOk) {
            showToast('تعذّر إرسال الطلب للخادم — تأكد من الإنترنت وحاول مجدداً', 'error');
            return;
        }
        const nowSuccess = Date.now(), recentOk = safeGet('qurayya_rate_limit', []).filter(ts => nowSuccess - ts < 3600000);
        recentOk.push(nowSuccess); safeSetLocal('qurayya_rate_limit', recentOk);
        myLocalSubmissions.unshift(pendingObj); safeSetLocal('qurayya_my_pending', myLocalSubmissions);
        lastSubmittedSig = sig; lastSubmittedTs = Date.now();
        document.getElementById('user-submit-form').reset(); closeSubmitModal(); updateAllViews();
        showToast('تم إرسال طلبك بسرية للمشرفين! ستصلك رسالة موافقة في حسابك.');
    } finally {
        isSubmittingItem = false;
        if (subBtn) { subBtn.disabled = false; subBtn.innerText = origBtnText; }
    }
}

let logoTapCount = 0, logoTapTimer = null, longPressTimer = null;
function handleSecretLogoTap() { logoTapCount++; clearTimeout(logoTapTimer); if (logoTapCount >= 5) { logoTapCount = 0; openAdminLoginModal(); return; } logoTapTimer = setTimeout(() => { logoTapCount = 0; }, 1800); }
function startSecretLongPress() { longPressTimer = setTimeout(() => openAdminLoginModal(), 1500); }
function cancelSecretLongPress() { clearTimeout(longPressTimer); }
function openAdminLoginModal() { ensureBackGuardState(); if (isStaff()) { switchTab('profile', 3); return; } document.getElementById('admin-login-modal').classList.remove('hidden'); document.getElementById('admin-login-modal').classList.add('flex'); setTimeout(() => document.getElementById('admin-email-input').focus(), 100); }
function closeAdminLoginModal() { document.getElementById('admin-login-modal').classList.add('hidden'); document.getElementById('admin-login-modal').classList.remove('flex'); }

function toggleAdminPassVisibility() {
    const inp = document.getElementById('admin-pin-input');
    const eye = document.getElementById('admin-pass-eye');
    if (!inp) return;
    const isPass = inp.type === 'password';
    inp.type = isPass ? 'text' : 'password';
    if (eye) eye.innerText = isPass ? 'visibility_off' : 'visibility';
}

function showAdminLoginError(msg) {
    const box = document.getElementById('admin-login-error-box');
    if (box) { box.innerText = msg; box.classList.remove('hidden'); }
    showToast(msg, 'error');
}

function hideAdminLoginError() {
    const box = document.getElementById('admin-login-error-box');
    if (box) { box.innerText = ''; box.classList.add('hidden'); }
}

function normalizeAsciiDigits(str) {
    return str.replace(/[٠-٩]/g, d => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)]);
}

async function sendAdminPasswordReset() {
    const email = document.getElementById('admin-email-input').value.trim().toLowerCase();
    if (!email || !email.includes('@')) { showAdminLoginError('اكتب بريدك الإلكتروني أولاً ثم اضغط على نسيت كلمة السر'); return; }
    hideAdminLoginError();
    try {
        await fetch(`${AUTH_BASE}/accounts:sendOobCode?key=${FIREBASE_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestType: 'PASSWORD_RESET', email }) });
        showToast('إذا كان البريد مسجّلاً ضمن الإدارة فقد تم إرسال رابط إعادة التعيين إليه ✉️');
    } catch (err) { showAdminLoginError('تعذّر الاتصال بالخادم — تأكد من الإنترنت وجرّب مجدداً.'); }
}

async function handleAdminLogin(e) {
    e.preventDefault();
    hideAdminLoginError();
    const email = document.getElementById('admin-email-input').value.trim().toLowerCase();
    const password = normalizeAsciiDigits(document.getElementById('admin-pin-input').value.trim());
    const btn = document.getElementById('admin-login-submit-btn'); if (btn) btn.innerText = 'جاري التحقق الآمن...';
    try {
        const res = await fetch(`${AUTH_BASE}/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) });
        const data = await res.json();
        if (!res.ok || !data.idToken) {
            const code = (data && data.error && data.error.message) || 'UNKNOWN_ERROR';
            if (code.includes('INVALID_LOGIN_CREDENTIALS') || code.includes('INVALID_PASSWORD') || code.includes('EMAIL_NOT_FOUND')) {
                showAdminLoginError('البريد الإلكتروني أو كلمة السر غير صحيحة، تأكد منهما أو اضغط «نسيت كلمة السر».');
            } else if (code.includes('OPERATION_NOT_ALLOWED')) {
                showAdminLoginError('تسجيل الدخول غير مفعّل حالياً، يرجى مراجعة الإعدادات.');
            } else if (code.includes('TOO_MANY_ATTEMPTS')) {
                showAdminLoginError('تم إيقاف المحاولات مؤقتاً لكثرة الأخطاء — انتظر 5 دقائق أو اضغط «نسيت كلمة السر».');
            } else if (code.includes('USER_DISABLED')) {
                showAdminLoginError('هذا الحساب معطّل حالياً.');
            } else {
                showAdminLoginError(`تعذّر تسجيل الدخول (${code})`);
            }
            return;
        }
        const uid = data.localId;
        const staffRes = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/staff/${encodeURIComponent(uid)}.json?auth=${encodeURIComponent(data.idToken)}`);
        const staffRole = staffRes.ok ? await staffRes.json() : null;
        if (staffRole !== 'owner' && staffRole !== 'mod') {
            authSession = null;
            showAdminLoginError('هذا الحساب غير مخوّل للدخول إلى لوحة الإدارة (تحقق من عقدة staff في قاعدة البيانات).');
            return;
        }
        authSession = {
            idToken: data.idToken,
            refreshToken: data.refreshToken || '',
            expiresAt: Date.now() + (Number(data.expiresIn || 3600) - 120) * 1000,
            email: data.email.toLowerCase(),
            uid,
            role: staffRole === 'owner' ? 'owner' : 'moderator',
            name: staffRole === 'owner' ? 'المالك' : data.email.split('@')[0],
            perms: staffRole === 'owner'
                ? { pending: true, reports: true, daily: true, transport: true, emergency: true, approved: true, broadcast: true, fx: true, pharmacy: true }
                : {}
        };
        await pullPrivateStaffData(true);
        let loginActivityMsg = 'سجّل الدخول إلى لوحة الإدارة';
        if (staffRole === 'mod') {
            const mod = (appStaffMeta.moderators || []).find(m => (m.email || '').trim().toLowerCase() === authSession.email);
            if (mod && mod.active === false) { authSession = null; showAdminLoginError('حساب المشرف موقوف من المالك'); return; }
            const _newSess = generateStaffSessionId();
            const _devId = getOrCreateStaffDeviceId();
            const _devLbl = getShortDeviceLabel();
            authSession.sessionId = _newSess;
            authSession.deviceId = _devId;
            if (mod) {
                const isNewDevice = Boolean(mod.lastDeviceId && mod.lastDeviceId !== _devId);
                authSession.name = mod.name;
                authSession.perms = mod.perms || {};
                mod.uid = uid;
                mod.activeSessionId = _newSess;
                mod.lastDeviceId = _devId;
                mod.lastDeviceLabel = _devLbl;
                mod.lastLoginAt = Date.now();
                lastStaffMetaWriteTs = Date.now();
                if (isNewDevice) {
                    loginActivityMsg = `⚠️ دخل من جهاز جديد (${_devLbl}) — تم إنهاء الجلسة السابقة تلقائياً`;
                } else {
                    loginActivityMsg = `سجّل الدخول (${_devLbl})`;
                }
            }
        }
        saveStaffSession();
        document.getElementById('admin-pin-input').value = ''; hideAdminLoginError(); closeAdminLoginModal();
        document.getElementById('admin-dashboard-panel').classList.remove('hidden');
        applyStaffPermissionsUI(); logStaffActivity(loginActivityMsg);
        await pullPrivateUserChats();
        switchTab('profile', 3); updateAllViews();
        showToast(isOwner() ? 'أهلاً بك يا مالك المنصة 👑' : `مرحباً بك كمشرف: ${authSession.name} 🛡️`);
    } catch (err) {
        showAdminLoginError('تعذّر الاتصال بالخادم، تأكد من الإنترنت وجرّب مجدداً.');
    }
    finally { if (btn) btn.innerText = 'دخول آمن'; }
}

function logoutAdmin(silent = false) { authSession = null; saveStaffSession(); appPendingItems = []; appReports = []; document.getElementById('admin-status-chip').classList.add('hidden'); document.getElementById('admin-dashboard-panel').classList.add('hidden'); updateAllViews(); if (!silent) showToast('تم تسجيل الخروج الآمن'); }
function logStaffActivity(actionText) { if (!isStaff()) return; appStaffMeta.activityLog = [{ id: 'log-' + Date.now(), actor: authSession.name, role: authSession.role, action: actionText, time: new Date().toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' }) }, ...(appStaffMeta.activityLog || [])].slice(0, 40); pushStaffMetaToCloud(); }

function renderStaffDirectiveBox() {
    const box = document.getElementById('staff-directive-box');
    if (!box) return;
    const txtEl = document.getElementById('staff-directive-text');
    const timeEl = document.getElementById('staff-directive-time');
    const repWrap = document.getElementById('staff-directive-replies');
    const clearBtn = document.getElementById('staff-directive-clear-btn');
    if (box) box.classList.remove('hidden');
    if (txtEl) txtEl.innerText = (appStaffMeta && appStaffMeta.directive && String(appStaffMeta.directive).trim()) ? String(appStaffMeta.directive).trim() : 'لا توجد توجيهات جديدة من المالك حالياً.';
    if (timeEl) timeEl.innerText = (appStaffMeta && appStaffMeta.directiveTime) ? appStaffMeta.directiveTime : 'محدّث';
    const replies = Array.isArray(appStaffMeta && appStaffMeta.directiveReplies) ? appStaffMeta.directiveReplies : [];
    if (clearBtn) clearBtn.classList.toggle('hidden', !(isOwner() && replies.length > 0));
    if (repWrap) {
        if (!replies.length) {
            repWrap.classList.add('hidden');
            repWrap.innerHTML = '';
        } else {
            repWrap.classList.remove('hidden');
            repWrap.innerHTML = replies.map(r => {
                const isOwn = r.role === 'owner';
                const badge = isOwn ? '👑 المالك' : `🛡️ ${esc(r.author || 'مشرف')}`;
                return `<div class="p-2 rounded-xl bg-white dark:bg-deep-forest border border-amber-500/30 text-[11px]"><div class="flex justify-between items-center gap-2 mb-0.5"><strong class="${isOwn ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}">${badge}</strong><span class="text-[9px] text-slate-400 shrink-0">${esc(r.time || '')}</span></div><p class="text-xs leading-relaxed break-words">${esc(r.text || '')}</p></div>`;
            }).join('');
            repWrap.scrollTop = repWrap.scrollHeight;
        }
    }
}

async function sendStaffDirectiveReply(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!isStaff()) return;
    const inp = document.getElementById('staff-directive-reply-input');
    const btn = document.getElementById('staff-directive-reply-btn');
    const txt = (inp ? inp.value : '').trim().slice(0, 280);
    if (!txt) return;
    if (btn) { btn.disabled = true; btn.innerText = '...'; }
    try {
        if (await ensureFreshToken()) {
            try {
                const curRes = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/staff_meta/directiveReplies.json${authQuery()}`);
                if (curRes.ok) {
                    const curArr = await curRes.json();
                    if (Array.isArray(curArr)) appStaffMeta.directiveReplies = curArr;
                }
            } catch (_) {}
        }
        const replyObj = {
            id: 'rep-' + Date.now(),
            author: (authSession && authSession.name) ? authSession.name : (isOwner() ? 'المالك' : 'مشرف'),
            role: isOwner() ? 'owner' : 'mod',
            text: txt,
            time: new Date().toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' })
        };
        const existing = Array.isArray(appStaffMeta.directiveReplies) ? appStaffMeta.directiveReplies : [];
        appStaffMeta.directiveReplies = [...existing, replyObj].slice(-25);
        if (inp) inp.value = '';
        renderStaffDirectiveBox();
        await pushStaffMetaToCloud();
        showToast('تم إرسال ردّك بنجاح ✓');
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = 'رد'; }
    }
}

async function clearStaffDirectiveReplies() {
    if (!isOwner()) return;
    appStaffMeta.directiveReplies = [];
    renderStaffDirectiveBox();
    await pushStaffMetaToCloud();
    showToast('تم مسح ردود التوجيه ✓');
}

function hasAdminTabPerm(tab) {
    if (!isStaff()) return false;
    if (isOwner()) return true;
    const perms = authSession.perms || {};
    if (tab === 'owner' || tab === 'stats') return false;
    if (tab === 'users') return Boolean(perms.users || perms.pending);
    return Boolean(perms[tab]);
}

function handleExclusivePermToggle(mode) {
    const el = document.getElementById('perm-' + mode);
    if (!el || !el.checked) return;
    ['perm-pending', 'perm-daily', 'perm-transport', 'perm-approved', 'perm-emergency', 'perm-broadcast', 'perm-fx', 'perm-pharmacy'].forEach(id => {
        if (id !== 'perm-' + mode) {
            const box = document.getElementById(id);
            if (box) box.checked = false;
        }
    });
}

function applyStaffPermissionsUI() {
    if (!isStaff()) return;
    const chip = document.getElementById('admin-status-chip'); chip.innerText = isOwner() ? '👑 المالك' : `🛡️ مشرف: ${authSession.name}`; chip.classList.remove('hidden');
    document.getElementById('admin-panel-title').innerText = isOwner() ? 'لوحة تحكم المالك' : `لوحة المشرف: ${authSession.name}`;
    renderStaffDirectiveBox();
    const allTabs = ['fx', 'pharmacy', 'pending', 'reports', 'daily', 'transport', 'emergency', 'approved', 'broadcast', 'users', 'stats'];
    let firstTab = null;
    allTabs.forEach(t => {
        const btn = document.getElementById('admin-tab-' + t);
        const ok = hasAdminTabPerm(t);
        if (btn) btn.classList.toggle('hidden', !ok);
        if (ok && !firstTab) firstTab = t;
    });
    document.getElementById('admin-tab-owner').classList.toggle('hidden', !isOwner());
    const noPermsBox = document.getElementById('admin-no-perms-box');
    if (!firstTab) {
        [...allTabs, 'owner'].forEach(t => {
            const c = document.getElementById('admin-' + t + '-container');
            if (c) c.classList.add('hidden');
        });
        if (noPermsBox) noPermsBox.classList.remove('hidden');
        return;
    }
    if (noPermsBox) noPermsBox.classList.add('hidden');
    switchAdminSubTab(firstTab);
}

function switchAdminSubTab(tab) {
    if (!hasAdminTabPerm(tab)) return;
    ['fx', 'pharmacy', 'pending', 'reports', 'daily', 'transport', 'emergency', 'approved', 'broadcast', 'users', 'stats', 'owner'].forEach(t => {
        const btn = document.getElementById('admin-tab-' + t), c = document.getElementById('admin-' + t + '-container');
        if (!btn || !c) return;
        const allowed = hasAdminTabPerm(t);
        if (t === 'owner') btn.className = (t === tab ? 'col-span-3 py-2.5 rounded-xl text-xs font-extrabold bg-amber-600 text-white' : 'col-span-3 py-2.5 rounded-xl text-xs font-extrabold bg-amber-500/20 text-amber-900 border border-amber-500/40') + (allowed ? '' : ' hidden');
        else btn.className = (t === tab ? 'py-2 rounded-xl text-[11px] font-bold bg-deep-forest text-emerald-300' : 'py-2 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800') + (allowed ? '' : ' hidden');
        c.classList.toggle('hidden', !allowed || t !== tab);
    });
    if (tab === 'daily') populateAdminDailyForm(false);
    if (tab === 'fx' || tab === 'pharmacy') populateAdminSpecializedForms(true);
    if (tab === 'users') renderAdminUsersList();
    if (tab === 'stats') renderAdminWeeklyStats();
    if (tab === 'owner') renderOwnerManagementPanel();
}

function renderAdminWeeklyStats() {
    const c = document.getElementById('admin-stats-container');
    if (!c || !isOwner()) return;
    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const cats = [
        { id: 'marketplace', label: 'البيع الحر والمستعمل', icon: '🛒' },
        { id: 'directory', label: 'الدليل والمهن والأطباء', icon: '🏪' },
        { id: 'offers', label: 'العروض والحسومات', icon: '🏷️' },
        { id: 'transport', label: 'المواصلات والدليفري', icon: '🚕' },
        { id: 'jobs', label: 'الوظائف والتعليم', icon: '💼' },
        { id: 'initiatives', label: 'المبادرات والتكافل', icon: '🤝' }
    ];
    const weeklyItems = appItems.filter(i => getItemTimestamp(i) >= weekAgo);
    const weeklyUsers = appRegisteredUsers.filter(u => Number(u.joinedAt || 0) >= weekAgo);
    const marketItems = appItems.filter(i => i.category === 'marketplace');
    const soldMarketCount = marketItems.filter(i => i.sold === true).length;
    const rows = cats.map(cat => {
        const weekCount = weeklyItems.filter(i => i.category === cat.id).length;
        const totalCount = appItems.filter(i => i.category === cat.id).length;
        return { ...cat, weekCount, totalCount };
    }).sort((a, b) => (b.weekCount - a.weekCount) || (b.totalCount - a.totalCount));
    const topWeek = rows[0];
    const hasWeeklyActivity = weeklyItems.length > 0;
    const maxMetric = Math.max(1, ...rows.map(r => hasWeeklyActivity ? r.weekCount : r.totalCount));
    const barsHtml = rows.map(r => {
        const metric = hasWeeklyActivity ? r.weekCount : r.totalCount;
        const pct = Math.round((metric / maxMetric) * 100);
        return `<div class="space-y-1"><div class="flex justify-between items-center text-[11px]"><span class="font-bold">${r.icon} ${esc(r.label)}</span><span class="text-slate-500 dark:text-slate-300"><strong class="text-emerald-700 dark:text-emerald-300">${r.weekCount}</strong> هذا الأسبوع • ${r.totalCount} إجمالي</span></div><div class="w-full h-2 rounded-full bg-slate-200 dark:bg-deep-forest overflow-hidden"><div class="h-full rounded-full bg-emerald-500 transition-all" style="width:${pct}%"></div></div></div>`;
    }).join('');
    c.innerHTML = `<div class="emerald-hero text-white p-4 rounded-2xl border border-emerald-500/35"><div class="flex items-center justify-between mb-1"><span class="text-[10px] bg-emerald-500/25 text-emerald-200 px-2.5 py-0.5 rounded-full font-bold">📊 ملخص آخر 7 أيام</span><span class="text-[10px] text-gray-300">للمالك فقط</span></div><h4 class="text-sm font-extrabold text-emerald-300 mt-1">${hasWeeklyActivity ? `الأكثر طلباً هذا الأسبوع: ${topWeek.icon} ${esc(topWeek.label)}` : `أكبر قسم حالياً: ${topWeek.icon} ${esc(topWeek.label)}`}</h4><p class="text-[11px] text-gray-300 mt-0.5">${hasWeeklyActivity ? `سجّل ${topWeek.weekCount} إعلان جديد خلال آخر 7 أيام من أصل ${weeklyItems.length} إعلان.` : 'لا توجد إعلانات جديدة خلال آخر 7 أيام — الأرقام أدناه تعرض الإجمالي.'}</p></div><div class="grid grid-cols-2 gap-2.5"><div class="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-center"><strong class="block text-xl font-extrabold text-emerald-700 dark:text-emerald-300">${weeklyItems.length}</strong><span class="text-[11px] text-slate-500 dark:text-slate-300">إعلانات جديدة هالأسبوع</span></div><div class="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/25 text-center"><strong class="block text-xl font-extrabold text-sky-700 dark:text-sky-300">${weeklyUsers.length}</strong><span class="text-[11px] text-slate-500 dark:text-slate-300">حسابات جديدة هالأسبوع</span></div><div class="p-3 rounded-2xl bg-teal-500/10 border border-teal-500/25 text-center"><strong class="block text-xl font-extrabold text-teal-700 dark:text-teal-300">${soldMarketCount} / ${marketItems.length}</strong><span class="text-[11px] text-slate-500 dark:text-slate-300">مباع في البيع الحر</span></div><div class="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-center"><strong class="block text-xl font-extrabold text-amber-700 dark:text-amber-300">${Number(uniqueVisitorsCount || 1).toLocaleString('en-US')}</strong><span class="text-[11px] text-slate-500 dark:text-slate-300">إجمالي الزوار الفريدين</span></div></div><div class="p-3.5 rounded-2xl bg-slate-500/5 border border-emerald-500/15 space-y-2.5"><h5 class="text-xs font-extrabold">توزيع الإعلانات حسب القسم</h5>${barsHtml}</div><div class="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/15 flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300"><span>⏳ معلّق: ${appPendingItems.length}</span><span>🚩 بلاغات: ${appReports.length}</span><span>👥 الحسابات: ${appRegisteredUsers.length}</span></div>`;
}

async function changeOwnerPassword() {
    if (!isStaff()) return;
    const newPassword = document.getElementById('owner-new-pin').value.trim();
    if (newPassword.length < 6) { showToast('كلمة السر يجب أن تكون 6 خانات على الأقل', 'error'); return; }
    try {
        const res = await fetch(`${AUTH_BASE}/accounts:update?key=${FIREBASE_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: authSession.idToken, password: newPassword, returnSecureToken: true }) });
        const data = await res.json(); if (!res.ok) throw new Error('err');
        authSession.idToken = data.idToken; document.getElementById('owner-new-pin').value = '';
        logStaffActivity('غيّر كلمة سر حسابه'); showToast('تم تغيير كلمة السر بنجاح 🔒');
    } catch (err) { showToast('أعد تسجيل الدخول ثم حاول تغيير كلمة السر', 'error'); }
}
async function updateStaffDirective() {
    if (!isOwner()) return; const txt = document.getElementById('owner-directive-input').value.trim(); if (!txt) return;
    appStaffMeta.directive = txt; appStaffMeta.directiveTime = new Date().toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('owner-directive-input').value = ''; await pushStaffMetaToCloud(); applyStaffPermissionsUI(); showToast('تم تحديث التوجيه للمشرفين ✓');
}
async function addNewModerator() {
    if (!isOwner()) return;
    const name = document.getElementById('new-mod-name').value.trim(), email = document.getElementById('new-mod-email').value.trim().toLowerCase(), roleLabel = document.getElementById('new-mod-role').value.trim() || 'مشرف مجتمعي';
    if (!name || !email || !email.includes('@')) { showToast('أدخل اسم المشرف وبريده الإلكتروني المسجّل في Firebase', 'error'); return; }
    lastStaffMetaWriteTs = Date.now();
    const pPend = document.getElementById('perm-pending').checked; const perms = { pending: pPend, reports: pPend, daily: document.getElementById('perm-daily').checked, transport: document.getElementById('perm-transport').checked, approved: document.getElementById('perm-approved').checked, emergency: document.getElementById('perm-emergency').checked, broadcast: document.getElementById('perm-broadcast').checked, fx: Boolean(document.getElementById('perm-fx') && document.getElementById('perm-fx').checked), pharmacy: Boolean(document.getElementById('perm-pharmacy') && document.getElementById('perm-pharmacy').checked) };
    appStaffMeta.moderators = [{ id: 'mod-' + Date.now(), name, email, roleLabel, perms, active: true }, ...(appStaffMeta.moderators || []).filter(m => (m.email || '').toLowerCase() !== email)];
    appStaffMeta.activityLog = [{ id: 'log-' + Date.now(), actor: authSession.name, role: authSession.role, action: `أضاف المشرف: ${name}`, time: new Date().toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' }) }, ...(appStaffMeta.activityLog || [])].slice(0, 40);
    ['new-mod-name', 'new-mod-email', 'new-mod-pin', 'new-mod-role'].forEach(id => document.getElementById(id).value = '');
    renderOwnerManagementPanel();
    await pushStaffMetaToCloud();
    showToast(`تمت إضافة المشرف "${name}" وحفظه بالقائمة ✓`);
}
async function syncModeratorStaffNode(uid, isActive) {
    if (!uid || !isOwner() || !(await ensureFreshToken())) return;
    try {
        if (isActive) {
            await fetch(`${FIREBASE_DB_URL}/qurayya_v4/staff/${encodeURIComponent(uid)}.json${authQuery()}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify('mod')
            });
            appStaffUids[uid] = 'mod';
        } else {
            await fetch(`${FIREBASE_DB_URL}/qurayya_v4/staff/${encodeURIComponent(uid)}.json${authQuery()}`, { method: 'DELETE' });
            delete appStaffUids[uid];
        }
    } catch (e) {}
}
async function toggleModeratorActive(id) {
    const m = (appStaffMeta.moderators || []).find(x => x.id === id);
    if (!m) return;
    m.active = m.active === false ? true : false;
    if (m.uid) await syncModeratorStaffNode(m.uid, m.active !== false);
    await pushStaffMetaToCloud();
    renderOwnerManagementPanel();
    showToast(m.active !== false ? `تم تفعيل المشرف "${m.name}" ✓` : `تم إيقاف صلاحيات "${m.name}" فوراً ✓`);
}
async function deleteModerator(id) {
    const m = (appStaffMeta.moderators || []).find(x => x.id === id);
    if (m && m.uid) await syncModeratorStaffNode(m.uid, false);
    appStaffMeta.moderators = (appStaffMeta.moderators || []).filter(x => x.id !== id);
    await pushStaffMetaToCloud();
    renderOwnerManagementPanel();
    showToast('تم حذف المشرف وسحب صلاحياته ✓');
}
async function setModeratorPreset(id, mode) {
    if (!isOwner()) return;
    const m = (appStaffMeta.moderators || []).find(x => x.id === id);
    if (!m) return;
    lastStaffMetaWriteTs = Date.now();
    m.perms = {
        pending: false, reports: false, daily: false, transport: false,
        approved: false, emergency: false, broadcast: false,
        fx: mode === 'fx',
        pharmacy: mode === 'pharmacy'
    };
    m.roleLabel = mode === 'pharmacy' ? 'مشرف مناوبة الصيدلية' : 'مشرف سعر الصرف';
    renderOwnerManagementPanel();
    await pushStaffMetaToCloud();
    showToast(mode === 'pharmacy' ? `تم حصر "${m.name}" بصلاحية 💊 الصيدلية فقط ✓` : `تم حصر "${m.name}" بصلاحية 💵 الصرافة فقط ✓`);
}

function renderOwnerManagementPanel() {
    const list = document.getElementById('owner-moderators-list'), cnt = document.getElementById('owner-mods-count'), logEl = document.getElementById('owner-activity-log'), mods = appStaffMeta.moderators || [];
    const staffModUids = Object.entries(appStaffUids || {}).filter(([, role]) => role === 'mod').map(([uid]) => uid);
    const totalCount = Math.max(mods.length, staffModUids.length);
    if (cnt) cnt.innerText = totalCount;
    const unlinkedCount = Math.max(0, staffModUids.length - mods.length);
    const unlinkedHtml = unlinkedCount > 0 ? `<div class="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-900 dark:text-amber-200"><strong>🛡️ يوجد ${unlinkedCount} مشرف إضافي مفعّل في قاعدة البيانات (عقدة staff)</strong> — أضف اسمه وإيميله بالنموذج أعلاه لتظهر بطاقته وتخصص صلاحياته هنا.</div>` : '';
    const formatModPermsBadges = (p) => {
        if (!p || typeof p !== 'object') return '<span class="text-[10px] text-rose-600 font-bold">بدون صلاحيات</span>';
        const tags = [];
        if (p.pharmacy) tags.push('💊 الصيدلية');
        if (p.fx) tags.push('💵 الصرافة');
        if (p.pending || p.reports) tags.push('📋 الطلبات والبلاغات');
        if (p.daily) tags.push('💧 النبض');
        if (p.transport) tags.push('🚕 المواصلات');
        if (p.approved) tags.push('📢 المنشورة');
        if (p.emergency) tags.push('🚨 الطوارئ');
        if (p.broadcast) tags.push('🔔 البث');
        return tags.length ? tags.map(t => `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">${t}</span>`).join(' ') : '<span class="text-[10px] text-rose-600 font-bold">بدون صلاحيات</span>';
    };
    if (list) list.innerHTML = (!mods.length && !unlinkedHtml) ? `<p class="text-xs text-slate-400 text-center py-2">لا يوجد مشرفون بعد.</p>` : mods.map(m => `<div class="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 space-y-2"><div class="flex justify-between items-center gap-2"><div class="min-w-0"><strong class="text-xs">${esc(m.name)}</strong> <span class="text-[10px] px-2 py-0.5 rounded-full ${m.active !== false ? 'bg-emerald-500/20 text-emerald-700' : 'bg-red-100 text-error'}">${m.active !== false ? 'نشط' : 'موقوف'}</span><span class="text-[10px] text-slate-500 block truncate">${esc(m.email)} • ${esc(m.roleLabel)}${m.lastDeviceLabel ? ` • 📱 ${esc(m.lastDeviceLabel)}` : ''}</span></div><div class="flex gap-1 shrink-0"><button data-act="toggle-mod" data-id="${safeId(m.id)}" class="p-1.5 rounded-xl bg-amber-500/15 text-amber-700"><span class="material-symbols-outlined text-[16px]">${m.active !== false ? 'pause_circle' : 'play_circle'}</span></button><button data-act="del-mod" data-id="${safeId(m.id)}" class="p-1.5 rounded-xl bg-red-500/15 text-error"><span class="material-symbols-outlined text-[16px]">delete</span></button></div></div><div class="flex flex-wrap items-center gap-1">${formatModPermsBadges(m.perms)}</div><div class="flex flex-wrap gap-1.5 pt-1 border-t border-emerald-500/10"><button type="button" data-act="mod-preset-pharmacy" data-id="${safeId(m.id)}" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">حصر بـ 💊 الصيدلية فقط</button><button type="button" data-act="mod-preset-fx" data-id="${safeId(m.id)}" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">حصر بـ 💵 الصرافة فقط</button></div></div>`).join('') + unlinkedHtml;
    if (logEl) { const logs = appStaffMeta.activityLog || []; logEl.innerHTML = !logs.length ? `<p class="text-[11px] text-slate-400 text-center py-2">لا نشاطات بعد.</p>` : logs.map(l => `<div class="p-2 rounded-xl bg-slate-500/10 text-[11px] flex justify-between gap-2"><span><strong>${l.role === 'owner' ? '👑' : '🛡️'} ${esc(l.actor)}:</strong> ${esc(l.action)}</span><span class="text-[10px] text-slate-400 shrink-0">${esc(l.time)}</span></div>`).join(''); }
}

function renderAdminLists() {
    const pCont = document.getElementById('admin-pending-container'), rCont = document.getElementById('admin-reports-container'), aCont = document.getElementById('admin-approved-container');
    const catNames = { directory: 'دليل الخدمات', offers: 'عروض اليوم', marketplace: 'البيع الحر والمستعمل', transport: 'المواصلات والدليفري', jobs: 'الوظائف والتعليم', initiatives: 'المبادرات والتكافل' };
    pCont.innerHTML = !appPendingItems.length ? `<p class="text-xs text-center text-slate-400 py-4">لا توجد طلبات معلقة حالياً ✓</p>` : appPendingItems.map(item => {
        const pKey = safeId(item._fbKey);
        const reqPhone = (item.phone && item.phone !== 'غير محدد') ? item.phone : (item.authorContact || '');
        const reqDigits = String(reqPhone).replace(/\D/g, '');
        const reqHasWa = /^09\d{8}$/.test(reqDigits) || /^9639\d{8}$/.test(reqDigits);
        const reqHasDm = Boolean(item.authorAnonUid || item.authorId);
        const catLabel = catNames[item.category] || item.category || 'عام';
        return `<div data-pending-card="${pKey}" class="pending-card-anim p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-2.5">
            <div class="bg-white/85 dark:bg-deep-forest/90 rounded-xl p-2.5 border border-amber-500/25 space-y-1.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="text-[11px] font-extrabold text-amber-800 dark:text-amber-300 flex items-center gap-1"><span class="material-symbols-outlined text-[15px]">person</span>مقدّم الطلب: ${esc(item.author || 'غير معروف')}</span>
                    <span class="text-[10px] text-slate-400">${esc((() => { const _ts = getItemTimestamp(item); return _ts ? formatArabicRelativeTime(_ts, item.createdAt || 'جديد') : (item.createdAt || 'جديد'); })())}</span>
                </div>
                <div class="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3 gap-y-1">
                    <span><strong>العنوان:</strong> ${esc(item.identityProof || 'غير مرفق')}</span>
                    <span><strong>الهاتف:</strong> <span dir="ltr">${esc(reqPhone || 'غير مرفق')}</span></span>
                </div>
                <div class="flex items-center gap-1.5 flex-wrap pt-1">
                    ${reqHasWa ? `<button type="button" data-act="pending-wa" data-key="${pKey}" class="bg-emerald-600 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1"><span class="material-symbols-outlined text-[13px]">chat</span><span>واتساب الناشر</span></button>` : ''}
                    ${reqHasDm ? `<button type="button" data-act="pending-dm" data-key="${pKey}" class="bg-amber-600 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1"><span class="material-symbols-outlined text-[13px]">mail</span><span>مراسلة داخل التطبيق</span></button>` : ''}
                </div>
            </div>
            <div class="bg-white dark:bg-deep-slate rounded-2xl p-3 border border-emerald-500/25 shadow-sm">
                <div class="flex items-center justify-between gap-1.5 flex-wrap mb-1.5">
                    <span class="text-[10px] font-bold text-slate-400">👁️ معاينة المنشور كما سيظهر للناس:</span>
                    <div class="flex items-center gap-1 flex-wrap"><span class="text-[10px] bg-slate-500/15 text-slate-600 dark:text-slate-300 font-bold px-2 py-0.5 rounded-full">${esc(catLabel)}</span><span class="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full">${esc(item.tag)}</span></div>
                </div>
                ${buildItemImagesGalleryHTML(getItemImages(item), item.title, "h-36")}
                <h4 class="font-extrabold text-sm break-words">${esc(item.title)}</h4>
                ${buildProminentPriceHTML(item.price, false)}
                <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed my-1.5 break-words">${esc(item.desc)}</p>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap pt-1.5 border-t border-emerald-500/10">
                    <span class="flex items-center gap-0.5"><span class="material-symbols-outlined text-[14px] text-emerald-500">location_on</span>${esc(item.location || 'القريّا')}</span>
                    ${item.phone && item.phone !== 'غير محدد' ? `<span class="flex items-center gap-0.5" dir="ltr"><span class="material-symbols-outlined text-[14px] text-emerald-500">call</span>${esc(item.phone)}</span>` : ''}
                </div>
            </div>
            <div class="flex flex-wrap gap-2">
                <button data-act="approve-pending" data-key="${pKey}" class="flex-1 min-w-[100px] bg-emerald-600 text-white py-2 rounded-xl text-[11px] font-bold">موافقة ونشر</button>
                <button data-act="approve-pending-tg" data-key="${pKey}" class="flex-1 min-w-[115px] bg-sky-600 text-white py-2 rounded-xl text-[11px] font-bold">موافقة + تليغرام ✈️</button>
                <button data-act="edit-pending" data-key="${pKey}" class="px-3 bg-amber-500/15 text-amber-700 dark:text-amber-300 py-2 rounded-xl text-[11px] font-bold flex items-center gap-1"><span class="material-symbols-outlined text-[15px]">edit</span><span>تعديل</span></button>
                <button data-act="reject-pending" data-key="${pKey}" class="px-3.5 bg-red-100 text-error py-2 rounded-xl text-[11px] font-bold">رفض</button>
            </div>
        </div>`;
    }).join('');
    rCont.innerHTML = !appReports.length ? `<p class="text-xs text-center text-slate-400 py-4">لا توجد بلاغات حالياً ✓</p>` : appReports.map(r => {
        const isSoldReq = String(r.reason || '').includes('تم البيع');
        const isDelReq = String(r.reason || '').includes('طلب حذف');
        const boxCls = isSoldReq ? 'bg-teal-500/10 border border-teal-500/30' : (isDelReq ? 'bg-amber-500/10 border border-amber-500/35' : 'bg-red-500/10 border border-red-500/30');
        const titleCls = isSoldReq ? 'text-teal-700 dark:text-teal-300' : (isDelReq ? 'text-amber-800 dark:text-amber-300' : 'text-error');
        const icon = isSoldReq ? '🏷️' : (isDelReq ? '🗑️' : '🚩');
        const actionBtn = isSoldReq
            ? `<button data-act="approve-sold-report" data-id="${safeId(r.itemId)}" data-key="${safeId(r._fbKey)}" class="flex-1 bg-teal-600 text-white py-1.5 rounded-xl text-[11px] font-bold">تأكيد «تم البيع ✓»</button>`
            : `<button data-act="del-reported" data-id="${safeId(r.itemId)}" data-key="${safeId(r._fbKey)}" class="flex-1 bg-error text-white py-1.5 rounded-xl text-[11px] font-bold">${isDelReq ? 'موافقة وحذف المنشور ✓' : 'حذف الإعلان'}</button>`;
        const dismissLabel = isDelReq ? 'رفض (إبقاء المنشور)' : 'إغلاق';
        return `<div class="p-3 rounded-2xl ${boxCls} text-xs space-y-1"><div class="flex justify-between font-bold ${titleCls}"><span>${icon} ${esc(r.reason)}</span><span class="text-[10px] text-slate-400">${esc(r.ts ? formatArabicRelativeTime(r.ts, r.time || 'جديد') : (r.time || 'جديد'))}</span></div><p class="font-bold">على إعلان: ${esc(r.itemTitle)}</p>${r.notes ? `<p>${esc(r.notes)}</p>` : ''}<div class="flex gap-2 pt-1.5">${actionBtn}<button data-act="dismiss-report" data-key="${safeId(r._fbKey)}" class="px-3 bg-slate-200 dark:bg-slate-800 py-1.5 rounded-xl text-[11px] font-bold">${dismissLabel}</button></div></div>`;
    }).join('');
    renderAdminUsersList();
    renderBroadcastSubsCount();
    if (isOwner()) renderAdminWeeklyStats();
    aCont.innerHTML = !appItems.length ? `<p class="text-xs text-center text-slate-400 py-4">لا توجد منشورات بعد.</p>` : appItems.map(item => `<div class="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/15 flex justify-between items-center gap-2"><div class="min-w-0"><span class="text-[10px] text-emerald-600 font-bold">${esc(item.tag)}${item.price ? ' • 💰 ' + esc(item.price) : ''}${item.sold ? ' • ✓ تم البيع' : ''}</span><h5 class="font-bold text-xs truncate ${item.sold ? 'line-through text-slate-400' : ''}">${esc(item.title)}</h5></div><div class="flex gap-1 shrink-0">${item.category === 'marketplace' ? `<button data-act="toggle-sold-staff" data-id="${safeId(item.id)}" class="p-1.5 rounded-xl ${item.sold ? 'bg-rose-500/15 text-rose-600' : 'bg-teal-500/15 text-teal-600'}" title="${item.sold ? 'إعادة للبيع' : 'تحديد كـ تم البيع'}"><span class="material-symbols-outlined text-[16px]">${item.sold ? 'replay' : 'sell'}</span></button>` : ''}<button data-act="post-item-tg" data-id="${safeId(item.id)}" class="p-1.5 rounded-xl bg-sky-500/15 text-sky-600" title="نشر على قناة تليغرام"><span class="material-symbols-outlined text-[16px]">send</span></button><button data-act="edit-item" data-id="${safeId(item.id)}" class="p-1.5 rounded-xl bg-amber-500/15 text-amber-700"><span class="material-symbols-outlined text-[16px]">edit</span></button><button data-act="del-post-staff" data-id="${safeId(item.id)}" class="p-1.5 rounded-xl bg-red-500/15 text-error"><span class="material-symbols-outlined text-[16px]">delete</span></button></div></div>`).join('');
}

const approvingPendingKeys = new Set();
async function adminApprovePending(fbKey, alsoTelegram = false) {
    if (!fbKey || approvingPendingKeys.has(fbKey)) return;
    const t = appPendingItems.find(i => i._fbKey === fbKey); if (!t) return;
    approvingPendingKeys.add(fbKey);
    showToast('جاري الاعتماد والنشر... ⏳', 'success');
    try {
        lastPublicWriteTs = Date.now();
        const onBehalfAppr = Boolean(t.postedOnBehalf);
        const newItem = { id: t.id || ('item-' + Date.now()), ts: t.ts || Date.now(), category: t.category || 'directory', tag: t.tag || 'خدمات عامة', title: t.title, price: t.price || '', sold: false, location: t.location || 'القريّا', phone: t.phone || 'غير محدد', desc: t.desc || '', imageUrl: getItemImages(t)[0] || '', images: getItemImages(t), status: 'approved', author: t.author || 'صاحب الإعلان', postedOnBehalf: onBehalfAppr, authorId: onBehalfAppr ? '' : (t.authorId || ''), authorAnonUid: onBehalfAppr ? '' : (t.authorAnonUid || ''), rating: 5.0, votes: 1, createdAt: 'تمت الموافقة الآن' };
        if (!appItems.some(i => i.id === newItem.id)) {
            appItems.unshift(newItem);
            safeSetLocal('qurayya_v4_items', appItems);
            const saved = await pushPublicDataToCloud();
            if (!saved) {
                appItems = appItems.filter(i => i.id !== newItem.id);
                safeSetLocal('qurayya_v4_items', appItems);
                showToast('لم يتم حفظ الموافقة — تأكد من الإنترنت أو أعد تسجيل الدخول', 'error');
                return;
            }
        }
        const _apprCard = document.querySelector('[data-pending-card="' + safeId(fbKey) + '"]');
        if (_apprCard) {
            _apprCard.classList.add('pending-card-approve');
            try { if (navigator.vibrate) navigator.vibrate(20); } catch (e) {}
            await new Promise(r => setTimeout(r, 250));
        }
        const _rejCard = document.querySelector('[data-pending-card="' + safeId(fbKey) + '"]');
    if (_rejCard) {
        _rejCard.classList.add('pending-card-reject');
        try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) {}
        await new Promise(r => setTimeout(r, 250));
    }
    appPendingItems = appPendingItems.filter(i => i._fbKey !== fbKey);
        try { await fetch(`${FIREBASE_DB_URL}/qurayya_v4/private_pending/${encodeURIComponent(fbKey)}.json${authQuery()}`, { method: 'DELETE' }); } catch (e) {}
        const targetMailboxUid = t.authorAnonUid || '';
        if (targetMailboxUid) {
            const supportMsg = { id: 'msg-approve-' + Date.now(), ts: Date.now(), fromUid: authSession.uid, fromUserId: authSession.uid, fromName: 'إدارة القريّا الذكي', viaAdmin: true, toUserId: targetMailboxUid, toName: t.author || 'مستخدم', subject: `إخطار بالموافقة على منشورك: ${t.title}`, body: `مرحباً ${t.author || ''}، تمت الموافقة على منشورك (${t.title}) وأصبح الآن منشوراً لجميع أهالي القريّا. نتمنى لك كل التوفيق!`, time: 'الآن' };
            try { await fetch(`${FIREBASE_DB_URL}/qurayya_v4/user_chats/${encodeURIComponent(targetMailboxUid)}.json${authQuery()}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(supportMsg) }); } catch (e) {}
        }
        logStaffActivity(`وافق على نشر: ${t.title}`);
        updateAllViews();
        const apprDeepLink = `https://qurayya-smart.github.io/?cat=${encodeURIComponent(newItem.category || 'directory')}&item=${encodeURIComponent(newItem.id)}`;
        triggerDevicePushNotification(`إضافة جديدة: ${t.tag}`, `تم نشر "${t.title}" في القريّا الذكي.`, false, newItem.imageUrl || '', apprDeepLink, true);
        if (alsoTelegram) {
            const tgBody = (newItem.price ? `💰 السعر: ${newItem.price}\n` : '') + (newItem.desc || '');
            const deepLink = `https://qurayya-smart.github.io/?cat=${encodeURIComponent(newItem.category || 'directory')}&item=${encodeURIComponent(newItem.id)}`;
            const tgOk = await postToTelegramChannel({ mode: 'item', tag: newItem.tag, title: newItem.title, body: tgBody, author: newItem.author || '', phone: (newItem.phone && newItem.phone !== 'غير محدد') ? newItem.phone : '', location: newItem.location, deepLink, images: getItemImages(newItem) });
            if (tgOk) showToast('تم النشر بالتطبيق وعلى قناة تليغرام ✈️');
        }
    } finally {
        approvingPendingKeys.delete(fbKey);
    }
}
async function adminRejectPending(fbKey) {
    if (!isStaff() || !(await ensureFreshToken())) return;
    const t = appPendingItems.find(i => i._fbKey === fbKey);
    let ok = false;
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/private_pending/${encodeURIComponent(fbKey)}.json${authQuery()}`, { method: 'DELETE' });
        ok = Boolean(res && res.ok);
    } catch (e) { ok = false; }
    if (!ok) { showToast('تعذّر رفض الطلب — تأكد من الإنترنت وحاول مجدداً', 'error'); return; }
    if (t) deleteAllItemImages(t);
    appPendingItems = appPendingItems.filter(i => i._fbKey !== fbKey);
    logStaffActivity('رفض طلباً معلقاً'); updateAllViews(); showToast('تم رفض الطلب', 'warning');
}
async function dismissReport(fbKey) {
    if (!isStaff() || !(await ensureFreshToken())) return;
    let ok = false;
    try {
        const res = await fetch(`${FIREBASE_DB_URL}/qurayya_v4/reports/${encodeURIComponent(fbKey)}.json${authQuery()}`, { method: 'DELETE' });
        ok = Boolean(res && res.ok);
    } catch (e) { ok = false; }
    if (!ok) { showToast('تعذّر إغلاق البلاغ — تأكد من الإنترنت وحاول مجدداً', 'error'); return; }
    appReports = appReports.filter(r => r._fbKey !== fbKey);
    updateAllViews(); showToast('تم إغلاق البلاغ ✓');
}
async function adminDeleteItem(id) { const t = appItems.find(i => i.id === id); if (t) deleteAllItemImages(t); appItems = appItems.filter(i => i.id !== id); safeSetLocal('qurayya_v4_items', appItems); await pushPublicDataToCloud(); logStaffActivity('حذف إعلاناً'); updateAllViews(); showToast('تم الحذف', 'warning'); }

async function saveCityPulseAndDailyAdmin() {
    appCityPulse = { pharmacy: document.getElementById('pulse-edit-pharmacy').value.trim() || appCityPulse.pharmacy, pharmacyLoc: document.getElementById('pulse-edit-pharmacy-loc').value.trim() || appCityPulse.pharmacyLoc, transport: document.getElementById('pulse-edit-trans').value.trim() || appCityPulse.transport, transportSub: document.getElementById('pulse-edit-trans-sub').value.trim() || appCityPulse.transportSub, water: document.getElementById('pulse-edit-water').value.trim() || appCityPulse.water, waterSub: document.getElementById('pulse-edit-water-sub').value.trim() || appCityPulse.waterSub, bread: document.getElementById('daily-edit-bread').value.trim() || appCityPulse.bread, tanker: document.getElementById('daily-edit-tanker').value.trim() || appCityPulse.tanker, gas: document.getElementById('daily-edit-gas').value.trim() || appCityPulse.gas, amp: document.getElementById('daily-edit-amp').value.trim() || appCityPulse.amp, updatedAtTs: Date.now(), updatedBy: authSession ? authSession.name : 'الإدارة' };
    ['pulse-edit-pharmacy','pulse-edit-pharmacy-loc','pulse-edit-trans','pulse-edit-trans-sub','pulse-edit-water','pulse-edit-water-sub','daily-edit-bread','daily-edit-tanker','daily-edit-gas','daily-edit-amp'].forEach(id => { const el = document.getElementById(id); if (el) el.dataset.dirty = '0'; });
    safeSetLocal('qurayya_v4_pulse', appCityPulse); await pushPublicDataToCloud(); logStaffActivity('حدّث نبض القريّا والأسعار'); updateAllViews(); showToast('تم حفظ وتحديث نبض القريّا والأسعار بنجاح ✓');
    const pulsePushBody = `المناوبة: ${appCityPulse.pharmacy} | المياه: ${appCityPulse.water}`;
    triggerDevicePushNotification('تحديث الخدمات اليومية بالقريّا', pulsePushBody);
    sendBackgroundPushViaWorker('تحديث الخدمات اليومية بالقريّا', pulsePushBody, false).then(r => { if (r.ok && r.sent > 0) showToast(`وصل التنبيه بالخلفية إلى ${r.sent} جهاز 🔔`); });
    const _dailyTgEl = document.getElementById('daily-to-tg'); if (_dailyTgEl && _dailyTgEl.checked) {
        const tgOk = await postToTelegramChannel({ mode: 'pulse', pulse: appCityPulse });
        if (tgOk) showToast('تم تحديث النبض ونشره على تليغرام ✈️');
    }
}
async function adminAddTransportUpdate() {
    const title = document.getElementById('admin-trans-title').value.trim(), desc = document.getElementById('admin-trans-desc').value.trim(); if (!title || !desc) { showToast('أدخل العنوان والتفاصيل', 'error'); return; }
    const tag = document.getElementById('admin-trans-type').value;
    appItems.unshift({ id: 'item-' + Date.now(), ts: Date.now(), category: 'transport', tag, title, location: document.getElementById('admin-trans-location').value.trim() || 'القريّا', phone: document.getElementById('admin-trans-phone').value.trim() || 'غير محدد', desc, status: 'approved', author: authSession ? authSession.name : 'مشرف المواصلات', rating: 5.0, votes: 1, createdAt: 'الآن' });
    safeSetLocal('qurayya_v4_items', appItems); await pushPublicDataToCloud(); logStaffActivity(`أضاف تحديث مواصلات: ${title}`);
    document.getElementById('admin-trans-title').value = ''; document.getElementById('admin-trans-desc').value = ''; updateAllViews(); triggerDevicePushNotification(`تحديث ${tag}`, `${title} — ${desc}`);
}
function openEmergencyModal() { ensureBackGuardState();
    renderEmergencyViews();
    const m = document.getElementById('emergency-modal');
    if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
}
function closeEmergencyModal() {
    const m = document.getElementById('emergency-modal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}
function renderEmergencyViews() {
    const m = document.getElementById('modal-emergency-list'), o = document.getElementById('offline-emergency-list'), a = document.getElementById('admin-emergency-list');
    if (m) m.innerHTML = appEmergencyContacts.map(c => `<button data-act="call-emg" data-id="${safeId(c.id)}" class="w-full p-3 rounded-2xl ${c.highlight ? 'bg-red-500/10 text-error' : 'bg-slate-500/10'} text-right flex justify-between items-center"><div><strong class="text-xs block">${esc(c.title)}</strong><span class="text-[10px] opacity-75">${esc(c.subtitle)}</span></div><strong class="text-sm">${esc(c.phone)}</strong></button>`).join('');
    if (o) o.innerHTML = appEmergencyContacts.map(c => `<div class="bg-white/10 rounded-2xl p-3.5 flex justify-between items-center"><div><strong class="text-sm block">${esc(c.title)}</strong><span class="text-[11px] text-gray-300">${esc(c.subtitle)}</span></div><button data-act="call-emg" data-id="${safeId(c.id)}" class="bg-emerald-accent text-deep-forest px-3 py-1.5 rounded-xl font-extrabold text-xs">${esc(c.phone)}</button></div>`).join('');
    if (a) a.innerHTML = appEmergencyContacts.map(c => `<div class="p-2.5 rounded-xl bg-emerald-500/5 flex justify-between items-center text-xs"><span><strong>${esc(c.title)}</strong> (${esc(c.phone)})</span><div class="flex gap-1"><button data-act="edit-emg" data-id="${safeId(c.id)}" class="text-amber-600 p-1"><span class="material-symbols-outlined text-[16px]">edit</span></button><button data-act="del-emg" data-id="${safeId(c.id)}" class="text-error p-1"><span class="material-symbols-outlined text-[16px]">delete</span></button></div></div>`).join('');
}
function editEmergencyContact(id) { const c = appEmergencyContacts.find(x => x.id === id); if (!c) return; document.getElementById('emg-edit-id').value = c.id; document.getElementById('emg-title').value = c.title; document.getElementById('emg-subtitle').value = c.subtitle; document.getElementById('emg-phone').value = c.phone; }
function resetEmergencyForm() { ['emg-edit-id', 'emg-title', 'emg-subtitle', 'emg-phone'].forEach(id => document.getElementById(id).value = ''); }
async function saveEmergencyContact() {
    const id = document.getElementById('emg-edit-id').value, title = document.getElementById('emg-title').value.trim(), subtitle = document.getElementById('emg-subtitle').value.trim() || 'طوارئ', phone = document.getElementById('emg-phone').value.trim(); if (!title || !phone) return;
    if (id) { const t = appEmergencyContacts.find(x => x.id === id); if (t) Object.assign(t, { title, subtitle, phone }); }
    else appEmergencyContacts.unshift({ id: 'emg-' + Date.now(), title, subtitle, phone, highlight: true });
    safeSetLocal('qurayya_v4_emg', appEmergencyContacts); await pushPublicDataToCloud(); logStaffActivity(`حدّث رقم الطوارئ: ${title}`); resetEmergencyForm(); updateAllViews(); triggerDevicePushNotification('تحديث رقم طوارئ', `${title}: ${phone}`, true);
    sendBackgroundPushViaWorker('🚨 تحديث رقم طوارئ', `${title}: ${phone}`, true).then(r => { if (r.ok && r.sent > 0) showToast(`تم إرسال تنبيه الطوارئ إلى ${r.sent} جهاز 🚨`); });
}
async function deleteEmergencyContact(id) { appEmergencyContacts = appEmergencyContacts.filter(x => x.id !== id); safeSetLocal('qurayya_v4_emg', appEmergencyContacts); await pushPublicDataToCloud(); updateAllViews(); }
async function sendAdminBroadcast() {
    const title = document.getElementById('broadcast-title').value.trim(), body = document.getElementById('broadcast-body').value.trim();
    if (!title || !body) { showToast('أدخل العنوان والنص', 'error'); return; }
    const isEmergency = document.getElementById('broadcast-type').value === 'emergency';
    const btn = document.getElementById('broadcast-submit-btn');
    const origTxt = btn ? btn.innerText : 'بث الإشعار الآن';
    let imageUrl = '';
    if (broadcastImageBlob) {
        if (btn) { btn.disabled = true; btn.innerText = 'جاري رفع الصورة والبث...'; }
        try {
            imageUrl = await uploadCompressedImage(broadcastImageBlob);
        } catch (err) {
            if (btn) { btn.disabled = false; btn.innerText = origTxt; }
            showToast('تعذر رفع صورة الإشعار — تأكد من الإنترنت وحاول مجدداً', 'error');
            return;
        }
        if (btn) { btn.disabled = false; btn.innerText = origTxt; }
    }
    triggerDevicePushNotification(title, body, isEmergency, imageUrl, './', false);
    document.getElementById('broadcast-title').value = ''; document.getElementById('broadcast-body').value = '';
    clearBroadcastImage();
    logStaffActivity(`بث إشعاراً عاماً: ${title}`);
    if (isStaff() && (await ensureFreshToken())) {
        const pushRes = await sendBackgroundPushViaWorker(title, body, isEmergency, imageUrl, './');
        if (pushRes.ok) {
            showToast(`تم البث بالخلفية بنجاح إلى ${pushRes.sent} جهاز 🔔`);
        } else {
            showToast('تم النشر داخل التطبيق (تأكد من إعدادات الوسيط)', 'warning');
        }
        const _bcTgEl = document.getElementById('broadcast-to-tg'); if (_bcTgEl && _bcTgEl.checked) {
            const tgOk = await postToTelegramChannel({ mode: 'broadcast', title, body, isEmergency, images: imageUrl ? [imageUrl] : [] });
            if (tgOk) showToast('تم النشر مع الصورة على قناة تليغرام القريّا الذكي ✈️');
        }
    }
}
function renderWeatherFromObj(w) {
    if (!w) return;
    const tStr = (w.temp !== undefined && w.temp !== null) ? `${w.temp}°C` : '--°C';
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
    set('story-weather-icon', w.icon || 'partly_cloudy_day');
    set('story-weather-temp', `${tStr} القريّا`);
    set('road-weather-icon', w.icon || 'partly_cloudy_day');
    set('road-weather-title', `طقس القريّا الحي: ${tStr} (${w.cond || 'محدّث'})`);
    set('road-weather-desc', w.road || '');
    set('weather-temp-badge', tStr);
}
async function fetchRealQurayyaWeather(manual = false) {
    const cached = safeGet('qurayya_v4_weather_cache', null);
    if (cached && cached.ts && (Date.now() - cached.ts < 3 * 3600 * 1000)) {
        renderWeatherFromObj(cached);
    } else {
        renderWeatherFromObj({ temp: '--', cond: 'جاري التحديث...', icon: 'cloud_sync', road: 'جاري جلب حالة الطقس الحية لبلدة القريّا (1055م)...' });
    }
    try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=32.5425&longitude=36.5969&elevation=1055&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=4&timezone=auto&_=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const wJson = await res.json();
        const cur = wJson.current;
        const dRaw = wJson.daily;
        const dailyArr = (dRaw && Array.isArray(dRaw.time)) ? dRaw.time.slice(0, 3).map((dt, i) => ({ date: dt, code: dRaw.weather_code[i], max: Math.round(dRaw.temperature_2m_max[i]), min: Math.round(dRaw.temperature_2m_min[i]), rain: Math.round((dRaw.precipitation_probability_max && dRaw.precipitation_probability_max[i]) || 0) })) : [];
        if (!cur || typeof cur.temperature_2m !== 'number') return;
        const temp = Math.round(cur.temperature_2m), wind = Math.round(cur.wind_speed_10m || 0), code = cur.weather_code;
        let cond = 'صافي', icon = 'wb_sunny';
        if (code === 1 || code === 2) { cond = 'غائم جزئياً'; icon = 'partly_cloudy_day'; }
        else if (code === 3) { cond = 'غائم'; icon = 'cloud'; }
        else if (code === 45 || code === 48) { cond = 'ضباب كثيف'; icon = 'foggy'; }
        else if (code >= 51 && code <= 67) { cond = 'ممطر'; icon = 'rainy'; }
        else if (code >= 71 && code <= 86) { cond = 'ثلوج وصقيع'; icon = 'ac_unit'; }
        else if (code >= 95) { cond = 'عاصفة رعدية'; icon = 'thunderstorm'; }
        let road = `✅ الجو ${temp}°C والرياح ${wind} كم/س — طريق القريّا - السويداء سالك.`;
        if (code >= 71 && code <= 86) road = `🚨 تحذير ثلوج وصقيع (${temp}°C) في مرتفعات القريّا — توخّ الحذر الشديد على الطرقات.`;
        else if (temp <= 4) { if (icon === 'wb_sunny' || icon === 'cloud') icon = 'ac_unit'; road = `❄️ أجواء باردة جداً (${temp}°C) والرياح ${wind} كم/س — انتبه لاحتمال الصقيع ليلاً على طريق القريّا.`; }
        else if (code === 45 || code === 48) road = `⚠️ ضباب جبلي كثيف (${temp}°C) حالياً في القريّا، يرجى الحذر على طريق القريّا - السويداء.`;
        else if (code >= 51 && code <= 67) road = `⚠️ هطول مطري (${temp}°C) وطرقات زلقة على طريق القريّا الجبلي.`;
        const obj = { temp, cond, icon, road, daily: dailyArr, ts: Date.now() };
        renderWeatherForecastGrid(dailyArr);
        safeSetLocal('qurayya_v4_weather_cache', obj);
        renderWeatherFromObj(obj);
        if (manual) showToast(`تم تحديث طقس القريّا الحي: ${temp}°C (${cond})`);
    } catch (e) {
        try {
            const wRes = await fetch(`https://wttr.in/32.5425,36.5969?format=j1&_=${Date.now()}`, { cache: 'no-store' });
            if (wRes.ok) {
                const wj = await wRes.json();
                const cc = wj && wj.current_condition && wj.current_condition[0];
                if (cc && cc.temp_C !== undefined) {
                    const temp = Math.round(Number(cc.temp_C)), wind = Math.round(Number(cc.windspeedKmph || 0));
                    const icon = temp <= 4 ? 'ac_unit' : 'partly_cloudy_day';
                    const cond = temp <= 4 ? 'بارد جداً' : 'معتدل';
                    const road = temp <= 4
                        ? `❄️ أجواء باردة جداً (${temp}°C) والرياح ${wind} كم/س — انتبه لاحتمال الصقيع ليلاً على طريق القريّا.`
                        : `✅ الجو ${temp}°C والرياح ${wind} كم/س — طريق القريّا - السويداء سالك.`;
                    const obj = { temp, cond, icon, road, ts: Date.now() };
                    safeSetLocal('qurayya_v4_weather_cache', obj);
                    renderWeatherFromObj(obj);
                    if (manual) showToast(`تم تحديث طقس القريّا الحي: ${temp}°C`);
                    return;
                }
            }
        } catch (err2) {}
        if (!cached || !cached.ts) renderWeatherFromObj({ temp: '--', cond: 'تعذّر التحديث', icon: 'cloud_off', road: 'اضغط هنا لإعادة محاولة جلب طقس القريّا الحي.' });
    }
}

let deferredInstallPrompt = null;
function isAppInstalledMode() {
    return window.matchMedia('(display-mode: standalone)').matches
        || window.navigator.standalone === true
        || document.referrer.includes('android-app://')
        || safeGet('qurayya_pwa_installed', false) === true;
}
function isInstallDismissedRecently() {
    const ts = Number(safeGet('qurayya_install_dismissed_ts', 0));
    if (ts && (Date.now() - ts) < 7 * 24 * 3600 * 1000) return true;
    return false;
}
function updateSmartInstallBanner() {
    const banner = document.getElementById('install-app-banner');
    if (!banner) return;
    if (isAppInstalledMode() || isInstallDismissedRecently()) {
        banner.classList.add('hidden');
        return;
    }
    const titleEl = document.getElementById('install-banner-title');
    const descEl = document.getElementById('install-banner-desc');
    const btnEl = document.getElementById('install-banner-btn');
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (deferredInstallPrompt) {
        if (titleEl) titleEl.innerText = 'ثبّت «القريّا الذكي» بضغطة واحدة ⚡';
        if (descEl) descEl.innerText = 'تثبيت فوري من Chrome بدون تحذير Play Protect وبلا تحميل APK';
        if (btnEl) btnEl.innerText = 'تثبيت فوري';
        banner.classList.remove('hidden');
    } else if (isIOS) {
        if (titleEl) titleEl.innerText = 'ثبّت «القريّا الذكي» على الآيفون 🍏';
        if (descEl) descEl.innerText = 'اضغط زر المشاركة ⬆️ ثم «إضافة إلى الشاشة الرئيسية» لتفعيل الإشعارات';
        if (btnEl) btnEl.innerText = 'الطريقة';
        banner.classList.remove('hidden');
    } else if (!safeGet('qurayya_install_dismissed', false)) {
        if (titleEl) titleEl.innerText = 'ثبّت «القريّا الذكي» على شاشتك الرئيسية';
        if (descEl) descEl.innerText = 'تثبيت مباشر من المتصفح لوصول فوري وتشغيل الطوارئ بلا إنترنت';
        if (btnEl) btnEl.innerText = 'تثبيت';
        banner.classList.remove('hidden');
    }
}
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateSmartInstallBanner();
});
window.addEventListener('appinstalled', () => {
    safeSetLocal('qurayya_pwa_installed', true);
    deferredInstallPrompt = null;
    const b = document.getElementById('install-app-banner');
    if (b) b.classList.add('hidden');
    showToast('تم تثبيت «القريّا الذكي» على شاشتك الرئيسية بنجاح ✓');
});
function dismissInstallBanner() {
    const b = document.getElementById('install-app-banner');
    if (b) b.classList.add('hidden');
    safeSetLocal('qurayya_install_dismissed', true);
    safeSetLocal('qurayya_install_dismissed_ts', Date.now());
}
async function openInstallGuideModal() { ensureBackGuardState();
    if (deferredInstallPrompt) {
        try {
            deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            if (choice && choice.outcome === 'accepted') {
                safeSetLocal('qurayya_pwa_installed', true);
                const b = document.getElementById('install-app-banner');
                if (b) b.classList.add('hidden');
                showToast('جاري تثبيت «القريّا الذكي» على شاشتك الرئيسية ✓');
            } else {
                dismissInstallBanner();
            }
        } catch (err) {
            deferredInstallPrompt = null;
        }
        return;
    }
    document.getElementById('install-guide-modal').classList.remove('hidden');
    document.getElementById('install-guide-modal').classList.add('flex');
}
function closeInstallGuideModal() { document.getElementById('install-guide-modal').classList.add('hidden'); document.getElementById('install-guide-modal').classList.remove('flex'); }
function triggerNativeInstallOrClose() { closeInstallGuideModal(); dismissInstallBanner(); }

function initApp() {
    applyDarkMode(safeGet('qurayya_dark_mode', false));
    updateSmartInstallBanner();
    currentUser = safeGet('qurayya_user_profile_v3', { id: 'user-' + Math.random().toString(36).slice(2, 9), name: 'زائر جديد', identityProof: '', bio: 'عضو في مجتمع القريّا الذكي', contact: '' });
    safeSetLocal('qurayya_user_profile_v3', currentUser);
    appItems = safeGet('qurayya_v4_items', DEFAULT_ITEMS);
    appNotifications = safeGet('qurayya_v4_notifs', DEFAULT_NOTIFICATIONS);
    appEmergencyContacts = safeGet('qurayya_v4_emg', DEFAULT_EMERGENCY);
    appCityPulse = { ...DEFAULT_PULSE, ...safeGet('qurayya_v4_pulse', DEFAULT_PULSE) };
    appMessages = safeGet('qurayya_v4_msgs', []);
    myLocalSubmissions = safeGet('qurayya_my_pending', []);
    userFavorites = safeGet('qurayya_favorites_v3', []);
    userVotedIds = safeGet('qurayya_voted_v3', []);
    const permGranted = ('Notification' in window) && Notification.permission === 'granted';
    if (permGranted && safeGet('qurayya_push_enabled', null) === null) {
        safeSetLocal('qurayya_push_enabled', true);
    }
    devicePushEnabled = permGranted ? safeGet('qurayya_push_enabled', true) : false;
    appNotifications = appNotifications.map(n => ({ ...n, read: isNotifRead(n) })); if (appNotifications.length > 0) lastSeenNotifId = getNotifKey(appNotifications[0]);
    if (devicePushEnabled) {
        setTimeout(() => initFcmBackgroundPush(), 1200);
        window.addEventListener('online', () => { if (devicePushEnabled) initFcmBackgroundPush(); });
    }
    updatePushToggleUI(); updateAllViews(); fetchRealQurayyaWeather(false); registerUniqueDailyVisit(); pullPublicFromCloud(true);
    setInterval(() => { if (!document.hidden) pullPublicFromCloud(true); }, 60000);
    setTimeout(() => { if (currentUser && currentUser.name && currentUser.name !== 'زائر جديد') syncUserProfileToCloud(); else maybeOpenWelcomeRegisterModal(); }, 3500);
    initMobileBackNavigation();
    initCitadelPullToRefresh();
    restoreStaffSessionOnBoot();
    const CURRENT_APP_VER = '1.0.0';
    if (localStorage.getItem('qurayya_app_ver') !== CURRENT_APP_VER) {
        localStorage.setItem('qurayya_app_ver', CURRENT_APP_VER);
        if ('caches' in window) caches.keys().then(ks => ks.forEach(k => { if (!k.includes(CURRENT_APP_VER) && k !== 'qurayya-fonts-v1') caches.delete(k); })).catch(() => {});
    }
    let swRegRef = null, swReloading = false;
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            pullPublicFromCloud(true);
            if (swRegRef) swRegRef.update().catch(() => {});
            const lastPushSync = Number(safeGet('qurayya_push_sync_ts', 0));
            if (devicePushEnabled && (Date.now() - lastPushSync > 12 * 3600 * 1000)) {
                safeSetLocal('qurayya_push_sync_ts', Date.now());
                initFcmBackgroundPush(false);
            }
        }
    });
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
        const hadController = Boolean(navigator.serviceWorker.controller);
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (hadController && !swReloading) { swReloading = true; window.location.reload(); }
        });
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
                swRegRef = reg;
                reg.update().catch(() => {});
            }).catch(() => {});
        });
    }
}
initApp();

document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act, id = btn.dataset.id || '', key = btn.dataset.key || '';
    if (act === 'rm-sub-img') { removeSubImageAt(Number(btn.dataset.idx || 0)); return; }
    if (act === 'zoom-img') { const list = (btn.dataset.imgs || '').split('|').filter(Boolean); openImageLightbox(btn.dataset.url || '', list, Number(btn.dataset.idx || 0)); return; }
    if (act === 'del-notif') { deleteNotificationItem(id); return; }
    if (act === 'open-notif-target') { openNotificationTarget(id); return; }
    if (act === 'upvote') { upvoteItemRating(id); return; }
    if (act === 'fav') { toggleFavorite(id); return; }
    if (act === 'share') { shareItemToWhatsApp(id); return; }
    if (act === 'del-post-staff') { confirmAndDeletePost(id, true); return; }
    if (act === 'del-post-user') { confirmAndDeletePost(id, false); return; }
    if (act === 'del-my-pending') { deleteMyPendingPost(id); return; }
    if (act === 'filter-tag') { openSectionModal(btn.dataset.section || currentModalSection, btn.dataset.tag || 'الكل'); return; }
    if (act === 'filter-hood') { setModalHoodFilter(btn.dataset.hood || 'الكل'); return; }
    if (act === 'toggle-sold-staff') { toggleItemSoldStaff(id); return; }
    if (act === 'mark-sold-user') { markItemSoldByUser(id); return; }
    if (act === 'approve-sold-report') { approveSoldFromReport(id, key); return; }
    if (act === 'edit-item') { openEditItemModal(id); return; }
    if (act === 'open-home-item') { pendingDeepLink = { item: id, cat: btn.dataset.cat || 'directory' }; tryHandlePendingDeepLink(); return; }
    if (act === 'pending-wa') {
        const t = appPendingItems.find(x => safeId(x._fbKey) === key);
        if (t) {
            const p = (t.phone && t.phone !== 'غير محدد') ? t.phone : (t.authorContact || '');
            const d = String(p).replace(/[^\d]/g, '');
            const intl = (d.startsWith('09') && d.length === 10) ? ('963' + d.slice(1)) : d;
            if (intl) window.open(`https://wa.me/${intl}?text=${encodeURIComponent('مرحباً ' + (t.author || '') + '، نتواصل معك من إدارة القريّا الذكي بخصوص طلبك: ' + (t.title || ''))}`, '_blank', 'noopener');
            else showToast('لا يوجد رقم واتساب لهذا الطلب', 'warning');
        }
        return;
    }
    if (act === 'pending-dm') {
        const t = appPendingItems.find(x => safeId(x._fbKey) === key);
        if (t) openDirectMessageModal(t.authorAnonUid || t.authorId || '', t.author || 'مقدّم الطلب', `بخصوص طلبك: ${t.title || ''}`);
        return;
    }
    if (act === 'pb-wa') {
        const p = appPhonebook.find(x => safeId(x._pbKey || x.id) === key);
        if (p) openWhatsAppChat(p.contact, `دليل أرقام أهالي القريّا (${p.name})`);
        return;
    }
    if (act === 'pb-call') {
        const p = appPhonebook.find(x => safeId(x._pbKey || x.id) === key);
        if (p) copyPhoneNumber(p.contact, p.name);
        return;
    }
    if (act === 'pb-del-owner') { adminDeletePhonebookEntry(key); return; }
    if (act === 'approve-pending') { adminApprovePending(key, false); return; }
    if (act === 'approve-pending-tg') { adminApprovePending(key, true); return; }
    if (act === 'edit-pending') { openEditPendingModal(key); return; }
    if (act === 'post-item-tg') { adminPostItemToTelegram(id); return; }
    if (act === 'reject-pending') { adminRejectPending(key); return; }
    if (act === 'del-reported') { adminDeleteItem(id); dismissReport(key); return; }
    if (act === 'dismiss-report') { dismissReport(key); return; }
    if (act === 'toggle-mod') { toggleModeratorActive(id); return; }
    if (act === 'del-mod') { deleteModerator(id); return; }
        if (act === 'mod-preset-pharmacy') { setModeratorPreset(id, 'pharmacy'); return; }
        if (act === 'mod-preset-fx') { setModeratorPreset(id, 'fx'); return; }
    if (act === 'del-user') { adminDeleteUser(id); return; }
    if (act === 'edit-emg') { editEmergencyContact(id); return; }
    if (act === 'del-emg') { deleteEmergencyContact(id); return; }
    if (act === 'call-emg') {
        const c = appEmergencyContacts.find(x => safeId(x.id) === id);
        if (c) copyPhoneNumber(c.phone, c.title);
        return;
    }
    if (act === 'open-chat') { openDirectMessageModal(btn.dataset.id || '', btn.dataset.name || 'إدارة القريّا الذكي', ''); return; }
    if (act === 'pin-chat') { togglePinChat(key); return; }
    if (act === 'del-chat') { deleteChatThreadLocal(key, btn.dataset.name || ''); return; }
    if (act === 'pin-my-post') { togglePinSubmission(id); return; }
    if (act === 'reply-msg') {
        const m = appMessages.find(x => safeId(x.id) === id);
        if (m) {
            if (m.id && !readMessageIds.includes(m.id)) {
                readMessageIds.push(m.id);
                safeSetLocal('qurayya_read_msg_ids', readMessageIds);
                renderUserMessages();
            }
            openDirectMessageModal(m.fromUserId || '', m.fromName || '', m.subject || '');
        }
        return;
    }
    const item = appItems.find(x => safeId(x.id) === id);
    if (!item) return;
    if (act === 'report') openReportModal(item.id, item.title || '');
    else if (act === 'wa') openWhatsAppChat(item.phone, item.title || '');
    else if (act === 'call') copyPhoneNumber(item.phone, item.title || '');
    else if (act === 'dm-item') { if (item.postedOnBehalf || (!item.authorAnonUid && !item.authorId)) { showToast('التواصل مع هذه الخدمة يتم مباشرة عبر الهاتف أو واتساب', 'info'); return; } openDirectMessageModal(item.authorAnonUid || item.authorId || '', item.author || 'صاحب الإعلان', item.title || ''); }
});

function initCitadelPullToRefresh() {
    const indicator = document.getElementById('ptr-indicator');
    const ringArc = document.getElementById('ptr-ring-arc');
    const label = document.getElementById('ptr-label');
    const citadelSvg = document.getElementById('ptr-citadel-svg');
    const checkIcon = document.getElementById('ptr-check-icon');
    const layers = [
        { el: document.getElementById('ptr-layer-base'), from: 0.04, to: 0.30, rise: 10 },
        { el: document.getElementById('ptr-layer-gate'), from: 0.28, to: 0.54, rise: 7 },
        { el: document.getElementById('ptr-layer-towers'), from: 0.52, to: 0.78, rise: 9 },
        { el: document.getElementById('ptr-layer-crown'), from: 0.76, to: 1.00, rise: 10 }
    ];
    if (!indicator || !label) return;

    const RING_CIRC = 131.95;
    let startY = 0, startX = 0, pullDist = 0;
    let tracking = false, engaged = false, isRefreshing = false, vibrated = false;
    const THRESHOLD = 86;
    const MAX_PULL = 112;

    function getRootScrollTop() {
        const se = document.scrollingElement || document.documentElement || document.body;
        return se ? (se.scrollTop || window.pageYOffset || 0) : (window.pageYOffset || 0);
    }

    function hasScrollableParent(el) {
        let cur = el;
        while (cur && cur !== document.body && cur !== document.documentElement) {
            if (cur.scrollTop > 0) return true;
            cur = cur.parentElement;
        }
        return false;
    }

    function applyCitadelBuild(progress) {
        const p = Math.max(0, Math.min(1, progress));
        for (let i = 0; i < layers.length; i++) {
            const item = layers[i];
            if (!item.el) continue;
            const local = Math.max(0, Math.min(1, (p - item.from) / (item.to - item.from)));
            item.el.style.opacity = local.toFixed(3);
            const dyLayer = ((1 - local) * item.rise).toFixed(2);
            const scLayer = (0.78 + local * 0.22).toFixed(3);
            item.el.style.transform = 'translateY(' + dyLayer + 'px) scale(' + scLayer + ')';
        }
        if (ringArc) {
            ringArc.style.strokeDashoffset = (RING_CIRC * (1 - p)).toFixed(2);
        }
    }

    function resetIndicator() {
        indicator.classList.remove('ptr-dragging', 'ptr-ready', 'ptr-refreshing', 'ptr-done');
        indicator.style.opacity = '0';
        indicator.style.transform = 'translate(-50%, -46px) scale(0.9)';
        applyCitadelBuild(0);
        if (citadelSvg) citadelSvg.classList.remove('hidden');
        if (checkIcon) checkIcon.classList.add('hidden');
        label.innerText = 'اسحب للتحديث';
    }

    document.addEventListener('touchstart', function(e) {
        if (isRefreshing) return;
        if (!e.touches || e.touches.length !== 1) { tracking = false; engaged = false; return; }
        if (getRootScrollTop() > 2) { tracking = false; return; }
        if (typeof hasAnyOpenOverlay === 'function' && hasAnyOpenOverlay()) return;
        const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (hasScrollableParent(e.target)) return;
        startY = e.touches[0].clientY;
        startX = e.touches[0].clientX;
        pullDist = 0;
        tracking = true;
        engaged = false;
        vibrated = false;
    }, { passive: true });

    document.addEventListener('touchmove', function(e) {
        if (!tracking || isRefreshing) return;
        if (!e.touches || e.touches.length !== 1) {
            tracking = false;
            if (engaged) { engaged = false; resetIndicator(); }
            return;
        }
        if (getRootScrollTop() > 2) {
            tracking = false;
            if (engaged) { engaged = false; resetIndicator(); }
            return;
        }
        const dy = e.touches[0].clientY - startY;
        const dx = e.touches[0].clientX - startX;
        if (dy <= 0) {
            if (engaged) { engaged = false; resetIndicator(); }
            return;
        }
        if (!engaged) {
            if (dy < 14) return;
            if (Math.abs(dx) * 1.4 > dy) { tracking = false; return; }
            engaged = true;
            indicator.classList.add('ptr-dragging');
        }
        pullDist = Math.min(MAX_PULL, dy * 0.45);
        const progress = Math.min(1, pullDist / THRESHOLD);
        const reveal = Math.min(1, progress * 3.2);
        indicator.style.opacity = reveal.toFixed(3);
        indicator.style.transform = 'translate(-50%, ' + Math.round(-22 + reveal * 28 + Math.max(0, pullDist - THRESHOLD) * 0.25) + 'px) scale(' + (0.9 + reveal * 0.1).toFixed(3) + ')';
        applyCitadelBuild(progress);
        if (pullDist >= THRESHOLD) {
            indicator.classList.add('ptr-ready');
            label.innerText = 'أفلت للتحديث 🏰';
            if (!vibrated) {
                vibrated = true;
                try { if (navigator.vibrate) navigator.vibrate(18); } catch (err) {}
            }
        } else {
            indicator.classList.remove('ptr-ready');
            if (progress < 0.35) label.innerText = 'جاري سحب التحديث...';
            else if (progress < 0.72) label.innerText = 'رفع أبراج القريّا...';
            else label.innerText = 'اترك للتحديث الآن...';
        }
    }, { passive: true });

    function runCitadelRefresh() {
        if (isRefreshing) return;
        isRefreshing = true;
        applyCitadelBuild(1);
        indicator.classList.remove('ptr-dragging', 'ptr-ready', 'ptr-done');
        indicator.classList.add('ptr-refreshing');
        if (citadelSvg) citadelSvg.classList.remove('hidden');
        if (checkIcon) checkIcon.classList.add('hidden');
        indicator.style.opacity = '1';
        indicator.style.transform = 'translate(-50%, 6px) scale(1)';
        label.innerText = 'جاري التحديث...';
        const tasks = [
            Promise.resolve(pullPublicFromCloud(true)).catch(function() {}),
            Promise.resolve(fetchRealQurayyaWeather(false)).catch(function() {})
        ];
        if (isStaff()) tasks.push(Promise.resolve(pullPrivateStaffData()).catch(function() {}));
        Promise.all(tasks).then(function() {
            updateAllViews();
            indicator.classList.remove('ptr-refreshing');
            indicator.classList.add('ptr-done');
            if (citadelSvg) citadelSvg.classList.add('hidden');
            if (checkIcon) checkIcon.classList.remove('hidden');
            label.innerText = 'تم التحديث ✓';
            setTimeout(function() {
                resetIndicator();
                isRefreshing = false;
            }, 650);
        }).catch(function() {
            resetIndicator();
            isRefreshing = false;
        });
    }
    window._triggerCitadelRefresh = runCitadelRefresh;

    function finishTouch() {
        if (!tracking) return;
        tracking = false;
        if (!engaged) return;
        engaged = false;
        indicator.classList.remove('ptr-dragging');
        if (pullDist >= THRESHOLD && !isRefreshing && getRootScrollTop() <= 2) {
            runCitadelRefresh();
        } else {
            resetIndicator();
        }
    }

    document.addEventListener('touchend', finishTouch, { passive: true });
    document.addEventListener('touchcancel', finishTouch, { passive: true });
}
