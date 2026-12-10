// UI strings of «المصحف» (MSH). Modern Standard Arabic only (GEN-01). Functions receive formatted numbers.
export const MU = {
  pageTitle: 'المصحف',
  sura: 'السورة', juzSel: 'الجزء', pageSel: 'الصفحة', suOpt: (k, name) => `${k} – ${name}`, juz: j => `الجزء ${j}`,
  prev: 'الصفحة السابقة', next: 'الصفحة التالية', page: p => `صفحة ${p}`, suraOf: name => `سورة ${name}`,
  one: (p, side) => `ص ${p} – ${side}`, two: (a, b) => `ص ${a}–${b}`, right: 'الوجه الأيمن', left: 'الوجه الأيسر',
  verse: (name, a, p) => `${name} ${a} – ص ${p}`,
  full: 'ملء الشاشة', exit: 'صغّر العرض', fwd: '←', back: '→', sep: ' – ',
  ayas: k => `آياتها ${k}`, order: k => `ترتيبها ${k}`,
  // the sura-name font joins the name as the print writes it; four names differ from the spelling of the metadata
  names: { 14: 'إبراهيم', 34: 'سبأ', 76: 'الإنسان', 78: 'النبأ' },
  rubLong: ['الحزب', 'ربع الحزب', 'نصف الحزب', 'ثلاثة أرباع الحزب'], rubShort: ['', 'ربع', 'نصف', 'ثلاثة أرباع'], hizb: 'الحزب', star: '۞',
  play: 'تلاوة', pause: 'إيقاف مؤقت', playT: '▶ تلاوة', pauseT: '⏸', resumeT: '▶ أكمل التلاوة', noRec: 'لا تلاوة لهذا الموضع في الموقع بعد.', nowT: label => `يُقرأ الآن: ${label}`,
  artist: 'الشيخ محمد صديق المنشاوي', album: 'المصحف المرتل',
  loading: 'يُحمَّل خط الصفحة…', noFont: 'تعذّر تحميل هذه الصفحة. تحقّق من الاتصال ثم', retry: 'أعد المحاولة',
  tafOf: (name, a) => `تفسير ${name} ${a}`, tafBy: 'التفسير الميسر – مجمع الملك فهد لطباعة المصحف الشريف', tafLoading: 'يُحمَّل التفسير…', tafNone: 'لا تفسير لهذه الآية في الموقع.', tafFail: 'تعذّر تحميل التفسير. تحقّق من الاتصال ثم اضغط الآية مرة أخرى.', tafClose: 'إغلاق التفسير', x: '×',
  off: 'المصحف غير متاح في هذه النسخة من الموقع.'
};
