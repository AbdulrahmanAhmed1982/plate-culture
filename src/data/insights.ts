/**
 * Editorial guides. General information only — no market statistics, prices or return claims.
 * Each article is written in both languages; keep facts conservative and point readers to the
 * relevant licensing authority for current rules.
 */
export interface Article {
  slug: string;
  minutes: number;
  tag: { en: string; ar: string };
  title: { en: string; ar: string };
  excerpt: { en: string; ar: string };
  body: { en: string[]; ar: string[] };
  plate: { code: string; number: string; emirate: 'dubai' | 'abu-dhabi' | 'sharjah' | 'ajman' | 'ras-al-khaimah' | 'fujairah' | 'umm-al-quwain' };
}

export const ARTICLES: Article[] = [
  {
    slug: 'reading-number-patterns', minutes: 4,
    tag: { en: 'Patterns', ar: 'الأنماط' },
    title: { en: 'Reading a plate: the language of number patterns', ar: 'قراءة اللوحة: لغة أنماط الأرقام' },
    excerpt: { en: 'Repeating, mirrored, sequential, paired — why some combinations feel special at a glance.', ar: 'مكررة، متناظرة، متسلسلة، مزدوجة — لماذا تبدو بعض التركيبات مميزة من النظرة الأولى.' },
    body: {
      en: [
        'Most people judge a plate in under a second. What they notice first is rhythm: how easy the digits are to read, say and remember. That is why a handful of shapes come up again and again among collectors.',
        'Repeating numbers (7777, 888) are the clearest example — one digit, repeated. Mirrored or palindromic numbers (1221, 12321) read the same in both directions. Sequential numbers (1234, 9876) climb or descend in order. Paired numbers (1122, 2020) repeat a small block.',
        'Length matters too. Shorter numbers are generally easier to read from a distance, which is one reason short formats attract attention. Round numbers (1000, 500) and four-digit years (1971, 2026) carry personal meaning for many owners.',
        'On PLATE CULTURE you can search every one of these shapes: type 77?? for “starts with 77”, or use letters such as AABB or ABBA to describe a shape. The Number Identity panel on each listing explains which traits a number has.',
        'A pattern describes a number’s character. It is not, on its own, a price or a guarantee of value — those depend on the emirate, the code, demand and the terms of each transfer.',
      ],
      ar: [
        'يحكم معظم الناس على اللوحة في أقل من ثانية. وأول ما يلاحظونه هو الإيقاع: مدى سهولة قراءة الأرقام ونطقها وتذكّرها. لهذا تتكرر بعض الأشكال كثيراً لدى المقتنين.',
        'الأرقام المكررة (7777 و888) هي المثال الأوضح — رقم واحد يتكرر. والأرقام المتناظرة (1221 و12321) تُقرأ بالطريقة نفسها من الجهتين. والأرقام المتسلسلة (1234 و9876) تتصاعد أو تتنازل بالترتيب. والأرقام المزدوجة (1122 و2020) تكرر كتلة صغيرة.',
        'للطول أهمية أيضاً؛ فالأرقام الأقصر أسهل قراءة من بعيد عموماً، وهذا أحد أسباب جاذبية الصيغ القصيرة. أما الأرقام الدائرية (1000 و500) والسنوات المكوّنة من أربع خانات (1971 و2026) فتحمل معنى شخصياً لكثير من المالكين.',
        'يمكنك على PLATE CULTURE البحث عن كل هذه الأشكال: اكتب 77?? للأرقام التي تبدأ بـ 77، أو استخدم حروفاً مثل AABB أو ABBA لوصف الشكل. وتشرح لوحة «هوية الرقم» في كل إعلان سمات الرقم.',
        'النمط يصف شخصية الرقم، لكنه وحده ليس سعراً ولا ضماناً للقيمة — فهذه تعتمد على الإمارة والكود والطلب وشروط كل عملية نقل.',
      ],
    },
    plate: { code: 'A', number: '1221', emirate: 'dubai' },
  },
  {
    slug: 'buying-a-plate-checklist', minutes: 5,
    tag: { en: 'Buying', ar: 'الشراء' },
    title: { en: 'Before you buy: a calm checklist', ar: 'قبل أن تشتري: قائمة تحقق هادئة' },
    excerpt: { en: 'Confirm, compare, then transfer — and never pay before the transfer is confirmed.', ar: 'تأكّد، قارن، ثم انقل الملكية — ولا تدفع قبل تأكيد النقل.' },
    body: {
      en: [
        'Distinctive numbers create excitement, and excitement is exactly when a careful process helps most. These steps keep the decision clear.',
        '1. Confirm the details. Emirate, code and number must match exactly. Ask the seller to confirm they are the registered owner or hold written authority to sell.',
        '2. Compare. Look at similar plates in the same emirate and length. Remember that listed prices are asking prices — what sellers hope for — not completed sale prices.',
        '3. Agree terms in writing: price, who pays transfer fees, and the date you will both attend the transfer.',
        '4. Transfer through the official channel. Plate transfers are completed through the relevant licensing authority in each emirate. Check their current requirements before the appointment.',
        '5. Pay safely. Do not release payment until the transfer is confirmed by the authority. PLATE CULTURE does not hold or process payments.',
        'If anything feels rushed or unclear, pause. A good plate will still be a good plate tomorrow.',
      ],
      ar: [
        'الأرقام المميزة تثير الحماس، والحماس هو بالضبط الوقت الذي تفيد فيه الخطوات الهادئة. هذه الخطوات تبقي القرار واضحاً.',
        '1. تأكّد من التفاصيل: يجب أن تتطابق الإمارة والكود والرقم تماماً. اطلب من البائع تأكيد أنه المالك المسجّل أو يملك تفويضاً كتابياً بالبيع.',
        '2. قارن: انظر إلى لوحات مشابهة في الإمارة نفسها وبعدد الخانات نفسه. وتذكّر أن الأسعار المعروضة أسعار مطلوبة — ما يأمله البائع — وليست أسعار بيع مكتملة.',
        '3. اتفق كتابياً على الشروط: السعر، ومن يدفع رسوم النقل، وموعد حضوركما لإتمام النقل.',
        '4. انقل الملكية عبر القناة الرسمية: يتم نقل ملكية اللوحات عبر جهة الترخيص المختصة في كل إمارة. تحقّق من متطلباتها الحالية قبل الموعد.',
        '5. ادفع بأمان: لا تحرّر الدفعة حتى تؤكد الجهة المختصة النقل. PLATE CULTURE لا تحتفظ بأي مدفوعات ولا تعالجها.',
        'إذا شعرت أن الأمر متسرع أو غير واضح، توقّف قليلاً. فاللوحة الجيدة ستبقى جيدة غداً.',
      ],
    },
    plate: { code: '5', number: '2020', emirate: 'abu-dhabi' },
  },
  {
    slug: 'collector-guide', minutes: 4,
    tag: { en: 'Collecting', ar: 'الاقتناء' },
    title: { en: 'Collecting with intent', ar: 'الاقتناء بوعي' },
    excerpt: { en: 'What makes a coherent collection — and why “investment” is the wrong first word.', ar: 'ما الذي يصنع مجموعة متماسكة — ولماذا لا تكون «الاستثمار» الكلمة الأولى.' },
    body: {
      en: [
        'Collectors rarely start with a spreadsheet. They start with a number that means something — a birth year, a family digit, a first business. A collection grows from that thread.',
        'Coherent collections often follow a theme: one digit across several emirates, a family of mirrored numbers, or the same code in different lengths. A theme makes each new plate a meaningful addition rather than a random purchase.',
        'Be careful with the word “investment”. Plate prices are set by individual buyers and sellers, can move in either direction, and past prices do not predict future ones. PLATE CULTURE does not publish return forecasts and does not treat asking prices as evidence of value.',
        'Keep good records: the transfer documents for each plate, the dates, and correspondence. If you ever sell, clear records make verification faster for the next owner.',
        'Most importantly, enjoy it. The best collections reflect a personality, not a portfolio.',
      ],
      ar: [
        'نادراً ما يبدأ المقتنون بجدول بيانات؛ بل يبدؤون برقم يعني لهم شيئاً — سنة ميلاد، أو رقم عائلي، أو أول مشروع. ومن هذا الخيط تنمو المجموعة.',
        'كثيراً ما تتبع المجموعات المتماسكة فكرة واحدة: رقم واحد عبر عدة إمارات، أو عائلة من الأرقام المتناظرة، أو الكود نفسه بأطوال مختلفة. الفكرة تجعل كل لوحة جديدة إضافة ذات معنى لا شراءً عشوائياً.',
        'كن حذراً مع كلمة «استثمار». أسعار اللوحات يحددها البائعون والمشترون أفراداً، وقد تتحرك في أي اتجاه، والأسعار السابقة لا تتنبأ بالمستقبل. لا تنشر PLATE CULTURE توقعات للعوائد ولا تعتبر الأسعار المطلوبة دليلاً على القيمة.',
        'احتفظ بسجلات جيدة: مستندات نقل كل لوحة والتواريخ والمراسلات. فإذا قررت البيع يوماً، تسهّل السجلات الواضحة التحقق على المالك التالي.',
        'والأهم: استمتع. أفضل المجموعات تعكس شخصية، لا محفظة.',
      ],
    },
    plate: { code: '3', number: '777', emirate: 'sharjah' },
  },
  {
    slug: 'selling-your-plate', minutes: 3,
    tag: { en: 'Selling', ar: 'البيع' },
    title: { en: 'Selling your plate, step by step', ar: 'بيع لوحتك خطوة بخطوة' },
    excerpt: { en: 'From an honest asking price to a clean transfer at the licensing authority.', ar: 'من سعر مطلوب صادق إلى نقل ملكية سليم لدى جهة الترخيص.' },
    body: {
      en: [
        'Create a free seller account and add your plate from your dashboard. Every listing is reviewed before it goes live — nothing is published automatically.',
        'Set an honest asking price. Look at comparable plates, and remember that other listings show asking prices too. Our valuation tool shows an indicative range only, with its confidence level.',
        'Request ownership verification from your dashboard. Our team will contact you to complete the check safely; never upload ID documents to the site. Once approved, your listing shows a verified badge.',
        'Answer enquiries and offers from your dashboard and keep the status current: available, under negotiation or sold.',
        'Complete the transfer with the buyer at the relevant licensing authority, and only consider the sale complete once the transfer is confirmed.',
      ],
      ar: [
        'أنشئ حساب بائع مجاني وأضف لوحتك من لوحة التحكم. كل إعلان يُراجع قبل نشره — لا شيء يُنشر تلقائياً.',
        'حدّد سعراً مطلوباً صادقاً. انظر إلى لوحات مشابهة، وتذكّر أن الإعلانات الأخرى تعرض أسعاراً مطلوبة أيضاً. أداة التقييم لدينا تعرض نطاقاً استرشادياً فقط مع مستوى الثقة.',
        'اطلب التحقق من الملكية من لوحة التحكم. سيتواصل فريقنا معك لإكمال التحقق بأمان؛ ولا ترفع أبداً وثائق هوية على الموقع. بعد الموافقة يظهر على إعلانك شارة التوثيق.',
        'أجب على الاستفسارات والعروض من لوحة التحكم، وحدّث الحالة باستمرار: متاح، قيد التفاوض، أو مباع.',
        'أتمّ نقل الملكية مع المشتري لدى جهة الترخيص المختصة، واعتبر البيع مكتملاً فقط بعد تأكيد النقل.',
      ],
    },
    plate: { code: 'D', number: '50', emirate: 'dubai' },
  },
];

export const getArticle = (slug?: string) => ARTICLES.find((a) => a.slug === slug);

/** Cover photo of an article: a different one for each, in order. */
const COVERS = ['showroom', 'wheel', 'match', 'tail', 'cabin', 'gclass'] as const;
export const articlePhoto = (slug: string) => COVERS[Math.max(0, ARTICLES.findIndex((a) => a.slug === slug)) % COVERS.length];
