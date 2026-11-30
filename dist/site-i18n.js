/* Shared language helpers and multilingual fallback data for the public pages.
   Fallback data is only shown when Supabase has no published project for that slug. */
(function () {
  'use strict';
  const LANGS = ['vi', 'ja', 'en', 'ko', 'zh'];
  const KEY = 'powerway-lang';

  function getLang() {
    try { const l = localStorage.getItem(KEY); return LANGS.includes(l) ? l : 'vi'; } catch (e) { return 'vi'; }
  }
  function storeLang(l) { try { localStorage.setItem(KEY, l); } catch (e) {} }
  /* A value is either plain text (CMS data) or {vi,ja,en,ko,zh}. */
  function pick(v, l) {
    if (v && typeof v === 'object' && !Array.isArray(v)) return v[l] ?? v.en ?? v.vi ?? '';
    return v ?? '';
  }
  function count(n, l) {
    n = Number(n) || 0;
    return { vi: n + ' căn hộ', ja: n + '戸', en: n + (n === 1 ? ' residence' : ' residences'), ko: n + '개 매물', zh: n + '套房源' }[l];
  }
  function floor(n, l) { return { vi: 'Tầng ' + n, ja: n + '階', en: n + 'F', ko: n + '층', zh: n + '层' }[l]; }
  function walk(min, station, l) {
    const s = pick(station, l);
    return { vi: min + ' phút đến ga ' + s, ja: '「' + s + '」駅 徒歩' + min + '分', en: min + ' min to ' + s, ko: s + '역 도보 ' + min + '분', zh: '步行' + min + '分钟至' + s + '站' }[l];
  }
  function scale(floors, homes, l) {
    return { vi: floors + ' tầng · ' + homes + ' căn', ja: '地上' + floors + '階 · 総戸数' + homes + '戸', en: floors + ' floors · ' + homes + ' homes', ko: floors + '층 · ' + homes + '세대', zh: floors + '层 · ' + homes + '户' }[l];
  }
  /* Turn a builder function into a {lang: text} object. */
  const each = (fn) => Object.fromEntries(LANGS.map((l) => [l, fn(l)]));

  const STATION = {
    kachidoki: { vi: 'Kachidoki', ja: '勝どき', en: 'Kachidoki', ko: '가치도키', zh: '胜哄' },
    shinagawa: { vi: 'Shinagawa', ja: '品川', en: 'Shinagawa', ko: '시나가와', zh: '品川' },
    makuhari: { vi: 'Kaihin-Makuhari', ja: '海浜幕張', en: 'Kaihin-Makuhari', ko: '가이힌마쿠하리', zh: '海滨幕张' },
    seaside: { vi: 'Shinagawa Seaside', ja: '品川シーサイド', en: 'Shinagawa Seaside', ko: '시나가와시사이드', zh: '品川海滨' },
    osaka: { vi: 'Osaka', ja: '大阪', en: 'Osaka', ko: '오사카', zh: '大阪' },
    shinsaibashi: { vi: 'Shinsaibashi', ja: '心斎橋', en: 'Shinsaibashi', ko: '신사이바시', zh: '心斋桥' }
  };
  const AREA = {
    toyomi: { vi: 'TOKYO · TOYOMI', ja: '東京 · 豊海', en: 'TOKYO · TOYOMI', ko: '도쿄 · 도요미', zh: '东京 · 丰海' },
    shinagawa: { vi: 'TOKYO · SHINAGAWA', ja: '東京 · 品川', en: 'TOKYO · SHINAGAWA', ko: '도쿄 · 시나가와', zh: '东京 · 品川' },
    harumi: { vi: 'TOKYO · HARUMI', ja: '東京 · 晴海', en: 'TOKYO · HARUMI', ko: '도쿄 · 하루미', zh: '东京 · 晴海' },
    makuhari: { vi: 'CHIBA · MAKUHARI', ja: '千葉 · 幕張', en: 'CHIBA · MAKUHARI', ko: '지바 · 마쿠하리', zh: '千叶 · 幕张' },
    umeda: { vi: 'OSAKA · UMEDA', ja: '大阪 · 梅田', en: 'OSAKA · UMEDA', ko: '오사카 · 우메다', zh: '大阪 · 梅田' },
    shinsaibashi: { vi: 'OSAKA · SHINSAIBASHI', ja: '大阪 · 心斎橋', en: 'OSAKA · SHINSAIBASHI', ko: '오사카 · 신사이바시', zh: '大阪 · 心斋桥' }
  };
  const DIRECTION = {
    south: { vi: 'Nam', ja: '南', en: 'South', ko: '남향', zh: '朝南' },
    southwest: { vi: 'Tây Nam', ja: '南西', en: 'Southwest', ko: '남서향', zh: '朝西南' }
  };
  const img = (id) => 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=2200&q=85';
  function project(slug, name, area, tag, floors, homes, min, station, residences, image) {
    return {
      slug, name, area: AREA[area], tag, residences, image, floors, homes,
      scale: each((l) => scale(floors.toLocaleString('en'), homes.toLocaleString('en'), l)),
      access: each((l) => walk(min, STATION[station], l))
    };
  }
  const projects = [
    project('toyomi', 'The Toyomi Tower', 'toyomi', { vi: 'Sống hàng đầu bên vịnh Tokyo', ja: '東京湾を望む最前列の暮らし', en: 'Tokyo Bay front-row living', ko: '도쿄만 최전방의 생활', zh: '东京湾第一排的生活' }, 53, 2046, 10, 'kachidoki', 5, img('1545324418-cc1a3fa10c00')),
    project('livio-shinagawa', 'Livio Tower Shinagawa', 'shinagawa', { vi: 'Biểu tượng mới tại Konan', ja: '港南の新たなランドマーク', en: 'A new landmark in Konan', ko: '고난의 새로운 랜드마크', zh: '港南的新地标' }, 23, 815, 6, 'shinagawa', 4, img('1486406146926-c627a92ad1ab')),
    project('harumi-flag-sky-duo', 'Harumi Flag Sky Duo', 'harumi', { vi: 'Cộng đồng sống ven biển', ja: 'ウォーターフロントのコミュニティライフ', en: 'Waterfront community living', ko: '워터프런트 커뮤니티 라이프', zh: '滨水社区生活' }, 50, 1455, 12, 'kachidoki', 2, img('1511818966892-d7d671e672a2')),
    project('makuhari-bay-park', 'Makuhari Bay-Park', 'makuhari', { vi: 'Phong cách sống ngoại ô kết nối', ja: 'つながる郊外のライフスタイル', en: 'A connected suburban lifestyle', ko: '연결된 교외 라이프스타일', zh: '便捷的郊区生活方式' }, 38, 768, 7, 'makuhari', 1, img('1449824913935-59a10b8d2000')),
    project('prime-parks-shinagawa', 'Prime Parks Shinagawa', 'shinagawa', { vi: 'Tiện nghi đô thị bên vịnh', ja: 'ベイエリアの都市的な利便性', en: 'Urban convenience by the bay', ko: '베이 옆 도시의 편리함', zh: '海湾旁的都市便利' }, 29, 817, 4, 'seaside', 1, img('1497366754035-f200968a6e72')),
    project('grand-front-osaka', 'Grand Front Osaka', 'umeda', { vi: 'Trái tim của Umeda', ja: '梅田の中心', en: 'The heart of Umeda', ko: '우메다의 중심', zh: '梅田的中心' }, 48, 525, 6, 'osaka', 1, img('1511818966892-d7d671e672a2')),
    project('shinsaibashi', 'The Parkhouse Shinsaibashi', 'shinsaibashi', { vi: 'Sống giữa đường chân trời Osaka', ja: '大阪のスカイラインを望む暮らし', en: 'Osaka skyline living', ko: '오사카 스카이라인 라이프', zh: '尽览大阪天际线的生活' }, 35, 222, 6, 'shinsaibashi', 1, img('1494526585095-c41746248156'))
  ];
  const bySlug = Object.fromEntries(projects.map((p) => [p.slug, p]));
  function unit(code, slug, title, layout, size, floorNo, direction, price) {
    const p = bySlug[slug];
    return { code, slug, title, layout, size, price, floor: each((l) => floor(floorNo, l)), direction: DIRECTION[direction], project: p };
  }
  const units = [
    unit('E5209', 'toyomi', { vi: 'Cánh Đông · Hướng Nam', ja: 'イーストウィング · 南向き', en: 'East Wing · South', ko: '이스트윙 · 남향', zh: '东翼 · 朝南' }, '2LDK', '126.26㎡', 52, 'south', '¥565,000,000'),
    unit('W4416', 'toyomi', { vi: 'Cánh Tây · Hướng Tây Nam', ja: 'ウエストウィング · 南西向き', en: 'West Wing · Southwest', ko: '웨스트윙 · 남서향', zh: '西翼 · 朝西南' }, '2LDK', '106.82㎡', 44, 'southwest', '¥395,000,000'),
    unit('3203', 'shinsaibashi', { vi: 'Căn góc Tây Nam', ja: '南西角住戸', en: 'Southwest corner', ko: '남서쪽 코너', zh: '西南角户' }, '3LDK', '102.26㎡', 32, 'southwest', '¥468,000,000')
  ];

  window.PW_I18N = { LANGS, getLang, storeLang, pick, count, each, projects, units, bySlug };
})();
