// UI strings of «متن تحفة الأطفال» (MTN). Modern Standard Arabic only (GEN-01). Functions receive formatted numbers.
export const M = {
  pageTitle: 'متن تحفة الأطفال',
  title: 'تحفة الأطفال', by: 'للشيخ سليمان الجمزوري',
  chapter: 'الباب', chOpt: (k, name) => `${k} · ${name}`,
  prev: 'الصفحة السابقة', next: 'الصفحة التالية', page: p => `صفحة ${p}`,
  one: (p, side) => `ص ${p} · ${side}`, two: (a, b) => `ص ${a}–${b}`, right: 'الوجه الأيمن', left: 'الوجه الأيسر',
  full: 'ملء الشاشة', exit: 'صغّر العرض', fwd: '←', back: '→',
  bayt: k => `البيت ${k}`, sep: ' · ', star: ' ۞ ',
  note: '«تحفة الأطفال والغلمان في تجويد القرآن» للشيخ سليمان الجمزوري، ٦١ بيتًا. اضغط بيتًا ليظهر شرحه.'
};
