// Strings of the random exam only (NFR-PERF-03: the other pages do not carry them).
export const SRND = {
    sources: 'المصادر', sizeLabel: 'عدد الأسئلة', settings: 'نطاق الاختبار', famQuran: 'البقرة',
    rangeQuran: 'نطاق الحفظ: سورة البقرة (الآيات)', rangePoem: t => `نطاق ${t} (الأبيات)`,   // MAT-08: the poem's title, from data/poems.json
    from: 'من', to: 'إلى', fromLabel: 'بداية النطاق', toLabel: 'نهاية النطاق',
    allQuran: 'البقرة كلها', allTuhfa: 'المتن كله', rub: n => `الربع ${n}`,
    available: n => `الأسئلة المتاحة في هذا النطاق: ${n}`,
    empty: 'لا توجد أسئلة في هذا النطاق، فوسّعه أو اختر مصدرًا آخر',
    noSource: 'اختر مصدرًا واحدًا على الأقل، ثم اضغط «اختبار جديد».',
    newSet: 'اختبار جديد ↻',
    qOf: (i, n) => `سؤال ${i} من ${n}`,
    dueIntro: 'هذه أسئلة تردّدت أو أخطأت فيها من قبل، وحان موعد مراجعتها. ما تجيب عنه صحيحًا يتأخر موعده، وما تخطئ فيه يعود غدًا.',
    dueNone: 'لا مراجعات مستحقّة اليوم', dueEmpty: 'كل سؤال تتردّد أو تخطئ فيه في أي اختبار يُضاف إلى وِردك تلقائيًّا، ويعود إليك في موعده.', dueNext: (k, t) => `عدد الأسئلة في وِردك: ${k}، وأقربها موعدًا ${t}.`,
    dueDoneH: 'أتممتَ مراجعة أخطاء اليوم', dueDone: 'ما أصبتَ فيه يعود بعد مدة أطول، وما أخطأت فيه يعود غدًا.',
    whichTitleQ: 'ما رقمها؟', whichTitleT: 'ما رقمه؟', whichAya: 'ما رقم هذه الآية؟', whichBayt: 'ما رقم هذا البيت؟', choose: 'اختر الرقم', pickRight: 'صحيح ✓', pickWrong: n => `الصواب: ${n}`,
    askAya: n => `اقرأ الآية رقم ${n} من سورة البقرة`, askBayt: (n, p) => `اقرأ البيت رقم ${n} من ${p}`,
    prev: '→ السابق', next: 'التالي ←', result: 'النتيجة',
    resumed: (d, n) => `تابعتَ من حيث توقفت – ${d} من ${n} مُقيَّم. أتريد البدء من جديد؟ اضغط «اختبار جديد ↻».`,
    done: 'أتممتَ الاختبار', counts: (ok, mid, bad) => `صحيح ${ok} – متردد ${mid} – خطأ ${bad}`,
    reviewThese: 'راجع هذه', noMistakes: 'ما شاء الله، لا أخطاء.',
    restartReview: 'راجع الأسئلة من البداية', historyLink: 'سجلي ←', progress: 'تقدّمك في الاختبار'
  };
