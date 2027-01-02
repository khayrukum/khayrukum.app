// UI strings of «المصحف» (MSH). Modern Standard Arabic only (GEN-01). Functions receive formatted numbers.
export const MU = {
  pageTitle: 'المصحف',
  swipe: 'اسحب لتقليب الصفحة', sura: 'السورة', juzSel: 'الجزء', pageSel: 'الصفحة', suOpt: (k, name) => `${k} – ${name}`, juz: j => `الجزء ${j}`,
  faces: 'صفحات المصحف', prev: 'الصفحة السابقة', next: 'الصفحة التالية', page: p => `صفحة ${p}`,
  two: (a, b) => `ص ${a}–${b}`, right: 'الوجه الأيمن', left: 'الوجه الأيسر',
  verse: (name, a, p) => `${name} ${a} – ص ${p}`, verseShort: (name, a) => `${name} ${a}`, oneShort: p => `ص ${p}`,
  full: 'ملء الشاشة', exit: 'صغّر العرض', sep: ' – ',
  ayas: k => `آياتها ${k}`, order: k => `ترتيبها ${k}`,
  // the sura-name font joins the name as the print writes it; four names differ from the spelling of the metadata
  names: { 14: 'إبراهيم', 34: 'سبأ', 76: 'الإنسان', 78: 'النبأ' },
  rubShort: ['', 'ربع', 'نصف', 'ثلاثة أرباع'], hizb: 'الحزب', star: '۞', rubName: (q, h) => `${q ? MU.rubShort[q] : 'أول'} الحزب ${h}`,
  play: 'تلاوة', pause: 'إيقاف مؤقت', resume: 'أكمل التلاوة', noRec: 'لا تلاوة لهذا الموضع في الموقع بعد.', nowT: label => `يُقرأ الآن: ${label}`,
  artist: 'الشيخ محمد صديق المنشاوي', album: 'المصحف المرتل',
  loading: 'يُحمَّل خط الصفحة…', noFont: 'تعذّر تحميل هذه الصفحة. تحقّق من الاتصال ثم', retry: 'أعد المحاولة',
  tafOf: (name, a) => `تفسير ${name} ${a}`, tafBy: 'التفسير الميسر – مجمع الملك فهد لطباعة المصحف الشريف', tafLoading: 'يُحمَّل التفسير…', tafNone: 'لا تفسير لهذه الآية في الموقع.', tafFail: 'تعذّر تحميل التفسير. تحقّق من الاتصال.', tafTitle: 'تفسير الآية', tafClose: 'إغلاق التفسير', x: '×',
  // «التسميع الحر» (FRE)
  free: 'تسميع حر',
  fr: {
    stop: 'انتهيت', done: 'تم', title: 'نتيجة التسميع الحر', ask: 'تسميع حر',
    opening: 'يُفتح الميكروفون…', model: p => `يُنزَّل نموذج التصحيح ${p}٪… اقرأ، وسيُصحَّح ما قرأت.`,
    listen: 'أستمع… اقرأ من أي موضع.', seeking: 'أستمع… أبحث عن الموضع.', lost: 'لم أتعرّف الموضع بعد. أكمل القراءة، أو ابدأ من أول الآية.',
    at: (name, a, p) => `${name} ${a} – ص ${p}`, checking: 'يُصحَّح ما بقي…',
    none: 'لم أتعرّف موضع ما قرأت، فلا نتيجة.', noData: 'تعذّر تحميل بيانات التسميع الحر. تحقّق من الاتصال ثم أعد المحاولة.', notKept: 'تعذّر حفظ التقديرات.',
    sum: (k, ok, mid, bad) => `الآيات المكتملة: ${k} – صحيح ${ok}، متردد ${mid}، خطأ ${bad}`, noVerse: 'لم تكتمل آية واحدة، فلا تقدير.',
    plan: pages => `حُسبت مراجعةً بالصوت في خطة الحفظ: ${pages}`, planPage: (p, g) => `ص ${p} (${g})`,
    skipped: k => `– لم تُقرأ ${k}`, skip: 'لم تُقرأ',
    unheardNow: 'لم يُسمع آخر مقطع. أكمل.', unheard: '. أعد تسميعه.', missed: 'لم يُسمع جزء من تلاوتك.',
    note: 'يُحفظ في «اختبار أي مدى» والسجل تقدير كل آية قُرئت كاملة. الآية التي لم تكتمل لا تُقدَّر.',
    verse: (name, a, g) => `${name} ${a} – ${g}`
  },
  off: 'المصحف غير متاح في هذه النسخة من الموقع.'
};
