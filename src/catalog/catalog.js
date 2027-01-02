const catalogue = [
  {
    "id": "egg",
    "number": "01",
    "productId": null,
    "entitlementId": null,
    "name": "流心咸鸭蛋",
    "standard": true,
    "free": true,
    "status": "released",
    "playable": true,
    "categoryId": "crispy",
    "seriesId": "food",
    "seriesName": "食物系列",
    "feelId": "molten",
    "feelName": "流心",
    "cover": "assets/egg-cover.webp",
    "texture": "脆皮",
    "feel": "蜡壳脆裂 · 流心揉沙",
    "guide": [
      [
        "touch",
        "按住捏爆",
        "按住蛋中央，压裂蜡壳。"
      ],
      [
        "crack",
        "点碎蜡片",
        "轻点剩余蜡片。"
      ],
      [
        "drag",
        "拖动揉匀",
        "来回揉匀蛋黄和蛋白。"
      ],
      [
        "stretch",
        "双指拉伸",
        "揉匀后，捏住两侧慢慢拉开。"
      ]
    ],
    "assets": {
      "player": "egg",
      "outputRate": 48000,
      "scripts": [
        "materials.js",
        "assets/foley.js",
        "assets/egg-foley.js",
        "src/toys/egg/engine-4b0342af8b86f1ec.js"
      ],
      "embedded": [
        "materials.js",
        "assets/foley.js",
        "assets/egg-foley.js"
      ],
      "loading": "正在加载材质和原声…",
      "pack": "assets/player-c52f9f19a89b169b.js",
      "webScripts": [
        "src/toys/egg/engine-9e5894e4112e6308.js"
      ],
      "webImages": [
        "assets/46e55a545467480c.webp",
        "assets/360c12a96b4834c7.webp"
      ]
    },
    "mixPreset": {}
  },
  {
    "id": "mandarin",
    "number": "02",
    "productId": null,
    "entitlementId": null,
    "name": "糖霜橘子",
    "standard": true,
    "free": true,
    "status": "released",
    "playable": true,
    "cover": "assets/mandarin-cover.webp",
    "texture": "脆皮",
    "feel": "脆糖爆汁 · 点碎糖片",
    "categoryId": "crispy",
    "seriesId": "fruit",
    "seriesName": "水果系列",
    "feelId": "molten",
    "feelName": "流心",
    "guide": [
      [
        "touch",
        "点破一瓣",
        "按住橘瓣，压破糖皮。"
      ],
      [
        "crack",
        "再压糖片",
        "点一下亮晶晶的糖片，再按一下小片，把它压成细屑。"
      ],
      [
        "drag",
        "揉碎果粒",
        "再按果粒挤出橘汁，来回揉，把糖屑揉进果泥。"
      ],
      [
        "openBag",
        "拆袋爆汁",
        "把果汁推到袋边，拆袋再捏一瓣。"
      ]
    ],
    "assets": {
      "player": "mandarin",
      "embedded": [],
      "scripts": [
        "src/toys/mandarin/engine-061cc1ec59794d9f.js"
      ],
      "loading": "正在准备糖霜橘子和声音…",
      "pack": "assets/player-fb3d87fa80f3ba99.js",
      "webScripts": [
        "src/toys/mandarin/engine-bae3d888900bc47a.js"
      ],
      "webImages": [
        "assets/46e55a545467480c.webp",
        "assets/fd3167288040ceb6.webp"
      ]
    }
  },
  {
    "id": "sweet-potato",
    "name": "焦糖红薯",
    "number": "03",
    "productId": null,
    "entitlementId": null,
    "standard": true,
    "free": true,
    "status": "released",
    "playable": true,
    "cover": "assets/sweet-potato-cover.webp",
    "texture": "脆皮",
    "feel": "焦糖脆裂 · 绵糯薯泥",
    "seriesId": "food",
    "seriesName": "食物系列",
    "categoryId": "crispy",
    "feelId": "molten",
    "feelName": "流心",
    "guide": [
      [
        "touch",
        "按裂糖壳",
        "按住红薯，挤出薯肉。"
      ],
      [
        "crack",
        "点碎焦糖",
        "轻点红薯两头。"
      ],
      [
        "drag",
        "揉成薯泥",
        "沿裂口来回推揉。"
      ],
      [
        "stretch",
        "双指拉伸",
        "拉开薯泥，松手回弹。"
      ]
    ],
    "assets": {
      "player": "sweet-potato",
      "outputRate": 48000,
      "embedded": [
        "materials.js",
        "assets/caramel-foley.js"
      ],
      "scripts": [
        "materials.js",
        "assets/caramel-foley.js",
        "src/toys/sweet-potato/engine-a1a4530ceaeedf96.js"
      ],
      "loading": "正在准备红薯和声音…",
      "pack": "assets/player-193b1ac6d789c06f.js",
      "webScripts": [
        "src/toys/sweet-potato/engine-bc0138311256975f.js"
      ],
      "webImages": [
        "assets/46e55a545467480c.webp",
        "assets/0387435315380102.webp"
      ]
    },
    "mixPreset": {}
  },
  {
    "id": "kiwi",
    "name": "爆汁猕猴桃",
    "number": "04",
    "productId": null,
    "entitlementId": null,
    "standard": true,
    "free": true,
    "status": "released",
    "playable": true,
    "cover": "assets/kiwi-cover.webp",
    "texture": "脆皮",
    "feel": "果皮脆裂 · 爆汁果浆",
    "categoryId": "crispy",
    "seriesId": "fruit",
    "seriesName": "水果系列",
    "feelId": "molten",
    "feelName": "流心",
    "guide": [
      [
        "touch",
        "按破果皮",
        "按住果皮，听到脆响后松手，看看指下的小裂口。"
      ],
      [
        "drag",
        "拔出果蒂",
        "捏住左下角的褐色果蒂，慢慢往斜下方拉，带出连着果芯的一团果肉。"
      ],
      [
        "crack",
        "推开果皮",
        "沿着裂口向外推，把翻起的果皮压进果肉里。"
      ],
      [
        "drag",
        "挤出果汁",
        "按着果肉往两边推，拆袋后看汁水从裂口流出来。"
      ],
      [
        "stretch",
        "揉匀果肉",
        "来回揉到果肉变软，再用两根手指拉开。"
      ]
    ],
    "assets": {
      "player": "kiwi",
      "outputRate": 48000,
      "embedded": [
        "materials.js"
      ],
      "scripts": [
        "materials.js",
        "src/toys/kiwi/engine-37c928c9032a825e.js"
      ],
      "loading": "正在准备猕猴桃和声音…",
      "pack": "assets/player-6bbae00f857cd549.js",
      "webScripts": [
        "src/toys/kiwi/engine-ff730702502bb22c.js"
      ],
      "webImages": [
        "assets/46e55a545467480c.webp",
        "assets/7f89ac9f04f49922.webp",
        "assets/319591a919316790.webp"
      ]
    },
    "mixPreset": {}
  },
  {
    "id": "basque",
    "name": "流心巴斯克",
    "number": "05",
    "productId": null,
    "entitlementId": null,
    "standard": true,
    "free": true,
    "status": "released",
    "playable": true,
    "packaging": "plate",
    "categoryId": "soft",
    "seriesId": "food",
    "seriesName": "食物系列",
    "feelId": "molten",
    "feelName": "流心",
    "cover": "assets/basque-cover.webp",
    "texture": "软心",
    "feel": "厚边芝士 · 绵软流心",
    "guide": [
      [
        "touch",
        "轻点软心",
        "轻点前端看回弹，连按同一处让芝士慢慢挤出来。拖开焦皮会更快塌下去。"
      ],
      [
        "drag",
        "转动视角",
        "在盘沿或空白处左右滑动旋转，上下滑动调整俯视角度。"
      ],
      [
        "stretch",
        "双指夹捏",
        "从两侧向内挤，反复揉碎厚边，把整块蛋糕揉成芝士泥。"
      ],
      [
        "drag",
        "自由推揉",
        "沿盘边挤压，撤盘让芝士泥慢慢摊开。双指拉出厚带，折回来揉，也可以拉远扯开。"
      ]
    ],
    "assets": {
      "player": "basque",
      "embedded": [],
      "scripts": [
        "src/toys/basque/engine-061d06799fb3b993.js"
      ],
      "loading": "正在准备巴斯克和陶盘…",
      "pack": "assets/player-bac7abd0b4ab8c5d.js",
      "webScripts": [
        "src/toys/basque/engine-cb239b1befc67bc2.js"
      ],
      "webImages": []
    },
    "mixPreset": {}
  },
  {
    "id": "watermelon",
    "name": "爆汁西瓜",
    "number": "06",
    "productId": null,
    "entitlementId": null,
    "standard": true,
    "free": true,
    "status": "released",
    "playable": true,
    "categoryId": "crispy",
    "seriesId": "fruit",
    "seriesName": "水果系列",
    "feelId": "molten",
    "feelName": "流心",
    "cover": "assets/watermelon-cover.webp",
    "texture": "脆皮",
    "feel": "瓜皮脆裂 · 绵沙粉瓤",
    "guide": [
      [
        "touch",
        "按裂瓜皮",
        "轻触瓜皮时保持安静。按住一会儿，听瓜皮从细裂到迸开的声音。"
      ],
      [
        "crack",
        "换个地方捏",
        "换到绿皮上再按，或用两指沿裂口向里挤出沙瓤。"
      ],
      [
        "drag",
        "揉出瓜汁",
        "沿着碎皮来回推揉。越揉越细，汁水会从粉瓤里渗出。"
      ],
      [
        "openBag",
        "解开袋结",
        "拆袋后能把瓜瓤推得更远。装回袋，接着揉。"
      ]
    ],
    "assets": {
      "player": "watermelon",
      "embedded": [],
      "scripts": [
        "src/toys/watermelon/engine-0a417c0280c47151.js"
      ],
      "loading": "正在准备西瓜和声音…",
      "pack": "assets/player-70ce3b6c6253744a.js",
      "webScripts": [
        "src/toys/watermelon/engine-8567651b55aadc1b.js"
      ],
      "webImages": [
        "assets/806630ce3d15ea77.webp",
        "assets/b855ac21488d607a.webp",
        "assets/2f2e5cc07c77258c.webp"
      ]
    },
    "mixPreset": {}
  },
  {
    "id": "frosted-strawberry",
    "name": "冰糖草莓",
    "number": "07",
    "productId": null,
    "entitlementId": null,
    "standard": true,
    "free": true,
    "status": "released",
    "playable": true,
    "categoryId": "crispy",
    "seriesId": "fruit",
    "seriesName": "水果系列",
    "feelId": "molten",
    "feelName": "流心",
    "resetLabel": "换一串",
    "soundCredit": "糖壳录音《eating Rock candy Navat 2》由 bogenseeberg 提供，取自 Freesound 638424，按 CC BY 4.0 剪辑、调速和混音。",
    "cover": "assets/frosted-strawberry-cover.webp",
    "texture": "脆皮",
    "feel": "冰糖脆裂 · 草莓果浆",
    "guide": [
      [
        "touch",
        "轻点裂糖壳",
        "隔着淀粉纸也能捏。轻点一下，再点裂口或按住，挤出草莓瓤。"
      ],
      [
        "openBag",
        "撕开淀粉纸",
        "沿纸面拖动，或点拆袋捏。已经捏开的果肉会保留。"
      ],
      [
        "drag",
        "揉细果瓤",
        "把果肉向四周推开，来回揉，让细纤维融进汁水。"
      ],
      [
        "crack",
        "捏断木签",
        "推开果肉，捏断露出的木签，再把木屑揉进果浆。"
      ]
    ],
    "assets": {
      "player": "frosted-strawberry",
      "embedded": [
        "assets/frosted-strawberry-foley.js"
      ],
      "scripts": [
        "assets/frosted-strawberry-foley.js",
        "src/toys/frosted-strawberry/engine-fdbc8297936ad2d6.js"
      ],
      "loading": "正在准备冰糖草莓和声音…",
      "pack": "assets/player-95bad4939f7999d2.js",
      "webScripts": [
        "src/toys/frosted-strawberry/engine-0d2ea68227724c38.js"
      ],
      "webImages": [
        "assets/8c559496fbb9e53d.png",
        "assets/07c734f31a5859ec.png"
      ]
    },
    "mixPreset": {}
  },
  {
    "id": "yuanbao",
    "name": "脆皮元宝",
    "number": "09",
    "productId": null,
    "entitlementId": null,
    "standard": true,
    "free": true,
    "status": "released",
    "playable": true,
    "categoryId": "crispy",
    "seriesId": "fortune",
    "seriesName": "招财系列",
    "feelId": "molten",
    "feelName": "流心",
    "cover": "assets/yuanbao-cover.webp",
    "texture": "脆皮",
    "feel": "金壳脆裂 · 金泥流心",
    "resetLabel": "换一锭",
    "guide": [
      [
        "touch",
        "捏裂金壳",
        "按住福印上方，等金泥涌出来。松开手，看它沿着元宝慢慢淌下。"
      ],
      [
        "crack",
        "换个地方捏",
        "沿着裂纹再按一按，挤出更多流心。"
      ],
      [
        "drag",
        "揉开金泥",
        "来回推揉，把金壳碎片和流心揉进细沙泥里。"
      ],
      [
        "openBag",
        "装袋捏",
        "装回袋子也能捏。沿着袋口横划，就能把袋子撕开。"
      ]
    ],
    "assets": {
      "player": "yuanbao",
      "embedded": [
        "assets/yuanbao-media.js"
      ],
      "scripts": [
        "assets/yuanbao-media.js",
        "src/toys/yuanbao/engine-6090ce489b643f55.js"
      ],
      "loading": "正在准备元宝和声音…",
      "pack": "assets/player-949bf8d948959797.js",
      "webScripts": [
        "src/toys/yuanbao/engine-4bf182e840d747ad.js"
      ],
      "webImages": [
        "assets/c61717d0ad36b2f0.webp",
        "assets/bae5bb8515be46ed.webp",
        "assets/5a5b416f084bd843.webp"
      ]
    }
  }
]
