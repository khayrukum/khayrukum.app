// UI strings of the page «عن السورة» (SUR). Modern Standard Arabic only (GEN-01). Functions receive formatted numbers.
// The two aim lines and the headings of the sections are those of «قبل أن تبدأ» (strings.quiz.ar.js): one wording.
import { count } from './fmt.js';
export const SU = {
  pageTitle: 'عن السورة', titleOf: name => `عن سورة ${name}`, sel: 'السورة', h: name => `سورة ${name}`,
  // SUR-06, DATA-66: Meccan or Medinan, the number of verses, the place in the order of revelation (Tanzil's metadata)
  type: { meccan: 'مكية', medinan: 'مدنية' },
  facts: (type, ayas, order) => `${type} – ${count(ayas, ['آية واحدة', 'آيتان', 'آيات', 'آية', 'آية'])} – ترتيبها في النزول ${order}`,
  // SUR-03, CNT-03: the outlines are ours
  ours: 'عناوين الموضوعات والملخص من إعداد الموقع، ولم تُراجَع بعد.',
  // OFF-34: the outline (or the sura's text it quotes) is not on the device
  offline: 'ملخص السورة غير محفوظ على جهازك، وسيظهر عند عودة الاتصال.',
  // the same while online: nothing is said of the connection (reviewer 2026-12-24)
  noOutline: 'تعذّر تحميل ملخص السورة.',
  failed: 'تعذّر تحميل بيانات السورة. تحقّق من الاتصال ثم'
};
