// Strings of the hub page only (NFR-PERF-03: the other pages do not carry them).
import { count } from './fmt.js';

export const SH = {
    hadith: '«خيركم من تعلّم القرآن وعلّمه»', hadithSrc: 'رواه البخاري',
    tagline: 'رفيقك في حفظ القرآن الكريم وإتقانه، حتى الإجازة والقراءات العشر',
    iconAlt: 'شعار التطبيق',
    // HUB-11 (v3.0, usability review 2026-12-22): sections named by what is in them, the Quran's three tools together
    secCont: 'تابِع', secToday: 'اليوم', secQuran: 'القرآن الكريم', secMine: 'سجلّك',   // (HUB-16: a poems' section is named by its group in data/poems.json)
    contPlan: p => `وِرد اليوم: ${p}`, contMushaf: p => `المصحف: الصفحة ${p}`, contRange: 'آخر ما استمعت إليه',
    contPages: p => `ص ${p}`, sep: '، ', contWhere: (sura, a, j) => `${sura} ${a} – الجزء ${j}`,   // VIS-04: the rows' second lines
    // HUB-16: the cards of a poem are named from its line in data/poems.json — its title, its short name
    listenOf: s => `الاستماع إلى ${s}`, tuhfaListenSub: 'أبيات تختارها تُسمَع متتابعةً مع التكرار',
    due: 'مراجعة الأخطاء', dueSub: 'ما أخطأت فيه يعود إليك في موعده حتى يثبت',
    dueCount: k => `${k} مستحقّة اليوم`, dueClear: 'لا مراجعات مستحقّة اليوم ✓', dueLater: t => `لا شيء مستحقّ الآن – القادمة ${t}`,
    random: 'الاختبار العشوائي', randomSub: 'أسئلة مختلطة من جميع الاختبارات، تتغيّر في كل مرة',
    history: 'سجلي', historySub: 'نقاط قوّتك، وما تحتاج إلى مراجعته، وجميع إجاباتك',
    plan: 'خطة الحفظ', planSub: 'الجديد والقريب والبعيد: وِرد كل يوم بحسب قوة كل صفحة',
    retry: 'أعد المحاولة', mushaf: 'المصحف', mushafSub: 'مصحف المدينة صفحةً صفحة، في صفحتين متقابلتين', matnOf: t => `متن ${t}`, matnSub: 'المتن كاملًا في صفحات ثابتة، مع شرح كل بيت', matnSubPlain: 'المتن كاملًا في صفحات ثابتة',
    tuhfaAudioTail: ' – مع تلاوة كل بيت', tuhfaNoAudioTail: ' – الصوت قريبًا',
    range: 'الاستماع والتكرار', rangeSub: 'مدى تختاره يُسمَع متتابعًا مع التكرار، والنص أمامك', rangeSoonTail: ' – الصوت قريبًا',
    audioSaved: 'الصوت محفوظ للعمل دون إنترنت ✓',
    next: card => `الاختبار القادم: ${card}`,
    examPrg: (g, t, p) => `${g} من ${t} – ${p}٪ صحيح`,
    quizPrg: (g, p) => `أجبت عن ${g} من الأسئلة – ${p}٪ صحيح`,
    quiz: 'اختبار أي مدى', quizSub: 'أي ربع أو صفحة أو سورة أو جزء من القرآن كله',
    rndRunning: (i, n, d) => `اختبار جارٍ: السؤال ${i} من ${n} – ${d} مُقيَّم`,
    rndDone: (ok, n) => `آخر اختبار: ${ok} صحيح من ${n}`,
    histLine: (n, p, w) => `${count(n, ['إجابة واحدة', 'إجابتان', 'إجابات', 'إجابة', 'إجابة'])} – ${p}٪ صحيح – آخر مراجعة ${w}`,
    planLine: (p, x) => `محفوظك ${p} – قوته ${x}٪`,
    install: 'أضِف التطبيق إلى شاشتك الرئيسية', installBtn: 'ثبّت التطبيق', installLater: 'لاحقًا',
    iosSteps: {
      26: ['اضغط زر «•••» أسفل الشاشة.', 'اختر «مشاركة».', 'اختر «إضافة إلى الشاشة الرئيسية».', 'فعّل «فتح كتطبيق ويب»، ثم اضغط «إضافة».'],
      18: ['اضغط زر المشاركة أسفل الشاشة.', 'اختر «إضافة إلى الشاشة الرئيسية».', 'اضغط «إضافة».'],
      17: ['اضغط زر المشاركة أسفل الشاشة.', 'اختر «إضافة إلى الشاشة الرئيسية».', 'اضغط «إضافة».'],
      16: ['اضغط زر المشاركة أسفل الشاشة.', 'اختر «إضافة إلى الشاشة الرئيسية».', 'اضغط «إضافة».']
    },
    standaloneHint: 'إن كان لك تقدّم محفوظ في Safari فانقله من الإعدادات ← النسخ الاحتياطي'
  };
