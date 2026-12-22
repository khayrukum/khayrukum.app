// UI strings of «اختبار أي مدى» (QZ). Modern Standard Arabic only (GEN-01). Functions receive formatted numbers.
import { count } from './fmt.js';
export const QZ = {
  pageTitle: 'اختبار أي مدى',
  intro: 'اختر ما حفظت: ربعًا أو صفحة أو سورة أو جزءًا، ثم اختبر نفسك فيه. درجتك تُحفظ على الآية، فتجدها في أي مدى يضمّها.',
  kinds: { rub: 'بالربع', page: 'بالصفحة', sura: 'بالسورة', juz: 'بالجزء' }, kindLabel: 'طريقة الاختيار',
  from: 'من', to: 'إلى',
  unit: { rub: (k, name, a) => `الربع ${k} – ${name} ${a}`, page: (k, name) => `صفحة ${k} – ${name}`, sura: (k, name) => `${k} – ${name}`, juz: k => `الجزء ${k}` },
  span: (c, from, to) => `${count(c, ['آية واحدة', 'آيتان', 'آيات', 'آية', 'آية'])} – من ${from} إلى ${to}`, verse: (name, a) => `${name} ${a}`,
  tally: (g, t, ok, mid, bad) => `أجبت ${g} من ${t}: صحيح ${ok} – متردد ${mid} – خطأ ${bad}`, none: 'لم تُجب في هذا المدى بعد.',
  rounds: { next: 'أكمل بعد الآية', letters: 'أوائل الحروف', hide: 'الإخفاء التدريجي', rand: 'رقم عشوائي', which: 'ما رقمها؟', order: 'رتّب الآيات', pmap: 'خريطة الصفحة' },
  readIt: (name, a) => `اقرأ الآية ${a} من سورة ${name}، ثم اكشفها.`, group: (from, to) => `من ${from} إلى ${to}`, roundsLabel: 'الجولات',
  nextIntro: 'تُعرض نهاية آية، فاقرأ الآية التي بعدها من حفظك، ثم اكشف الإجابة وقيّم نفسك.',
  lettersIntro: 'اقرأ الآية من أوائل حروف كلماتها، واضغط الحرف لتظهر كلمته.',
  hideIntro: 'تختفي كلمات من الآية شيئًا فشيئًا. اضغط الكلمة المخفية لتراها.',
  q: k => `سؤال ${k}`, after: 'ما بعدها؟', show: 'اكشف الإجابة', newSura: name => `أول سورة ${name}`,
  more: 'أسئلة أخرى', back: 'السابقة', moreV: 'آيات أخرى', again: 'أعد المدى من أوله', left: (d, t) => `${d} من ${t}`,
  showAll: 'أظهر الكل', hideAll: 'أخفِ الكل', harder: 'أخفِ أكثر', easier: 'أخفِ أقل', stage: (k, t) => `المرحلة ${k} من ${t}`,
  gradeGroup: 'قيّم إجابتك', loading: 'جارٍ تحميل النص…',
  offline: 'تعذّر تحميل نص هذا المدى. افتحه مرة وأنت متصل، أو احفظ المصحف كله من الإعدادات، ثم يعمل بلا اتصال.', retry: 'أعد المحاولة',
  // QZ-15 / QZ-16
  // `track` as in strings.hifz.ar.js, which this page does not import (NFR-PERF-03)
  track: { new: 'الجديد', near: 'القريب', far: 'البعيد' },
  today: 'من خطة اليوم', todayPages: (sec, a, b) => (b ? `${sec}: ص ${a}–${b}` : `${sec}: ص ${a}`),
  resume: k => `تابِع من حيث توقفت (${k})`, notLoaded: k => `لم يُحمَّل بعدُ نصّ ${k} من الأسئلة المستحقة. افتح الموقع وأنت متصل لتظهر.`, spanTo: (a, b) => `${a} إلى ${b}`,
  unitShort: { rub: k => `الربع ${k}`, page: k => `صفحة ${k}`, juz: k => `الجزء ${k}` }
};
