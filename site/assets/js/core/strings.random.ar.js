// Strings of the random exam only (NFR-PERF-03: the other pages do not carry them).
export const SRND = {
    sources: 'المصادر', sizeLabel: 'عدد الأسئلة', settings: 'نطاق الاختبار',
    // RND-16: the Quran is one material; its span is chosen with the picker of «اختبار أي مدى» (its words: strings.quiz.ar.js)
    quran: 'القرآن الكريم', quizLink: 'اختبار أي مدى ←', sura: name => `سورة ${name}`,
    // RND-17 (one word on this page: «نطاق»)
    part: 'بعض سور هذا النطاق لم يُحفظ على جهازك بعد، فجاءت الأسئلة مما حُفظ منها. افتح الموقع وأنت متصل، أو احفظ المصحف كله من الإعدادات.',
    // nothing of the span can be read: the sentence of «اختبار أي مدى» (QZ.offline) with this page's word (`OFF` in pages/random.js)
    word: ['المدى', 'النطاق'],
    offQ: 'تعذّر تحميل نص هذا السؤال. أعد المحاولة وأنت متصل، أو انتقل إلى سؤال آخر.',
    noQuran: 'لم تُحمَّل أسئلة القرآن الكريم لانقطاع الاتصال، فجاءت الأسئلة من المصادر الأخرى وحدها.',
    // RND-16: said once to a reader of the ten chips whose chips were not in a row
    cut: t => `اختيارك السابق لم يكن نطاقًا واحدًا متصلًا، فاختير أكبر جزء متصل منه: ${t}. يمكنك تغييره من «نطاق الاختبار».`,
    rangePoem: t => `نطاق ${t} (الأبيات)`,   // MAT-08: the poem's title, from data/poems.json
    from: 'من', to: 'إلى', fromLabel: 'بداية النطاق', toLabel: 'نهاية النطاق',
    allTuhfa: 'المتن كله',
    available: n => `الأسئلة المتاحة في هذا النطاق: ${n}`,
    short: n => `النطاق قصير، فأقصى ما يأتي في الاختبار الواحد: ${n}.`,
    empty: 'لا توجد أسئلة في هذا النطاق، فوسّعه أو اختر مصدرًا آخر',
    noSource: 'اختر مصدرًا واحدًا على الأقل، ثم اضغط «اختبار جديد».',
    newSet: 'اختبار جديد ↻',
    qOf: (i, n) => `سؤال ${i} من ${n}`,
    dueIntro: 'هذه أسئلة تردّدت أو أخطأت فيها من قبل، وحان موعد مراجعتها. ما تجيب عنه صحيحًا يتأخر موعده، وما تخطئ فيه يعود غدًا.',
    dueNone: 'لا مراجعات مستحقّة اليوم', dueEmpty: 'كل سؤال تتردّد أو تخطئ فيه في أي اختبار يُضاف إلى وِردك تلقائيًّا، ويعود إليك في موعده.', dueNext: (k, t) => `عدد الأسئلة في وِردك: ${k}، وأقربها موعدًا ${t}.`,
    dueDoneH: 'أتممتَ مراجعة أخطاء اليوم', dueDone: 'ما أصبتَ فيه يعود بعد مدة أطول، وما أخطأت فيه يعود غدًا.',
    whichTitleQ: 'ما رقمها؟', whichTitleT: 'ما رقمه؟', whichAya: 'ما رقم هذه الآية؟', whichBayt: 'ما رقم هذا البيت؟', choose: 'اختر الرقم', pickRight: 'صحيح ✓', pickWrong: n => `الصواب: ${n}`,
    askAya: (n, name) => `اقرأ الآية رقم ${n} من سورة ${name}`, askBayt: (n, p) => `اقرأ البيت رقم ${n} من ${p}`,
    prev: '→ السابق', next: 'التالي ←', result: 'النتيجة',
    resumed: (d, n) => `تابعتَ من حيث توقفت – ${d} من ${n} مُقيَّم. أتريد البدء من جديد؟ اضغط «اختبار جديد ↻».`,
    done: 'أتممتَ الاختبار', counts: (ok, mid, bad) => `صحيح ${ok} – متردد ${mid} – خطأ ${bad}`,
    reviewThese: 'راجع هذه', noMistakes: 'ما شاء الله، لا أخطاء.',
    restartReview: 'راجع الأسئلة من البداية', historyLink: 'سجلي ←', progress: 'تقدّمك في الاختبار'
  };
