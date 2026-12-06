// UI strings of «المصحف» (MSH). Modern Standard Arabic only (GEN-01). Functions receive formatted numbers.
export const MU = {
  pageTitle: 'المصحف',
  sura: 'السورة', juzSel: 'الجزء', pageSel: 'الصفحة', suOpt: (k, name) => `${k} · ${name}`, juz: j => `الجزء ${j}`,
  prev: 'الصفحة السابقة', next: 'الصفحة التالية', page: p => `صفحة ${p}`, suraOf: name => `سورة ${name}`,
  one: (p, side) => `ص ${p} · ${side}`, two: (a, b) => `ص ${a}–${b}`, right: 'الوجه الأيمن', left: 'الوجه الأيسر',
  verse: (name, a, p) => `${name} ${a} · ص ${p}`,
  full: 'ملء الشاشة', exit: 'صغّر العرض', fwd: '←', back: '→', sep: ' · ',
  ayas: k => `آياتها ${k}`, order: k => `ترتيبها ${k}`,
  // the sura-name font joins the name as the print writes it; four names differ from the spelling of the metadata
  names: { 14: 'إبراهيم', 34: 'سبأ', 76: 'الإنسان', 78: 'النبأ' },
  rubLong: ['الحزب', 'ربع الحزب', 'نصف الحزب', 'ثلاثة أرباع الحزب'], rubShort: ['', 'ربع', 'نصف', 'ثلاثة أرباع'], hizb: 'الحزب', star: '۞',
  loading: 'يُحمَّل خط الصفحة…', noFont: 'تعذّر تحميل هذه الصفحة. تحقّق من الاتصال ثم', retry: 'أعد المحاولة',
  off: 'المصحف غير متاح في هذه النسخة من الموقع.',
  note: 'صفحات مصحف المدينة بخطوط مجمع الملك فهد لطباعة المصحف الشريف (١٥ سطرًا)، وتوزيعها من بيانات Quran.com. الصفحة التي فتحتها تبقى على جهازك وتُقرأ دون اتصال. المصحف المطبوع هو المرجع عند أي شك.'
};
