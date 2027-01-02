// All UI strings (GEN-02). Modern Standard Arabic only (GEN-01).
// Functions receive already-formatted Arabic-Indic numbers. This file is exempt from the
// "no origin in JS" rule (ARCH-01): share text and canonical origin live here.
import { count } from './fmt.js';
export const ORIGIN = 'https://khayrukum.app';
export const CONTACT = 'info@khayrukum.app';

export const S = {
  site: 'خيركم من تعلّمه',
  home: '→ خيركم من تعلّمه',
  go: { label: 'انتقل إلى هذا الموضع', listen: '▶ اسمع', mushaf: 'في المصحف', test: 'اختبرني', about: 'عن السورة', aboutOf: s => `عن السورة: ${s}` },   // HUB-13 (core/go.js)
  credit: { audio: 'بصوت الشيخ أحمد مهدي', minshawi: 'تلاوة الشيخ محمد صديق المنشاوي – المصحف المرتل', husary: 'تلاوة الشيخ محمود خليل الحصري' },
  titles: {
    hub: 'خيركم من تعلّمه', plan: 'خطة الحفظ', exam: 'الاختبار', random: 'الاختبار العشوائي', due: 'مراجعة الأخطاء',
    history: 'سجلي', range: 'الاستماع والتكرار', settings: 'الإعدادات', about: 'عن التطبيق',
    privacy: 'سياسة الخصوصية', notFound: 'الصفحة غير موجودة'
  },
  footer: { settings: 'الإعدادات', about: 'عن التطبيق', privacy: 'الخصوصية' },
  notes: {
    device: 'يُحفَظ تقدّمك على هذا الجهاز فقط.',
    mushaf: 'المصحف هو المرجع عند أي شك.',
    tuhfa: 'فإن وجدت فرقًا عن نسخة المتن التي معك فنسختك هي المرجع، وأرسل إلينا لنصحّحه',
    // GEN-08: the poem's short name comes from data/poems.json (MAT-08); `anyPoem` where a page holds several poems
    mailSubject: s => `ملاحظة على نص ${s}`, anyPoem: 'المتن',
    mailBody: (page, ver, bayt) => `الصفحة: ${page}\nالإصدار: ${ver}${bayt ? `\nالبيت: ${bayt}` : ''}\n\n`
  },
  storageBlocked: 'هذا المتصفح لا يسمح بحفظ تقدّمك، فستبدأ من جديد في كل مرة. افتح الرابط في Safari أو Chrome العادي (لا التصفح الخفي) ليُحفَظ تقدّمك.',
  inApp: 'للحفظ والعمل دون إنترنت، افتح الرابط في المتصفح',
  dismiss: 'إخفاء',
  days: { today: 'اليوم', tomorrow: 'غدًا' },
  offline: 'أنت الآن دون اتصال — يعمل ما حُفظ على جهازك (لحفظ المصحف كله: الإعدادات)',   // OFF-31
  notCached: 'هذا الصوت غير محفوظ بعد',
  update: { available: 'يتوفر تحديث', now: 'حدّث الآن', afterListening: 'يتوفر تحديث — أعد التحميل بعد انتهاء الاستماع' },
  ready: 'جاهز للعمل دون إنترنت',
  reviewNote: 'قيد المراجعة', oursNote: 'من إعداد الموقع – لم يُراجَع بعد', source: 'المصدر',
  srcLine: 'ملخّص من إعداد الموقع عن:', books: { kirmani: 'البرهان للكرماني', iskafi: 'درة التنزيل للإسكافي' }, bookAt: (b, p) => `${b}، ص ${p}`,
  copied: 'نُسخت',
  copiedM: 'نُسخ',
  undo: 'تراجع',
  audioError: 'تعذّر تشغيل الصوت. تحقّق من الاتصال أو من تحميل الصوت.',
  slowNet: 'الاتصال بطيء… جارٍ تحميل الصوت',
  loadError: 'تعذّر تحميل المحتوى. تحقّق من الاتصال ثم أعد المحاولة.', retry: 'أعد المحاولة',
  grades: { ok: 'صحيح', mid: 'متردد', bad: 'خطأ' },
  units: { quran: 'آية', tuhfa: 'بيت' },


  exam: {
    usage: 'يصلح للمراجعة وحدك أو مع غيرك: يمسك السائلُ المصحف، ويجيب المُسمِّع. بعد كل سؤال اكشف الإجابة وقيّم نفسك.',
    rubTitle: r => `الربع ${r}`,
    usageTuhfa: 'يصلح للمراجعة وحدك أو مع غيرك: يمسك السائلُ المتن، ويجيب المُسمِّع. بعد كل سؤال اكشف الإجابة وقيّم نفسك.',
    score: (ok, mid, bad, t) => `نتيجتك: ✓ ${ok} – متردد ${mid} – ✗ ${bad} – من ${count(t, ['سؤال واحد', 'سؤالين', 'أسئلة', 'سؤالًا', 'سؤال'])}`,
    roundsLabel: 'جولات الاختبار',
    q: i => `سؤال ${i}`,
    reveal: 'اكشف الإجابة', hide: 'أخفِ', open: 'افتح', answerH: 'الإجابة', askedH: 'الآية كاملة', newSura: name => `أول سورة ${name}`,
    // REC: reciting the answer by voice
    gradeGroup: 'قيّم إجابتك',
    start: 'ابدأ الاختبار ←', openAll: 'افتح الكل', closeAll: 'اطوِ الكل', // QZ-20
    listen: '▶ استمع', listenBayt: '▶ استمع إلى البيت', stop: '⏸ إيقاف',
    randAya: 'اختر آية عشوائية', randBayt: 'اختر بيتًا عشوائيًّا',
    flAskAya: 'سمّع الآية من أوائل حروفها', flAskBayt: 'سمّع البيت من أوائل حروفه', flReveal: 'اكشف الآية', flRevealT: 'اكشف البيت', flHide: 'أخفِ',
    flBatch: (ok, k) => `أتقنت من أول مرة ${ok} من ${k}.`, flAll: (ok, k) => `مررت على كل الآيات: أتقنت من أول مرة ${ok} من ${k}.`, flAllT: (ok, k) => `مررت على كل الأبيات: أتقنت من أول مرة ${ok} من ${k}.`,
    flMissed: 'راجع هذه:',
    pmAsk: 'في أي صفحة هذه الآية؟ وأين موضعها منها؟', pmPage: 'الصفحة', pmPos: 'موضعها',
    pmPosL: { first: 'أول آية فيها', mid: 'بين أولها وآخرها', last: 'آخر آية فيها' },
    pmAns: (a, p, pos) => `الآية ${a} – صفحة ${p} – ${pos}`, pmBatch: (ok, k) => `أصبت في الاثنين من أول مرة: ${ok} من ${k}.`,
    oursSummary: 'عناوين الموضوعات والملخص والتنبيهات من إعداد الموقع، ولم تُراجَع بعد.', orAsk: 'اضغط على الآيات بترتيبها في المصحف', orAskT: 'اضغط على الأبيات بترتيبها في المتن', orUndo: 'تراجع',
    orRight: 'الترتيب صحيح ✓', orWrong: 'لم يكتمل الترتيب. رقم كل آية بجانبها، وستعود إليك هذه المجموعة في الجولة نفسها.', orWrongT: 'لم يكتمل الترتيب. رقم كل بيت بجانبه، وستعود إليك هذه المجموعة في الجولة نفسها.',
    orLeft: (k, N) => `بقي ${k} من ${count(N, ['مجموعة واحدة', 'مجموعتين', 'مجموعات', 'مجموعة', 'مجموعة'])} لم تمرّ عليها بعد.`,
    orBatch: (ok, k) => `رتّبت من أول مرة ${ok} من ${k}.`, orAll: (ok, k) => `مررت على كل المجموعات: رتّبت من أول مرة ${ok} من ${k}.`, orMissed: 'راجع المجموعات التي تبدأ بـ:',
    orRange: (a, b, u) => `${u} ${a}–${b}`,
    hdAskAya: 'اقرأ الآية، ثم أخفِ منها وسمّعها', hdAskBayt: 'اقرأ البيت، ثم أخفِ منه وسمّعه', hdMore: 'أخفِ أكثر ←', hdLess: '→ أظهر أكثر',
    hdStage: (s, k) => `الإخفاء ${s} من ${k}`, hdGrade: 'سمّعتها كلها؟ قيّم نفسك:', hdGradeT: 'سمّعته كله؟ قيّم نفسك:',
    drillAskAya: 'ما رقم هذه الآية؟', drillAskBayt: 'ما رقم هذا البيت؟', drillChoose: 'اختر الرقم',
    drillStart: k => `ابدأ (${k} في كل جولة)`, drillMore: k => `${k} أخرى ←`, drillNext: 'التالي ←',
    drillRight: 'أحسنت ✓ اقرأها مرة وعينك على رقمها.', drillRightT: 'أحسنت ✓ اقرأه مرة وعينك على رقمه.',
    drillWrong: n => `رقمها ${n}. اقرأها مرة وعينك على رقمها، وستعود إليك في هذه الجولة.`, drillWrongT: n => `رقمه ${n}. اقرأه مرة وعينك على رقمه، وسيعود إليك في هذه الجولة.`,
    drillInBatch: k => `بقي في هذه الجولة: ${k}`, drillLeft: (k, N) => `بقي ${k} من ${count(N, ['آية واحدة', 'آيتين', 'آيات', 'آية', 'آية'])} لم تمرّ عليها بعد.`, drillLeftT: (k, N) => `بقي ${k} من ${count(N, ['بيت واحد', 'بيتين', 'أبيات', 'بيتًا', 'بيت'])} لم تمرّ عليها بعد.`,
    drillBatch: (ok, k) => `أصبت من أول مرة في ${ok} من ${k}.`,
    drillAll: (ok, k) => `مررت على كل الآيات: أصبت من أول مرة في ${ok} من ${k}.`, drillAllT: (ok, k) => `مررت على كل الأبيات: أصبت من أول مرة في ${ok} من ${k}.`,
    drillMissed: 'راجع أرقام هذه:', drillAgain: 'ابدأ من جديد ↻',
    readAya: n => `اقرأ الآية رقم ${n}`, readBayt: n => `اقرأ البيت رقم ${n}`,
    show: 'اكشف',
    prev: t => `→ ${t}`, next: t => `الجولة التالية: ${t} ←`,
    resumed: (k, n) => `تابعتَ من حيث توقفت: ${k} من ${n} مُقيَّمة في هذه الجولة.`,
    slipsTitle: 'المواضع التي تحتاج إلى مراجعة',
    slipsCount: k => count(k, ['موضع واحد', 'موضعان', 'مواضع', 'موضعًا', 'موضع']),
    slipsEmpty: 'لا يوجد شيء بعد. اختر «متردد» أو «خطأ» لأي سؤال ليظهر هنا.',
    slipLine: (tag, round, unit, refs, words) => `${tag} ${round}: ${unit} ${refs} (${words})`,
    historyLink: 'سجلي الكامل ←', copyList: 'انسخ القائمة', restart: 'ابدأ من جديد',
    restartConfirm: 'سيُمحى تقييمك وجميع الإجابات المكشوفة.', restartYes: 'امحُ وابدأ',
    notFound: 'لم نجد هذا الاختبار', notPublished: 'هذا الاختبار لم يُنشر بعد', backHome: 'العودة إلى الصفحة الرئيسية',
    pageStarts: 'أوائل الصفحات', lookalikes: 'انتبه للمتشابهات', codes: 'الرموز',
    pageLabel: n => `ص ${n}`,
    pagesAsk: (from, to) => `آخر صفحة ${from}، فما أول صفحة ${to}؟`,
    pagesAskBack: (from, to) => `بالعكس: هذه أول صفحة ${from}، فما آخر صفحة ${to}؟`
  },


  // shared player words (the page of this name merged into «الاستماع والتكرار», MAT-01)
  listen: {
    back5: 'ارجع ٥ ثوانٍ', fwd5: 'تقدّم ٥ ثوانٍ', seek: 'مكان التشغيل', back5t: '↺ ٥', fwd5t: '٥ ↻',
    loop: 'كرّر', speed: 'السرعة:', speedBtn: 'سرعة التشغيل', looping: ' – يتكرر',
    tBayt: (n, h) => `بيت ${n} – ${h}`, tChapter: (n, name) => `الباب ${n} – ${name}`,
    album: 'تحفة الأطفال', artist: 'الشيخ أحمد مهدي',
    timeOf: (a, b) => `${a} من ${b}`,
    stageCtx: (t, n, name) => `${t} – الباب ${n} – ${name}`, stageNum: n => `البيت ${n}`
  },

  notFound: { text: 'لم نجد هذه الصفحة. ربما تغيّر الرابط.', back: 'العودة إلى الصفحة الرئيسية' }
};
