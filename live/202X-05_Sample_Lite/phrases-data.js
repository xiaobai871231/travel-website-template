/* 示範範例：當地溝通短句大字卡與緊急電話（請依目的地語言替換） */
window.PHRASES_DATA = {
  title: '指著就懂・旅途溝通大字卡（示範）',
  subtitle: '點任一張卡全螢幕放大直接出示給店員或司機看（100% 離線可用）',

  emergency: [
    { label: '當地報警（範例）', number: '110', note: '請替換為目的地實際報警號碼' },
    { label: '救護車・火警（範例）', number: '119', note: '請替換為目的地實際救護號碼' },
    { label: '外交部旅外國人急難救助（全球免付費專線）', number: '+886-800-085-095', note: '海外撥打請加當地國際冠碼；實際駐館電話請依目的地填入' }
  ],

  categories: [
    {
      id: 'dining',
      label: '餐廳點餐',
      items: [
        {
          zh: '3 位大人，請問現在有位子嗎？',
          jp: 'すみません、大人3名です。今、席は空いていますか。',
          romaji: 'Sumimasen, otona sanmei desu. Ima, seki wa aite imasu ka.',
          tip: '走到餐廳門口直接出示大字卡（若去非日語國家請讓 AI 換成當地語言＋英文）。'
        },
        {
          zh: '請問有推薦的餐點嗎？',
          jp: 'おすすめメニューはありますか。',
          romaji: 'Osusume menyū wa arimasu ka.',
          tip: '看不懂當地菜單時最萬用的句子。'
        },
        {
          zh: '麻煩結帳，請問可以刷卡嗎？',
          jp: 'お会計お願いします。カードは使えますか。',
          romaji: 'Okaikei onegai shimasu. Kādo wa tsukaemasu ka.',
          tip: '用餐結束出示給店員即可。'
        }
      ]
    },
    {
      id: 'transit',
      label: '計程車・寄放',
      items: [
        {
          zh: '麻煩載我們到這個地址',
          jp: 'ここに書いてある住所までお願いします。',
          romaji: 'Koko ni kaite aru jūsho made onegai shimasu.',
          tip: '也可直接點景點卡片的「給司機看」全螢幕顯示地址。'
        },
        {
          zh: '請在這裡停車，麻煩給我收據',
          jp: 'ここで止めてください。領収書をお願いします。',
          romaji: 'Koko de tomete kudasai. Ryōshūsho o onegai shimasu.',
          tip: '拿收據方便回記帳分頁跟旅伴分攤車資。'
        },
        {
          zh: '入住前想先寄放 3 件行李箱',
          jp: 'チェックイン前ですが、スーツケースを3つ預けてもいいですか。',
          romaji: 'Chekkuin mae desu ga, sūtsukēsu o mittsu azukete mo ii desu ka.',
          tip: '領取行李憑證後妥善保管，貴重品請隨身帶走。'
        }
      ]
    },
    {
      id: 'shopping',
      label: '購物退稅',
      items: [
        {
          zh: '請問這裡可以辦理退稅嗎？',
          jp: 'すみません、免税の手続きはこちらでできますか。',
          romaji: 'Sumimasen, menzei no tetsuzuki wa kochira de dekimasu ka.',
          tip: '結帳前先確認退稅櫃檯位置與最低門檻。'
        },
        {
          zh: '請問這個還有庫存嗎？',
          jp: 'これ、在庫はまだありますか。',
          romaji: 'Kore, zaiko wa mada arimasu ka.',
          tip: '搭配商品照片出示給店員看最清楚。'
        },
        {
          zh: '請問需要加購購物袋嗎？',
          jp: '袋をお願いします。',
          romaji: 'Fukuro o onegai shimasu.',
          tip: '自備折疊環保袋最省事。'
        }
      ]
    }
  ]
};
