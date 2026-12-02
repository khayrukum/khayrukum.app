// Strings of «سمّع الإجابة» and «استمع إلى الإجابة» (REC, EX-11): loaded with the question cards that use them only,
// so that the pages without them stay within their budget (NFR-PERF-03).
export const SREC = { go: 'سمّع الإجابة', stop: 'انتهيت', again: 'سمّع مرة أخرى', listening: 'أستمع… اقرأ ثم اضغط «انتهيت».',
  checking: 'يُصحَّح…', loading: p => `يُنزَّل نموذج التصحيح مرة واحدة (${p}٪)، ثم يعمل دون إنترنت.`, heard: 'سمعتُ:',
  noMic: 'لم يُسمح بالميكروفون. اسمح به من إعدادات المتصفح ثم أعد المحاولة.',
  // the page cannot grant itself the microphone once it was refused: where to allow it, by browser
  micHow: { crios: 'في الآيفون: الإعدادات ← Chrome ← الميكروفون، ثم في Chrome: زر الإعدادات بجانب العنوان ← الميكروفون ← سماح.', ios: 'في الآيفون: الإعدادات ← التطبيقات ← Safari ← الميكروفون ← اسأل أو اسمح، ثم أعد فتح الصفحة.', other: 'من زر القفل بجانب العنوان ← الميكروفون ← سماح، ثم أعد فتح الصفحة.' },
  failed: 'تعذّر التصحيح. أعد المحاولة.', noSound: 'لم يصل صوت من الميكروفون. تأكّد من السماح به ثم أعد المحاولة.', legend: 'صحيحة · قريبة · خطأ · لم تُقرأ' };
export const SANS = { listen: '▶ استمع إلى الإجابة', title: 'الإجابة' };
