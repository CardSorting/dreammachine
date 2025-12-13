const fs = require('fs');
const en = JSON.parse(fs.readFileSync('messages/en.json', 'utf8'));

// Translation mappings for key languages
const translations = {
  'zh-CN': {
    hero: {
      headline: { primary: '将您的音乐转化为', highlight: '令人惊叹的视觉故事' },
      subheadline: '使用AI在几分钟内创建专业音乐视频。非常适合音乐家、创作者和唱片公司。无需视频制作技能。',
      ctaPrimary: '免费开始创作',
      ctaSecondary: '查看工作原理',
      trustIndicators: {
        label: '受到全球创作者信赖',
        stats: { videosCreated: '已创建视频', activeCreators: '活跃创作者', storiesShared: '已分享故事' },
        technologies: ['由 Google Gemini 3 Pro 提供支持']
      }
    },
    features: {
      title: '您需要的一切',
      subtitle: '强大的功能，将您的音乐转化为令人惊叹的视觉故事书'
    },
    steps: {
      title: '工作原理',
      subtitle: '三个简单步骤创建您的音乐视频'
    },
    pricing: {
      title: '简单透明的定价',
      subtitle: '选择适合您的计划'
    },
    footer: {
      brand: {
        name: 'DreamBees Art',
        description: '使用AI将您的音乐转化为令人惊叹的视频。',
        technologies: '由 Google Gemini 3 Pro & Nano Banana Pro 提供支持'
      }
    }
  },
  ko: {
    hero: {
      headline: { primary: '음악을', highlight: '멋진 비주얼 스토리로' },
      subheadline: 'AI로 몇 분 만에 전문 음악 비디오를 만드세요. 음악가, 크리에이터, 레이블에 완벽합니다. 비디오 제작 기술이 필요 없습니다.',
      ctaPrimary: '무료로 시작하기',
      ctaSecondary: '작동 방식 보기',
      trustIndicators: {
        label: '전 세계 크리에이터가 신뢰합니다',
        stats: { videosCreated: '제작된 비디오', activeCreators: '활성 크리에이터', storiesShared: '공유된 스토리' },
        technologies: ['Google Gemini 3 Pro 구동']
      }
    },
    features: {
      title: '필요한 모든 것',
      subtitle: '음악을 멋진 비주얼 스토리북으로 변환하는 강력한 기능'
    },
    steps: {
      title: '작동 방식',
      subtitle: '세 가지 간단한 단계로 음악 비디오 만들기'
    },
    pricing: {
      title: '간단하고 투명한 가격',
      subtitle: '당신에게 맞는 플랜 선택'
    }
  },
  ar: {
    hero: {
      headline: { primary: 'حول موسيقاك إلى', highlight: 'قصص بصرية مذهلة' },
      subheadline: 'أنشئ مقاطع فيديو موسيقية احترافية في دقائق باستخدام الذكاء الاصطناعي. مثالي للموسيقيين والمنشئين والعلامات التجارية. لا حاجة لمهارات إنتاج الفيديو.',
      ctaPrimary: 'ابدأ مجاناً',
      ctaSecondary: 'شاهد كيف يعمل',
      trustIndicators: {
        label: 'موثوق به من قبل المنشئين في جميع أنحاء العالم',
        stats: { videosCreated: 'مقاطع فيديو تم إنشاؤها', activeCreators: 'منشئون نشطون', storiesShared: 'قصص تم مشاركتها' },
        technologies: ['مدعوم من Google Gemini 3 Pro']
      }
    },
    features: {
      title: 'كل ما تحتاجه',
      subtitle: 'ميزات قوية لتحويل موسيقاك إلى كتب قصص بصرية مذهلة'
    },
    steps: {
      title: 'كيف يعمل',
      subtitle: 'أنشئ مقطع الفيديو الموسيقي الخاص بك في ثلاث خطوات بسيطة'
    },
    pricing: {
      title: 'أسعار بسيطة وشفافة',
      subtitle: 'اختر الخطة المناسبة لك'
    }
  },
  ru: {
    hero: {
      headline: { primary: 'Превратите Вашу музыку в', highlight: 'Потрясающие визуальные истории' },
      subheadline: 'Создавайте профессиональные музыкальные видео за минуты с помощью ИИ. Идеально для музыкантов, создателей контента и лейблов. Навыки видеопроизводства не требуются.',
      ctaPrimary: 'Начать бесплатно',
      ctaSecondary: 'Узнать как это работает',
      trustIndicators: {
        label: 'Доверяют создатели по всему миру',
        stats: { videosCreated: 'Созданных видео', activeCreators: 'Активных создателей', storiesShared: 'Поделенных историй' },
        technologies: ['На базе Google Gemini 3 Pro']
      }
    },
    features: {
      title: 'Всё что Вам нужно',
      subtitle: 'Мощные функции для превращения вашей музыки в потрясающие визуальные книги историй'
    },
    steps: {
      title: 'Как это работает',
      subtitle: 'Создайте ваше музыкальное видео в три простых шага'
    },
    pricing: {
      title: 'Простое и прозрачное ценообразование',
      subtitle: 'Выберите план, который подходит вам'
    }
  },
  hi: {
    hero: {
      headline: { primary: 'अपने संगीत को बनाएं', highlight: 'शानदार दृश्य कहानियां' },
      subheadline: 'AI के साथ मिनटों में पेशेवर संगीत वीडियो बनाएं। संगीतकारों, रचनाकारों और लेबल के लिए परफेक्ट। वीडियो प्रोडक्शन कौशल की आवश्यकता नहीं।',
      ctaPrimary: 'मुफ्त में शुरू करें',
      ctaSecondary: 'कैसे काम करता है देखें',
      trustIndicators: {
        label: 'दुनिया भर के रचनाकारों द्वारा भरोसेमंद',
        stats: { videosCreated: 'बनाए गए वीडियो', activeCreators: 'सक्रिय रचनाकार', storiesShared: 'साझा की गई कहानियां' },
        technologies: ['Google Gemini 3 Pro द्वारा संचालित']
      }
    },
    features: {
      title: 'आपको जो चाहिए वो सब',
      subtitle: 'अपने संगीत को शानदार दृश्य कहानी पुस्तकों में बदलने के लिए शक्तिशाली सुविधाएं'
    },
    steps: {
      title: 'यह कैसे काम करता है',
      subtitle: 'तीन सरल चरणों में अपना संगीत वीडियो बनाएं'
    },
    pricing: {
      title: 'सरल, पारदर्शी मूल्य निर्धारण',
      subtitle: 'अपने लिए सही योजना चुनें'
    }
  }
};

// Generate translation files
['zh-CN', 'ko', 'ar', 'ru', 'hi'].forEach(locale => {
  const translated = JSON.parse(JSON.stringify(en));
  
  // Apply translations where available
  if (translations[locale]) {
    Object.keys(translations[locale]).forEach(key => {
      if (typeof translations[locale][key] === 'object' && !Array.isArray(translations[locale][key])) {
        Object.assign(translated[key], translations[locale][key]);
      } else {
        translated[key] = translations[locale][key];
      }
    });
  }
  
  fs.writeFileSync(`messages/${locale}.json`, JSON.stringify(translated, null, 2));
  console.log(`✓ ${locale} translation file created`);
});

console.log('\nAll translation files generated!');
console.log('Note: These are starter translations. For production, consider professional translation services.');

