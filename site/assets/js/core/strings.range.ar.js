// UI strings of the listening page «الاستماع والتكرار» and its materials (RNG, MAT), kept apart from strings.ar.js so
// that the other pages stay inside their JS budget (NFR-PERF-03). Modern Standard Arabic only (GEN-01).
export const SR = {
    change: 'غيّر المدى',   // VIS-07: the range in one line opens its picker
    credits: { muallim: 'تلاوة الشيخ محمود خليل الحصري – المصحف المعلّم' }, material: 'المادة', reciter: 'القارئ', titleOf: s => `الاستماع إلى ${s}`,   // RNG-44
     matQuran: 'القرآن الكريم', matSoon: list => `لم يُضَف صوتها إلى الموقع بعد: ${list}.`,
    readT: t => `نص ${t}`,
    // MAT-06a: the page of a poem that has no recitation at all
    noRecitation: 'ليس لهذا المتن تلاوة في الموقع. هذا نصه للقراءة، وصفحة المتن فيها صفحاته كاملة.', matnOf: t => `متن ${t}`,
    poem: {
      units: { C: 'بالباب', B: 'بالبيت' }, examples: 'أمثلة من القرآن:', exWhere: (sura, a) => `${sura} ${a}`, kicker: 'منظومة الشيخ سليمان الجمزوري – ٦١ بيتًا – ١٠ أبواب',
      optC: (n, name) => `${n} – ${name}`, optB: (n, h) => `بيت ${n} – ${h}`, bayt: n => `بيت ${n}`, rec: (title, range) => `${title} – ${range}`,
      sum: { C: (k, d) => `عدد الأبواب: ${k} – المدة ${d}`, B: (k, d) => `عدد الأبيات: ${k} – المدة ${d}` },
      label: (chapter, b) => `${chapter} – بيت ${b}`, sub: (h, loop) => `${h}${loop ? ' – يتكرر' : ''}`,
      prev: 'البيت السابق', next: 'البيت التالي'
    },
    unit: 'الوحدة', units: { P: 'بالصفحة', Q: 'بالربع', S: 'بالسورة', A: 'بالآية' },
    sura: 'السورة', from: 'من', to: 'إلى',
    notRecorded: 'هذا الموضع غير مسجَّل في هذه التلاوة بعد، فهذا آخر ما اخترته.',   // HUB-14
    optP: (n, sura, aya) => `ص ${n} – ${sura} ${aya}`, optQ: (n, sura, aya) => `الربع ${n} – ${sura} ${aya}`, optA: n => `آية ${n}`, optAw: (n, w, more) => `آية ${n} – ${w}${more ? '…' : ''}`, optS: sura => `سورة ${sura}`,
    extra: { 'dua-khatm': 'دعاء ختم القرآن' }, rub: n => `الربع ${n}`,
    wrap: '↻ يدور من آخر القائمة إلى أولها',
    recent: 'آخر ما استمعت إليه', shPrev: '→ المدى السابق', shNext: 'المدى التالي ←',
    sum: { P: (k, d) => `عدد الصفحات: ${k} – المدة ${d}`, Q: (k, d) => `عدد الأرباع: ${k} – المدة ${d}`, A: (k, d) => `عدد الآيات: ${k} – المدة ${d}`, S: (k, d) => `عدد السور: ${k} – المدة ${d}` },
    span: (a, b) => `${a} ← ${b}`, verse: (sura, aya) => `${sura} ${aya}`,
    idleT: 'اضغط زر التشغيل ليبدأ المدى', nowT: label => `يُقرأ الآن: ${label}`, pausedT: label => `متوقف عند: ${label}`,
    label: (sura, aya) => `سورة ${sura} – آية ${aya}`, media: (words, more) => `${words}${more ? '…' : ''}`, basmala: sura => `بسملة سورة ${sura}`, istiadha: 'الاستعاذة',
    sub: (page, loop) => `ص ${page}${loop ? ' – يتكرر' : ''}`, page: n => `ص ${n}`,
    play: 'تشغيل', pause: 'إيقاف مؤقت', prev: 'الآية السابقة', next: 'الآية التالية',
    stage: '⛶ وضع العرض', toMushaf: 'تابِع في المصحف',
    // RNG-40 «الترديد»
    echo: 'الترديد', echoHint: 'يتوقف حيث وقف الشيخ، فتردِّد ما سمعته، ثم يكمل.',
    echoOpts: [['0', 'بلا توقف'], ['1', 'مهلة بقدر المقطع'], ['1.5', 'مهلة ونصف'], ['2', 'مهلة مضاعفة'], ['v', 'حتى أُنهي بصوتي']],
    echoShort: { 1: 'مهلة', 1.5: 'مهلة ونصف', 2: 'مهلتان', v: 'بصوتي' },   // RNG-46: the mode on the player's chip
    turn: 'دورك: ردِّد ما سمعته', turnVoice: 'دورك: ردِّد، ويكمل حين تسكت', turnGo: 'أكمل',
    echoNoMic: 'تعذّر فتح الميكروفون، فالمهلة بقدر المقطع ونصفه.',
    echoMicLost: 'أُغلق الميكروفون (قد تكون السيارة أو السماعة أخذته)، فالمهلة بقدر المقطع ونصفه.',
    tune: 'ضبط بداية المدى ونهايته', tuneHint: 'إن بدأ المقطع أو انتهى في غير موضعه فقدّمه أو أخّره ثانية. يُحفظ الضبط على هذا الجهاز.',
    tuneStart: 'البداية', tuneEnd: 'النهاية', minus: '− ثانية', plus: '+ ثانية', tuneReset: 'أعد الضبط الأصلي',
    tuneVal: d => `${d} ث`, tuneZero: 'كما هي', earlier: label => `قدّم ${label} ثانية`, later: label => `أخّر ${label} ثانية`,
    dl: mb => `احفظ تلاوة هذا المدى للاستماع دون إنترنت (≈ ${mb} م.ب)`, dlBusy: (k, n) => `يُحفظ الآن: ${k} من ${n}`, dlDone: 'تلاوة هذا المدى محفوظة على الجهاز ✓',
    dlSpace: 'لا توجد مساحة كافية على الجهاز', dlFail: 'تعذّر حفظ التلاوة. تحقّق من الاتصال ثم أعد المحاولة.',
    covered: list => `المتاح الآن: ${list}.`, coveredPart: (sura, a, b) => `${sura} ${a}–${b}`, listSep: '، ',
    accuracy: 'حُدِّدت بدايات الآيات آليًّا بمطابقة التلاوة بنص المصحف، فقد يتقدّم تمييز العبارة أو يتأخّر قليلًا.',
    none: 'الاستماع غير متاح في هذه النسخة بعد.',
    noneWhy: 'ملفات الصوت لم تُضَف إلى الموقع بعد. إلى أن تُضاف، يمكنك المراجعة بما يلي:',
    noneLinks: { due: 'مراجعة الأخطاء', random: 'الاختبار العشوائي', home: 'الصفحة الرئيسية' }
  };
