// UI strings of the page of a matn (MTN). Modern Standard Arabic only (GEN-01). Functions receive formatted numbers.
// MTN-10: the poem's own words — its title, its short name, its author's line — come from data/poems.json.
export const M = {
  // `pageTitle` is what matn/index.html says before the data is read (the lint checks it); `titleOf` names any poem
  pageTitle: 'متن تحفة الأطفال', titleOf: t => `متن ${t}`,
  swipe: 'اسحب لتقليب الصفحة', chapter: 'الباب', chOpt: (k, name) => `${k} – ${name}`,
  prev: 'الصفحة السابقة', next: 'الصفحة التالية', page: p => `صفحة ${p}`,
  oneShort: p => `ص ${p}`, two: (a, b) => `ص ${a}–${b}`, right: 'الوجه الأيمن', left: 'الوجه الأيسر',
  full: 'ملء الشاشة', exit: 'صغّر العرض', goTest: s => `اختبار ${s}`, goListen: s => `▶ الاستماع إلى ${s}`,   // HUB-13
  shClose: 'إغلاق الشرح', x: '×', shTitle: 'شرح البيت', shOf: k => `شرح البيت ${k}`, bayt: k => `البيت ${k}`, baytAt: (k, p) => `البيت ${k} – ص ${p}`, sep: ' – ', star: ' ۞ ',
  // OFF-05b: a sharh that is not precached and was never read on this device, asked for with no network (as the tafsir's words, MU.tafFail)
  sharhFail: 'تعذّر تحميل الشرح. تحقّق من الاتصال، ثم المس البيت مرة أخرى.',
  // MTN-14: the drawing of the makharij in the sharh. `cap` says the place, then what the dots (the breath) do
  mk: {
    play: 'شغّل', pause: 'أوقف', letters: 'حروف المخرج', group: 'المخرج',
    alt: k => `رسم جانبي للفم: ${k}`, ours: 'الرسم تقريبي من إعداد الموقع – لم يُراجَع بعد',
    cap: l => `${l.name}: ${l.where}. ${l.nose ? 'النقاط صوت الغنة، يخرج من الأنف.' : l.hams ? 'حرف مهموس: يجري معه النَّفَس، فالنقاط كثيرة.' : 'حرف مجهور: ينحبس معه النَّفَس، فالنقاط قليلة.'}`
  },
  // LIC-34: the line under a bayt — the other word of the second edition and the word of our text it stands for (`ed`: the edition's short name, from the data), or
  // that the bayt is not in the text of the edition followed, and where it is found (its words are from a sharh's page)
  // DATA-17: above the text, what of it is still under review
  pendingAll: 'نص هذا المتن قيد المراجعة', pendingSome: list => `قيد المراجعة: الأبيات ${list}`, pendingCount: k => `قيد المراجعة: ${k} من أبيات هذا المتن`, listSep: '، ', dash: '–',
  variant: (w, at, ed) => `في طبعة ${ed}: «${w}» بدل «${at}»`, added: ed => `ليس في نص الطبعة المعتمدة؛ وهو في طبعة ${ed} وبعض الشروح`
};
