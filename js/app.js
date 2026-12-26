// تحويل المنصة إلى تطبيق على الجوال والكمبيوتر، وتفعيل تنبيهات الجهاز
// أندرويد وكروم وإيدج: زر تثبيت بضغطة. آيفون وآيباد: خطوات «إضافة إلى الشاشة الرئيسية» لأن سفاري لا يسمح بالتثبيت الآلي.
// التنبيهات تصل والمنصة مفتوحة أو تعمل في الخلفية، وتمر عبر عامل الخدمة لأن جوالات أندرويد لا تعرض التنبيه من الصفحة مباشرة.
import { h, raw, ic, toast } from './ui.js';
import { all, S, onChange } from './store.js';

let bip = globalThis.__bip || null, reg = null, installed = false;
const KEY = 'sanad-app-card';
const local = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch { return ''; } };
export const standalone = () => !!(globalThis.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true);
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canNotify = () => 'Notification' in globalThis && typeof Notification === 'function';
export const notifyState = () => canNotify() ? Notification.permission : 'unsupported';
export async function askNotify() { if (!canNotify()) return 'unsupported'; try { return await Notification.requestPermission(); } catch { return Notification.permission; } }
const rerender = () => dispatchEvent(new Event('sanad:render'));

/** يعرض تنبيه الجهاز: عبر عامل الخدمة إن وُجد، وإلا من الصفحة */
export async function notifyNow(title, body, { tag = '', route = '' } = {}) {
  if (notifyState() !== 'granted') return false;
  const o = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: tag || undefined, lang: 'ar', dir: 'rtl', data: { route } };
  try { const r = reg || await navigator.serviceWorker?.getRegistration?.(); if (r?.showNotification) { await r.showNotification(title, o); return true; } } catch { /* ننتقل للطريقة الثانية */ }
  try { new Notification(title, o); return true; } catch { return false; }
}

export function startApp() {
  // الإشارة تُلتقط مبكرًا في رأس الصفحة (إيدج يرسلها قبل تحميل المنصة)، وهنا نلتقط ما يصل بعدها
  bip = globalThis.__bip || bip;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; rerender(); fab(); });
  addEventListener('sanad:bip', () => { bip = globalThis.__bip || bip; rerender(); fab(); });
  addEventListener('appinstalled', () => { bip = null; globalThis.__bip = null; local(FAB, 'done'); toast('ثُبّت تطبيق سَنَد على جهازك'); rerender(); fab(); });
  addEventListener('hashchange', fab); fab();
  // إن كان سَنَد مثبتًا على هذا الجهاز (المتصفح لا يرسل إشارة التثبيت حينها) نخفي الزر
  navigator.getInstalledRelatedApps?.().then(L => { if (L?.length) { installed = true; fab(); rerender(); } }).catch(() => {});
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').then(r => { reg = r; }).catch(() => {});
  navigator.serviceWorker?.addEventListener?.('message', e => { if (e.data?.route) location.hash = e.data.route; });
  // إشعارات المنصة الجديدة تظهر تنبيهًا على الجهاز إن كانت الصفحة في الخلفية
  // الجديد فقط: ما وصل بعد فتح المنصة ولم يظهر من قبل
  const seen = new Set(), t0 = Date.now() - 5000;
  onChange(() => {
    if (!S.me) return;
    const fresh = all('notifications').filter(n => (n.to === S.me.id || n.to === 'role:' + S.me.role) && !seen.has(n.id) && Date.parse(n.created || 0) > t0);
    fresh.forEach(n => seen.add(n.id));
    if (document.visibilityState === 'hidden') fresh.slice(0, 3).forEach(n => notifyNow('سَنَد', n.text, { tag: 'n' + n.id, route: n.route }));
  });
}

/** بطاقة الصفحة الرئيسية: تثبيت التطبيق وتفعيل التنبيهات، وتختفي متى اكتمل الاثنان أو أُخفيت */
export function appCard(inPrefs = false) {
  const sa = standalone(), ios = isIos(), st = notifyState(), canInstall = !!bip && !sa, needIos = ios && !sa, needNotify = st === 'default';
  if (inPrefs && !canInstall && !needIos && !needNotify) return h`<section class="card"><header>${ic('phone')}<h2>التطبيق والتنبيهات على هذا الجهاز</h2></header><p class="okm">${sa ? 'سَنَد مثبت تطبيقًا على هذا الجهاز. ' : ''}${st === 'granted' ? 'تنبيهات الجهاز مفعّلة.' : st === 'denied' ? 'التنبيهات محظورة لهذا الموقع في المتصفح، ويمكن السماح بها من إعداداته.' : 'هذا المتصفح لا يدعم تنبيهات الجهاز.'}</p></section>`;
  if (!inPrefs && (local(KEY) === 'x' || (!canInstall && !needIos && !needNotify))) return '';
  return h`<section class="card appc"><span class="aci">${ic('phone')}</span><div class="act"><b>المنصة تطبيقًا على الجهاز، مع التنبيهات</b><small class="mut">تفتح سَنَد من أيقونة على شاشة جوالك أو جهازك مثل أي تطبيق، وتصلك تنبيهات المواعيد والإشعارات الجديدة وهي مفتوحة أو تعمل في الخلفية.</small>
    ${needIos ? h`<ol class="ios"><li>فتح المنصة في متصفح <b>Safari</b>.</li><li>الضغط على زر المشاركة ${ic('share')} أسفل الشاشة.</li><li>اختيار <b>«إضافة إلى الشاشة الرئيسية»</b> ثم «إضافة».</li><li>فتح سَنَد من الأيقونة الجديدة، وتفعيل التنبيهات من هنا.</li></ol>` : ''}
    ${st === 'denied' ? h`<small class="bad">التنبيهات محظورة لهذا الموقع في المتصفح. يمكن السماح بها من إعدادات المتصفح ثم إعادة فتح المنصة.</small>` : ''}</div>
    <div class="acb">${canInstall ? h`<button class="btn gold" data-act="appInstall">${ic('down')}تثبيت التطبيق</button>` : ''}${needNotify ? h`<button class="btn ${canInstall ? 'ghost' : 'gold'}" data-act="appNotify">${ic('bell')}تفعيل التنبيهات</button>` : ''}</div>
    ${inPrefs ? '' : h`<button class="icb acx" data-act="appHide" aria-label="إخفاء البطاقة">${ic('x')}</button>`}</section>`;
}

// ───── الزر الذهبي العائم «تثبيت سَنَد تطبيقًا» أسفل يسار الشاشة ─────
const FAB = 'sanad-fab';
// مفتوحة من داخل تطبيق آخر (تليجرام، إنستقرام…): لا يمكن التثبيت منه، فنطلب فتح الرابط في المتصفح أولًا.
// متصفح تليجرام على بعض الآيفونات يطابق Safari فلا يمكن تمييزه، ولذلك تذكره خطوات الآيفون نفسها.
const inApp = () => { const u = navigator.userAgent || ''; return !!(globalThis.TelegramWebviewProxy || globalThis.TelegramWebview) || /Telegram|Instagram|FBA[NV]|FB_IAB|WhatsApp|Snapchat|TikTok|musical_ly|BytedanceWebview|\bLine\/|Twitter|; wv\)/i.test(u) || (/iphone|ipad|ipod/i.test(u) && !/safari\//i.test(u)); };
const fabHidden = () => { const v = local(FAB); return v === 'done' || (v && Date.now() - +v < 7 * 864e5); };
export function fab() {
  if (typeof document === 'undefined' || !document.body) return;
  let el = document.getElementById('appfab'); const off = standalone() || installed || fabHidden() || /^#(tv|sign)=/.test(location.hash);
  if (off) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'appfab'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'تثبيت سَنَد'); document.body.append(el);
    if (inApp()) { const b = isIos() ? 'Safari' : 'Chrome'; el.className = 'inapp'; el.innerHTML = `<div class="iah"><b>للتثبيت: فتح الرابط في المتصفح أولًا</b><button class="fabx" data-act="appFabHide" aria-label="إخفاء التنبيه أسبوعًا" title="إخفاء أسبوعًا">${ic('x').toString()}</button></div><p>سَنَد مفتوحة الآن من داخل تطبيق آخر، ولا يمكن التثبيت منه. من قائمة ⋯ أو ⋮ أعلى الشاشة يتم اختيار «فتح في ${b}»، أو نسخ الرابط ولصقه في ${b}.</p><button class="fabb" data-act="appCopy">نسخ الرابط</button>`; return; }
    el.innerHTML = `<button class="fabb" data-act="appFab">${ic('phone').toString()}<span>تثبيت سَنَد تطبيقًا</span></button><button class="fabx" data-act="appFabHide" aria-label="إخفاء زر التثبيت أسبوعًا" title="إخفاء أسبوعًا">${ic('x').toString()}</button>`; }
}
const device = () => { const u = navigator.userAgent || ''; return isIos() ? 'ios' : /android/i.test(u) ? 'android' : /edg\//i.test(u) ? 'edge' : /chrome|crios/i.test(u) ? 'chrome' : /firefox/i.test(u) ? 'firefox' : /safari/i.test(u) ? 'mac' : 'other'; };
const STEPS = {
  ios: ['فتح سَنَد في متصفح <b>Safari</b> (من داخل تليجرام: فتح الرابط في Safari أولًا).', `الضغط على زر المشاركة ${'SHARE'} أسفل الشاشة (أو أعلاها في الآيباد).`, 'التمرير للأسفل واختيار <b>«إضافة إلى الشاشة الرئيسية»</b>.', 'الضغط على <b>«إضافة»</b>، وتظهر أيقونة سَنَد على الشاشة.'],
  android: ['فتح قائمة المتصفح <b>⋮</b> أعلى الشاشة.', 'اختيار <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.', 'الضغط على <b>«تثبيت»</b>، وتظهر أيقونة سَنَد مع تطبيقاتك.'],
  edge: ['فتح قائمة المتصفح <b>…</b> أعلى اليمين أو اليسار.', 'اختيار <b>«التطبيقات»</b> ثم <b>«تثبيت هذا الموقع كتطبيق»</b>.', 'الضغط على <b>«تثبيت»</b>، ويفتح سَنَد في نافذة مستقلة.', 'لتثبيته في شريط المهام: الضغط على بزر الماوس الأيمن على أيقونة سَنَد في الشريط واختيار <b>«تثبيت على شريط المهام»</b>.', 'لوضع أيقونة سَنَد على سطح المكتب: كتابة <b>edge://apps</b> في شريط العنوان، ثم من النقاط الثلاث <b>…</b> بجانب سَنَد اختيار <b>«إنشاء اختصار على سطح المكتب»</b>.'],
  chrome: ['الضغط على أيقونة التثبيت ⊕ في نهاية شريط العنوان، أو قائمة المتصفح <b>⋮</b>.', 'اختيار <b>«حفظ ومشاركة»</b> ثم <b>«تثبيت الصفحة كتطبيق»</b> (أو «تثبيت سَنَد»).', 'الضغط على <b>«تثبيت»</b>، ويفتح سَنَد في نافذة مستقلة.', 'لتثبيته في شريط المهام: الضغط على بزر الماوس الأيمن على أيقونة سَنَد في الشريط واختيار <b>«تثبيت على شريط المهام»</b>.', 'لوضع أيقونة سَنَد على سطح المكتب: كتابة <b>chrome://apps</b> في شريط العنوان، ثم الضغط على بالزر الأيمن على سَنَد واختيار <b>«إنشاء اختصارات»</b> مع تحديد <b>«سطح المكتب»</b>.'],
  mac: ['في Safari على الماك: الضغط على <b>ملف</b> ثم <b>«إضافة إلى Dock»</b>.', 'الضغط على <b>«إضافة»</b>، وتظهر أيقونة سَنَد في الـ Dock.'],
  firefox: ['متصفح Firefox لا يثبّت المواقع تطبيقات.', 'فتح سَنَد في <b>Edge</b> أو <b>Chrome</b>، ثم الضغط على هذا الزر مرة أخرى.'],
  other: ['فتح سَنَد في <b>Edge</b> أو <b>Chrome</b> على الكمبيوتر والأندرويد، أو <b>Safari</b> على الآيفون والآيباد.', 'الضغط على هذا الزر مرة أخرى، أو اختيار «تثبيت التطبيق» من قائمة المتصفح.'],
};
async function fabSteps() {
  const { modal } = await import('./ui.js'); const d = device(), L = STEPS[d].map(x => x.replace('SHARE', ic('share').toString()));
  const t = { ios: 'الآيفون والآيباد', android: 'الأندرويد', edge: 'متصفح Edge', chrome: 'متصفح Chrome', mac: 'الماك', firefox: 'هذا المتصفح', other: 'هذا الجهاز' }[d];
  const m = modal('تثبيت سَنَد تطبيقًا', h`<p class="lead">${d === 'ios' ? 'أبل لا تسمح بالتثبيت بضغطة، والطريقة سهلة:' : `خطوات التثبيت على ${t}:`}</p><ol class="fabs">${L.map(x => h`<li>${raw(x)}</li>`)}</ol>${['edge', 'chrome'].includes(d) ? h`<p class="mut sm">${ic('bulb')} المتصفح يسمح بالتثبيت بنقرة واحدة من هذا الزر بعد تصفح سَنَد قليلًا. وإن كان سَنَد مثبتًا من قبل فلن يعرض التثبيت مرة أخرى: وهو في قائمة «ابدأ» أو بالبحث عن «سَنَد»، أو من زر «فتح في التطبيق» في شريط العنوان.</p>` : ''}<p class="mut sm">بعدها يُفتح سَنَد من أيقونته مثل أي تطبيق، ويختفي هذا الزر.</p><div class="acts"><button class="btn" data-x>تم</button></div>`);
  return m;
}
export const acts = {
  appCopy: async () => { try { await navigator.clipboard.writeText(location.origin + location.pathname); toast('نُسخ الرابط. يبقى لصقه في المتصفح', 'ok'); } catch { toast('لم يسمح التطبيق بالنسخ. يمكن اختيار «فتح في المتصفح» من القائمة', 'bad'); } },
  appFab: async () => { if (bip) return acts.appInstall(); await fabSteps(); },
  appFabHide: () => { local(FAB, String(Date.now())); fab(); toast('أخفيت زر التثبيت أسبوعًا. وهو موجود أيضًا في «تفضيلاتي».'); },
  appInstall: async () => { if (!bip) return fabSteps(); const e = bip; bip = null; globalThis.__bip = null; await e.prompt(); const c = await e.userChoice.catch(() => ({})); if (c.outcome !== 'accepted') bip = e; rerender(); },
  appNotify: async () => { const r = await askNotify(); if (r === 'granted') { toast('فُعّلت التنبيهات على هذا الجهاز', 'ok'); notifyNow('سَنَد', 'هكذا تصلك التنبيهات من المنصة', { tag: 'test' }); } else if (r === 'denied') toast('رفض المتصفح التنبيهات. يمكن السماح بها من إعداداته.', 'bad'); else if (r === 'unsupported') toast(isIos() ? 'يلزم تثبيت المنصة على الشاشة الرئيسية أولًا، ثم تفعيل التنبيهات من الأيقونة.' : 'هذا المتصفح لا يدعم التنبيهات', 'bad'); rerender(); },
  appHide: () => { local(KEY, 'x'); toast('أُخفيت البطاقة. التثبيت والتنبيهات موجودة في «تفضيلاتي».'); rerender(); }
};
