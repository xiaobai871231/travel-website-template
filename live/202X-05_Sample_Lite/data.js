/* 示範範例：海港城 2 日輕旅行（純虛構示範資料，請讓 AI 依你的實際行程整份替換） */
window.TRIP_DATA = {
  meta: {
    title: '海港城 2 日示範手札',
    dateRange: '202X/05/01（五）– 05/02（六）',
    partySize: 3,
    defaultJpyToTwd: 0.212,
    updatedAt: '示範模板'
  },

  weatherCities: {
    oldtown: { name: '舊城港區', lat: 33.5902, lon: 130.4017 },
    harbor: { name: '新港灣區', lat: 33.6000, lon: 130.4200 }
  },

  days: [
    {
      id: 'day1',
      dayLabel: 'Day 1',
      shortDate: '05/01',
      weekday: '五',
      isoDate: '2027-05-01',
      cityKey: 'oldtown',
      cityLabel: '舊城區',
      theme: 'zone-a',
      title: '抵達海港城 → 飯店放行李 → 紅磚老街・觀景台・港區晚餐',
      sunset: '18:55',
      weatherBaseline: {
        high: 22,
        low: 14,
        rainProb: 20,
        condition: '初夏晴時多雲',
        outfit: '白天 20–22°C 舒適、傍晚海風微涼；建議薄長袖配輕防風外套。'
      },
      alerts: [
        {
          level: 'info',
          title: '這是示範行程（可點右上角按鈕在「詳細版／精簡版」間互切比較）',
          body: '請依照 docs/SETUP_GUIDE.md 把你自己的行程貼給 Coding Agent，AI 會把這個資料夾替換成你的專屬網站。'
        },
        {
          level: 'warn',
          title: '觀景台 17:30 最終入場（18:55 日落）',
          body: '建議 16:30 前抵達紅磚老街觀景台，可一次拍到黃昏與港灣夜景。'
        }
      ],
      stops: [
        {
          time: '08:30',
          endTime: '11:45',
          type: 'flight',
          badge: '去程示範航班',
          title: '示範航空 XX101（TPE T1 → 海港國際機場）',
          desc: '託運限重與行動電源規定請讓 AI 依你實際搭乘的航空公司最新公告填入（公開頁面不放訂位代碼與機票號碼）。',
          address: 'Sample International Airport Terminal 1',
          coords: '33.58590, 130.45060',
          mapQuery: 'Sample International Airport'
        },
        {
          time: '12:30',
          endTime: '13:15',
          type: 'transit',
          badge: '機場快線',
          title: '機場快線：海港機場 → 中央車站',
          transit: '直達快線約 35 分鐘（班距約 15 分鐘，支援交通 IC 卡與感應信用卡）。',
          desc: '抵達中央車站南口後，依行李大小決定步行或共乘計程車至飯店。',
          address: '海港中央車站 南口',
          coords: '33.58972, 130.42072',
          mapQuery: '海港中央車站'
        },
        {
          time: '13:30',
          endTime: '14:00',
          type: 'hotel',
          badge: '先放行李',
          title: '海港城中央商務飯店（示範）寄放行李',
          hours: '入住 15:00 後 ／ 退房 11:00 前',
          taxiReason: '🚕 改搭計程車（車站→飯店約 5 分，約 ¥900，3 人分攤約 ¥300/人）：全員拖大行李箱時，短程共乘最省力。',
          desc: '寄放大型行李、把貴重品與護照收進隨身包，輕裝開始行程。',
          address: '海港市中央區港灣通 1-2-3（示範地址）',
          coords: '33.59120, 130.41180',
          mapQuery: '33.59120, 130.41180'
        },
        {
          time: '14:30',
          endTime: '17:45',
          type: 'spot',
          badge: '經典地標',
          title: '舊城紅磚倉庫街 ＆ 海灣觀景台（示範景點）',
          hours: '09:30 – 18:00',
          lastEntry: '17:30 最終入場',
          fee: '大人 ¥1,000（示範票價）',
          transit: '🚆 港區地鐵紅線「中央站 → 紅磚倉庫站」（3 站 7 分鐘），2 號出口步行 4 分鐘。',
          desc: '示範景點卡片：包含開放時間、最終入場、票價、大眾運輸、文字地址、一鍵地圖與給司機看大字卡。',
          address: '海港市舊城區紅磚通 15-8（示範地址）',
          coords: '33.59450, 130.39820',
          mapQuery: '33.59450, 130.39820'
        },
        {
          time: '18:15',
          endTime: '20:00',
          type: 'food',
          badge: '港區晚餐',
          title: '港灣商店街晚餐（附 3 家餐廳備案）',
          transit: '🚶 由紅磚倉庫沿木棧道步行約 8 分鐘。',
          desc: '熱門時段容易候位，點下方按鈕即可展開 3 家實查過的備案清單！',
          address: '海港市舊城區海濱大道 8-1（示範地址）',
          coords: '33.59310, 130.40260',
          mapQuery: '33.59310, 130.40260',
          foodCategory: 'dinner'
        }
      ]
    },

    {
      id: 'day2',
      dayLabel: 'Day 2',
      shortDate: '05/02',
      weekday: '六',
      isoDate: '2027-05-02',
      cityKey: 'harbor',
      cityLabel: '新港區',
      theme: 'zone-b',
      hasPlanToggle: true,
      planLabels: {
        A: '方案 A：海濱步道（晴天）',
        B: '方案 B：美術館＆商場（雨天備案）'
      },
      title: '晴雨彈性行程 → 麵食午餐 → 機場退稅與返程',
      sunset: '18:56',
      weatherBaseline: {
        high: 21,
        low: 13,
        rainProb: 35,
        condition: '多雲偶陣雨',
        outfit: '上方可切換晴天（方案 A）與雨天室內（方案 B）路線，選擇會保存在這支手機。'
      },
      alerts: [
        {
          level: 'danger',
          title: '回程航班建議起飛前 3 小時抵達機場',
          body: '若有辦理退稅，務必依當地海關規定先完成查驗再託運大行李（詳細順序請讓 AI 依目的地最新規則更新）。'
        }
      ],
      stops: [
        {
          time: '09:30',
          endTime: '11:45',
          type: 'spot',
          plan: 'A',
          badge: '晴天方案 A',
          title: '海濱燈塔公園 ＆ 觀海木棧道（示範）',
          hours: '園區 24 小時開放（燈塔 09:00–17:00）',
          fee: '免費入園',
          transit: '🚆 地鐵藍線「中央站 → 燈塔公園站」（4 站 10 分鐘）。',
          desc: '此卡片標記 `plan: "A"`，只有在上方選擇「方案 A」時才會顯示。',
          address: '海港市新港區海濱路 100（示範地址）',
          coords: '33.60520, 130.41580',
          mapQuery: '33.60520, 130.41580'
        },
        {
          time: '09:30',
          endTime: '11:45',
          type: 'spot',
          plan: 'B',
          badge: '雨天備案 B',
          title: '海港現代美術館 ＆ 室內商場（示範）',
          hours: '09:30 – 18:00（週一休館）',
          lastEntry: '17:30 最終入場',
          fee: '常設展 ¥800（示範票價）',
          transit: '🚆 地鐵藍線「中央站 → 美術館前站」（2 站 5 分鐘），地下連通道直達免淋雨。',
          desc: '此卡片標記 `plan: "B"`，下雨或太累時切到方案 B 即可無縫替換！',
          address: '海港市新港區文化廣場 2-1（示範地址）',
          coords: '33.59880, 130.42250',
          mapQuery: '33.59880, 130.42250'
        },
        {
          time: '12:00',
          endTime: '13:30',
          type: 'food',
          badge: '午餐精選',
          title: '新港車站周邊麵食午餐（附 2 家備案）',
          transit: '🚶 由上午景點步行或搭地鐵 1 站至新港車站。',
          desc: '展開下方抽屜可快速比較營業時段、預算與候位建議。',
          address: '海港市新港區站前通 5-12（示範地址）',
          coords: '33.59640, 130.41920',
          mapQuery: '33.59640, 130.41920',
          foodCategory: 'noodles'
        },
        {
          time: '14:30',
          endTime: '15:30',
          type: 'transit',
          badge: '前往機場',
          title: '回飯店領行李 → 搭機場快線前往海港機場',
          hours: '每 15 分鐘一班（車程約 35 分鐘）',
          fee: '單程 ¥1,200（示範票價）',
          transit: '🚆 中央車站直達機場航廈，預留 3 小時辦退稅與託運。',
          desc: '提醒全員檢查護照、免稅收據與隨身行動電源（不可託運）。',
          address: 'Sample International Airport Terminal 1',
          coords: '33.58590, 130.45060',
          mapQuery: 'Sample International Airport'
        },
        {
          time: '18:30',
          endTime: '20:45',
          type: 'flight',
          badge: '回程示範航班',
          title: '示範航空 XX102（海港國際機場 → TPE T2）',
          desc: '滿載而歸！回國後可請 AI 把這趟網站搬進 `archive/` 永久保存。',
          address: '桃園國際機場 第二航廈',
          mapQuery: '桃園國際機場第二航廈'
        }
      ]
    }
  ],

  foodBackups: {
    dinner: {
      title: '港區晚餐 3 選（示範）',
      subtitle: 'Day 1 晚餐備案｜示範美食清單結構（含營業、預算、預約與給司機看）',
      note: '備註欄可放避雷提醒、公休日或最晚點餐時間（L.O.）。',
      items: [
        {
          rank: 1,
          name: '海風炭火居酒屋（示範 1 號店）',
          area: '舊城港灣通',
          highlight: '招牌炭烤季節海鮮與在地炊飯，氣氛熱鬧適合多人分食',
          hours: '17:00 – 23:00（L.O. 22:00）',
          budget: '¥3,500–5,000',
          booking: '建議提前線上訂位',
          address: '海港市舊城區海濱大道 8-12 2F（示範地址）',
          mapQuery: '33.59310, 130.40260'
        },
        {
          rank: 2,
          name: '紅磚洋食館（示範 2 號店）',
          area: '紅磚倉庫旁',
          highlight: '老建築改建漢堡排與紅酒燉牛肉，座位寬敞好放購物袋',
          hours: '11:30 – 21:30（無休）',
          budget: '¥2,200–3,500',
          booking: 'Walk-in 友善',
          address: '海港市舊城區紅磚通 12-4（示範地址）',
          mapQuery: '33.59410, 130.39910'
        },
        {
          rank: 3,
          name: '港町壽喜燒專門（示範 3 號店）',
          area: '中央車站西口',
          highlight: '桌邊現煮和牛鍋物套餐，離飯店步行 5 分鐘內',
          hours: '17:00 – 22:30（L.O. 21:30）',
          budget: '¥5,000–8,000',
          booking: '熱門時段建議預約',
          address: '海港市中央區站西通 3-9（示範地址）',
          mapQuery: '33.59040, 130.41500'
        }
      ]
    },

    noodles: {
      title: '在地麵食 2 選（示範）',
      subtitle: 'Day 2 午餐備案｜翻桌快、好銜接下午搭車時間',
      note: '若店家僅收現金或僅收無現金支付，建議特別標記在此處。',
      items: [
        {
          rank: 1,
          name: '汐見鹽味拉麵 本店（示範）',
          area: '新港車站北口',
          highlight: '清爽貝類高湯配細麵，午間翻桌速度快',
          hours: '11:00 – 21:00（無休）',
          budget: '¥1,100–1,400',
          booking: '現場排隊（支援刷卡／交通卡）',
          address: '海港市新港區站前通 5-18（示範地址）',
          mapQuery: '33.59640, 130.41920'
        },
        {
          rank: 2,
          name: '手打烏龍 港屋（示範）',
          area: '美術館步行 4 分',
          highlight: '現炸天婦羅與冷熱烏龍麵，雨天備案最順路',
          hours: '11:00 – 15:30 / 17:30 – 20:30',
          budget: '¥1,000–1,500',
          booking: '現場候位（僅收現金）',
          address: '海港市新港區文化廣場 1-6（示範地址）',
          mapQuery: '33.59820, 130.42180'
        }
      ]
    }
  },

  flights: [
    {
      label: '去程示範航班',
      date: '05/01（五）08:30 → 11:45',
      route: '桃園 TPE T1 → 海港機場 T1',
      carrier: '示範航空 XX101（經濟艙）',
      notes: '公開網站僅寫公開航班號與託運／手提規則，不放訂位代碼（PNR）或機票號碼。行動電源限隨身攜帶、不可託運。'
    },
    {
      label: '回程示範航班',
      date: '05/02（六）18:30 → 20:45',
      route: '海港機場 T1 → 桃園 TPE T2',
      carrier: '示範航空 XX102（經濟艙）',
      notes: '建議起飛前 3 小時抵達機場，預留退稅查驗與安檢時間。'
    }
  ],

  accommodations: [
    {
      city: '海港城（1 晚：05/01 – 05/02）',
      name: '海港城中央商務飯店（示範）',
      sub: '雙人房 1 間＋單人房 1 間｜不含早餐',
      checkin: '15:00 後入住 ／ 11:00 前退房',
      phone: '+00 0-0000-0000（範例公開總機）',
      address: '海港市中央區港灣通 1-2-3（示範地址）',
      coords: '33.59120, 130.41180',
      mapQuery: '33.59120, 130.41180',
      quickChips: ['🕒 15:00 後入住', '🧳 入住前可寄放', '🚭 全館禁菸', '🚉 車站步行 6 分'],
      rules: [
        '公開住宿卡只放去敏後的飯店名稱、地址、座標與注意事項；訂房確認碼與個人預辦連結請從各自訂房信箱開啟。',
        '入住前可至大廳櫃檯免費寄放行李，護照、現金與筆電請隨身攜帶。',
        '全館禁菸；如需加購早餐或延遲退房，以現場櫃檯公告為準。'
      ]
    }
  ],

  ticketSummary: [
    { day: 'Day 1', item: '海灣觀景台門票（示範）', price: 1000, note: '17:30 最終入場，現場可刷卡或現金' },
    { day: 'Day 2', item: '海港現代美術館 常設展（雨天備案）', price: 800, note: '週一休館，依方案切換決定', optional: true },
    { day: 'Day 2', item: '港灣觀光渡輪單程（選配）', price: 600, note: '視當日風浪與時間決定', optional: true }
  ],

  transportSummary: [
    {
      segment: 'Day 1｜海港機場 ↔ 中央車站',
      mode: '🚆 機場快線',
      time: '約 35 分鐘',
      cost: '約 ¥1,200／單程',
      tip: '班距密、免轉乘，支援交通 IC 卡直接進站。'
    },
    {
      segment: 'Day 1｜中央車站 → 飯店',
      mode: '🚕 計程車（3 人共乘）',
      time: '約 5 分鐘',
      cost: '約 ¥900／車（約 ¥300/人）',
      tip: '理由：剛下飛機拖大行李箱，3 人分攤便宜又省體力。'
    },
    {
      segment: 'Day 1–2｜市區主要移動',
      mode: '🚆 港區地鐵紅線／藍線',
      time: '各段 5–12 分鐘',
      cost: '約 ¥210–260／趟',
      tip: '尖峰時段比公車準時，手機綁定交通卡直接感應。'
    }
  ],

  vjwCheatSheet: [
    { label: '抵達日期（範例）', value: '202X/05/01' },
    { label: '航空公司代碼（範例）', value: 'XX' },
    { label: '航班號碼（範例）', value: '101' },
    { label: '住宿郵遞區號（範例）', value: '0000000' },
    { label: '住宿英文名稱與地址（範例）', value: 'Sample Harbor Hotel, 1-2-3 Harbor Ave' }
  ],

  taxWifiCopy: [
    { label: '機場海關 Wi-Fi（示範欄位）', value: 'Airport_TaxRefund_WiFi_Sample' },
    { label: 'Wi-Fi 密碼（示範欄位）', value: '請以現場公告為準' }
  ],

  checklist: [
    { id: 'cl-passport', tag: '行前', title: '檢查護照效期（須距回程日 6 個月以上）', desc: '順手拍下護照資料頁存在自己手機備查（切勿上傳到公開網頁）。' },
    { id: 'cl-entry', tag: '行前', title: '完成目的地官方入境申報並截圖 QR Code', desc: '出發前先截圖存在相簿，抵達機場沒網路也能順利通關。' },
    { id: 'cl-esim', tag: '行前', title: '確認漫遊／eSIM 與手機交通卡加值', desc: '先在台灣綁好叫車 App 與海外高回饋信用卡。' },
    { id: 'cl-tickets', tag: '行前', title: '確認熱門餐廳訂位與對號列車車票', desc: '各自於信箱保存訂位確認信離線截圖。' },
    { id: 'cl-powerbank', tag: '出發', title: '檢查行動電源規格與託運限重', desc: '行動電源一律放隨身行李、不可託運，並遵守航空公司機上使用規範。' }
  ]
};
