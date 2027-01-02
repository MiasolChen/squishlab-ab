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

;
// A document owns at most one toy, even when it starts at the shelf.
// Classic scripts keep the source and the exported site usable over file:.
const LabPlayer = (() => {
  const factories = new Map()
  // The catalogue and every module it names must use the same release.
  // Inline listening builds and Node tests have no external script URL.
  const source = typeof document !== 'undefined' && document.currentScript?.src
  const revision = source ? new URL(source).search : ''

  // Some WebViews only grant activation on release. Never block a gesture
  // on a pending resume promise, or replay the contact on retry.
  // Each page has one toy. Reuse its activated output for short interface cues.
  let activeContext
  function resumeAudio(context) {
    if (context && context.state !== 'closed') activeContext = context
    if (!context || context.state === 'closed' || context.state === 'running') return
    try {
      return Promise.resolve(context.resume()).then(
        () => context.state === 'running', () => false)
    } catch { return false }
  }

  // Standalone previews may have no loading stage to prime the real output.
  let warmed = false
  function warmAudio() {
    const Audio = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
    if (warmed || !Audio) return
    warmed = true
    try { new Audio({latencyHint:'interactive'}).close().catch(() => {}) } catch {}
  }

  // Only adjust the backing store. Keep CSS geometry, hit tests and
  // simulation clocks independent of frame pressure.
  function renderBudget(enabled = navigator.maxTouchPoints > 0 && devicePixelRatio >= 2) {
    const scales = [1, .8, .64]
    let level = 0, slow = 0, fast = 0
    return {
      get scale() { return scales[level] },
      // Apply the cap before the adaptive scale so each step reduces pixels.
      density(dpr, ceiling = Infinity) {
        return scales[level] * Math.min(dpr, enabled ? 2 : Infinity, ceiling)
      },
      rest() {
        const changed = level !== 0
        level = slow = fast = 0
        return changed
      },
      sample(ms) {
        if (!enabled || ms < 4 || ms > 750) return false
        slow = ms > 25 ? slow + 1 : Math.max(0, slow - 2)
        fast = ms < 19 ? fast + 1 : Math.max(0, fast - 8)
        if (slow >= 8 && level < scales.length - 1) level++
        else if (fast >= 90 && level > 0) level--
        else return false
        slow = fast = 0
        return true
      }
    }
  }

  function register(id, create) {
    if (factories.has(id)) throw new Error('播放器重复注册 ' + id)
    factories.set(id, create)
  }

  // Both consumers see the same transition. Switching modes never resets a bag.
  function createModes({wrapped, bare}, {visual, audio}) {
    let unwrapped
    function setUnwrapped(value) {
      const next = Boolean(value)
      if (unwrapped === next) return
      const preset = next ? bare : wrapped
      unwrapped = next
      visual(preset.visual, next)
      audio(preset.audio, next)
    }
    setUnwrapped(false)
    return {setUnwrapped, get unwrapped() { return unwrapped }}
  }

  /**
   * A toy owns its state, animation, hit test and sound. down returns true only
   * for accepted contacts. Optional position(e) maps rotated canvases.
   * Cancel keeps progress, reset starts fresh in the current mode, dispose ends the session.
   * warmAudio: false when the toy already owns a context from mount.
   */
  function connect(toy, {canvas, initialMute = false, onContacts = () => {}, audioContext, onAudioPending}) {
    const events = new AbortController()
    const listen = (target, name, fn, options) => target.addEventListener(name, fn, {...options,signal: events.signal})
    const active = new Set()
    const position = toy.position || (event => {
      const rect = canvas.getBoundingClientRect()
      return {x:(event.clientX - rect.left) / rect.width, y:(event.clientY - rect.top) / rect.height}
    })
    // Keep the three-argument input contract for toys without force sensing.
    const pressure = e => toy.supportsPressure && e && e.pointerType !== 'mouse' && e.pressure > 0
      ? [Math.min(1, e.pressure)] : []
    const start = (id, {x, y}, e) => {
      if (active.has(id) || !toy.down(id, x, y, ...pressure(e))) return
      active.add(id)
      onContacts(active.size)
    }
    const end = (id, interrupted = false) => {
      if (!active.delete(id)) return
      if (interrupted) toy.up(id, true)
      else toy.up(id)
      onContacts(active.size)
    }
    function clear() {
      if (!active.size) return
      const ids = [...active]
      active.clear()
      for (const id of ids) {
        if (typeof id === 'number' && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
      }
      onContacts(0)
    }
    function cancel() {
      if (events.signal.aborted) return
      clear()
      toy.cancel()
    }
    let cue
    function stopCue() {
      cue?.disconnect()
      cue = null
    }
    function playCue(notes) {
      const ctx = activeContext
      if (quiet || events.signal.aborted || !ctx || ctx.state !== 'running' || document.hidden) return
      stopCue()
      cue = ctx.createGain()
      cue.connect(ctx.destination)
      const now = ctx.currentTime
      for (const [hz, delay, level, length] of notes) {
        const start = now + delay
        const tone = ctx.createOscillator()
        const envelope = ctx.createGain()
        tone.frequency.value = hz
        envelope.gain.setValueAtTime(0,start)
        envelope.gain.linearRampToValueAtTime(level,start+.006)
        envelope.gain.exponentialRampToValueAtTime(.00001,start+length)
        tone.connect(envelope).connect(cue)
        tone.start(start)
        tone.stop(start+length)
      }
    }
    listen(window,'pagehide',stopCue)
    listen(document,'visibilitychange',()=>{ if(document.hidden) stopCue() })
    function reset() {
      if (events.signal.aborted) return
      stopCue()
      clear()
      toy.reset()
    }
    function dispose() {
      if (events.signal.aborted) return
      events.abort()
      stopCue()
      clear()
      toy.dispose()
    }

    let quiet = initialMute
    const updateOutput = () => onAudioPending?.(!quiet && audioContext.state !== 'running')
    if (audioContext) {
      listen(audioContext, 'statechange', updateOutput)
      updateOutput()
    }
    const retryAudio = () => {
      if (!quiet && !document.hidden) toy.resumeAudio?.()
    }
    function setMuted(value) {
      quiet = value
      if (audioContext) updateOutput()
      if (quiet) stopCue()
      toy.setMuted(value)
      if (!value) {
        toy.prepareAudio?.()
        retryAudio()
      }
    }
    // Background events only resume an existing device.
    if (toy.resumeAudio) {
      // Try before hit testing or rendering. On touch devices pointerdown
      // and the native touch event can have different activation rules.
      for (const name of ['pointerdown','touchstart','keydown']) {
        listen(document, name, retryAudio, {capture:true,passive:true})
      }
      for (const name of ['pointerup','touchend','click','keyup']) listen(document, name, retryAudio)
      listen(window, 'pageshow', retryAudio)
      listen(document, 'visibilitychange', retryAudio)
      // Standalone previews that defer device creation until a gesture.
      listen(document, 'pointerdown', e => {
        if (toy.warmAudio !== false && !quiet && e.isTrusted &&
            e.target.closest?.('#help,#reset,#unwrap')) warmAudio()
      })
    }
    toy.setMuted(initialMute)
    // A layered renderer can seed its state and draw once at the final size.
    if (toy.initialize) toy.initialize()
    else toy.reset()
    toy.resize()
    listen(canvas, 'pointerdown', e => {
      if (e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      start(e.pointerId, position(e), e)
    })
    listen(canvas, 'pointermove', e => {
      if (!active.has(e.pointerId)) return
      const {x, y} = position(e)
      toy.move(e.pointerId, x, y, ...pressure(e))
    })
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      listen(canvas, name, e => end(e.pointerId, name !== 'pointerup'))
    }
    listen(canvas, 'keydown', e => {
      if (e.code !== 'Space' || e.repeat) return
      e.preventDefault()
      start('key', {x:.5, y:.5})
    })
    listen(canvas, 'keyup', e => { if (e.code === 'Space') end('key') })
    listen(canvas, 'blur', () => end('key'))
    listen(window, 'resize', () => toy.resize())
    listen(window, 'blur', cancel)
    listen(document, 'visibilitychange', () => { if (document.hidden) cancel() })
    listen(window, 'pagehide', e => e.persisted ? cancel() : dispose())
    return {...toy, initialMute, setMuted, cancel, reset, dispose, playCue}
  }

  function bindSound(initialMute, onMute) {
    const sound = document.getElementById('sound')
    const label = sound.querySelector('[data-sound-label]')
    let quiet = initialMute
    function showMute(value) {
      quiet = value
      sound.title = quiet ? '已静音，点击打开声音' : '静音'
      sound.setAttribute('aria-label', quiet ? '打开声音' : '静音')
      if (label) label.textContent = quiet ? '打开声音' : '声音已开'
      document.getElementById('waves').setAttribute('d', quiet ? 'M16 9l5 6m0-6l-5 6' : 'M16 9q3 3 0 6m3-9q6 6 0 12')
    }
    showMute(initialMute)
    sound.onclick = () => {
      const next = !quiet
      onMute(next)
      showMute(next)
    }
    sound.disabled = false
    return showMute
  }

  function bindButtons(player, {initialMute = false, onMute, onReset} = {}) {
    const reset = document.getElementById('reset')
    const showMute = bindSound(initialMute, quiet => {
      player.setMuted(quiet)
      onMute?.(quiet)
    })
    reset.onclick = () => {
      player.reset()
      player.animateReset?.()
      onReset?.()
    }
    reset.disabled = false
    return showMute
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.async = false // Concurrent fetch, ordered execution.
      script.src = /-[a-f0-9]{16}\.js$/.test(src) ? src : src + revision
      script.onload = resolve
      script.onerror = () => reject(new Error('素材加载失败 ' + src))
      document.body.append(script)
    })
  }

  // The source tree has one classic script per module. Bound concurrent
  // requests for simple local servers. Exported sites use one engine script.
  async function loadScripts(scripts, signal) {
    for (let i = 0; i < scripts.length; i += 3) {
      signal?.throwIfAborted()
      await Promise.all(scripts.slice(i, i + 3).map(loadScript))
    }
  }

  // Keep decoded images only until the selected toy uploads its textures.
  const images = new Map()
  function decodeImage(src) {
    if (images.has(src)) return images.get(src)
    const image = new Image()
    image.src = src
    return image.decode().then(() => image)
  }

  // Start the real output in the card click, before the first network await.
  // A direct link has no click. Accept a tap throughout download and decode.
  function startOutput({item, onAudioPending}, signal) {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    let context
    try {
      context = new Audio({latencyHint:'interactive',sampleRate:item.assets.outputRate})
    } catch { return } // The toy can still try its usual device fallback.
    const resume = () => { if (!document.hidden) resumeAudio(context) }
    const update = () => onAudioPending?.(context.state !== 'running')
    context.addEventListener('statechange', update, {signal})
    for (const name of ['touchstart','touchend','pointerdown','pointerup','click','keydown']) {
      document.addEventListener(name, resume, {capture:true,passive:true,signal})
    }
    resume()
    update()
    return context
  }

  // A running context can still be opening its output device. Wait for
  // rendered silence on the actual attack path, without consuming a take.
  async function primeAudio(toy, {signal, onPhase}, device) {
    onPhase('正在预热声音…')
    const output = toy.prepareAudio(device)
    if (!output) return false
    const {context, input, sampler} = output
    const duration = Math.min(.35, Math.max(.05, (context.outputLatency || 0) + (context.baseLatency || 0)))
    let silent
    try {
      silent = context.createConstantSource()
      silent.offset.value = 0
    } catch {
      // Older WebViews can still render a zero-filled PCM buffer.
      silent = context.createBufferSource()
      silent.buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate)
    }
    silent.connect(input)
    const rendered = await new Promise(resolve => {
      const abort = () => finish(false)
      // Navigation can lose the shelf gesture. Never wait for another tap
      // here: the toy resumes this same context on the first interaction.
      const blocked = setTimeout(() => {
        if (context.state !== 'running') finish(false)
      }, 350)
      const timeout = setTimeout(abort, 2000)
      function finish(ok) {
        clearTimeout(blocked)
        clearTimeout(timeout)
        signal?.removeEventListener('abort', abort)
        silent.onended = null
        silent.disconnect()
        resolve(ok)
      }
      signal?.addEventListener('abort', abort, {once:true})
      silent.onended = () => finish(true)
      silent.start()
      silent.stop(context.currentTime + duration)
      resumeAudio(context)
    })
    if (!rendered) return context.state === 'suspended' || context.state === 'interrupted'
    if (sampler) {
      onPhase('正在准备音效…')
      // A failed audio thread must leave the decoded native path usable.
      const timeout = setTimeout(sampler.dispose, 2000)
      signal?.addEventListener('abort', sampler.dispose, {once:true})
      await sampler.ready
      signal?.removeEventListener('abort', sampler.dispose)
      clearTimeout(timeout)
    }
    return true
  }

  async function load(options) {
    const {item, onPhase, signal} = options
    const {assets} = item
    const staged = assets.pack && /^https?:$/.test(location.protocol) &&
      !new URLSearchParams(location.hash.slice(1)).has('mix')
    const loading = new AbortController()
    let packs, device
    try {
      if (staged && options.preloadAudio && !options.initialMute && navigator.maxTouchPoints) {
        device = startOutput(options, loading.signal)
      }
      if (staged) {
        try {
          await loadScript(assets.pack)
          packs = webSounds
          signal?.throwIfAborted()
          signal?.addEventListener('abort', packs.dispose, {once:true})
          await packs.preload(pct => onPhase('正在加载声音  ' + pct + '%'))
          document.body.dataset.audio = 'complete'
        } catch (error) {
          packs?.dispose()
          signal?.throwIfAborted()
          if (!assets.webScripts) throw error
          packs = undefined
          document.body.dataset.audio = 'embedded'
          onPhase('正在加载内置原声…')
        }
      } else {
        onPhase(assets.loading || '正在加载原声…')
      }
      const scripts = packs ? assets.webScripts ?? assets.scripts.filter(name => !assets.embedded.includes(name)) : assets.scripts
      if (packs) {
        for (const src of assets.webImages ?? []) images.set(src, decodeImage(src))
      }
      await Promise.all([
        ...images.values(),
        loadScripts(scripts, signal)
      ])
      signal?.throwIfAborted()
      const create = factories.get(assets.player)
      if (!create) throw new Error('播放器未注册 ' + assets.player)
      onPhase('正在准备画面…')
      const toy = await create({...options, mix:item.mixPreset, packs, audioContext:device})
      images.clear()
      try {
        signal?.throwIfAborted()
        // Non-molten toys only use mono pools and have no layer bank.
        if (packs && !packs.hasLayers) {
          const dispose = toy.dispose
          toy.dispose = () => {packs.dispose();dispose()}
        }
        let {initialMute} = options
        if (options.preloadAudio && toy.prepareAudio) {
          toy.warmAudio = false
          if (!initialMute) initialMute = !await primeAudio(toy, options, device)
          signal?.throwIfAborted()
        }
        return connect(toy, {...options, initialMute, audioContext:device})
      } catch (error) {
        toy.dispose()
        throw error
      }
    } catch (error) {
      images.clear()
      packs?.dispose()
      if (device && device.state !== 'closed') device.close().catch(() => {})
      throw error
    } finally {
      loading.abort()
    }
  }
  return {decodeImage, renderBudget, resumeAudio, warmAudio, register, createModes, connect, bindSound, bindButtons, load}
})()
if (typeof module !== 'undefined') module.exports = LabPlayer

;
// Keep labels and ordering from the public catalogue. No engine or asset loads here.
function browseCatalogue(items, shop = false) {
  const available = items.filter(item => item.status === 'released' && item.playable)
  const feels = new Map(available.map(item => [item.feelId, item.feelName]))
  const series = new Map()
  for (const item of available) {
    const key = shop ? (item.free ? '免费体验' : '精选捏捏') : item.seriesId
    if (!series.has(key)) series.set(key, {name:shop ? key : item.seriesName, items:[]})
    series.get(key).items.push(item)
  }
  function groups(feelId = '') {
    return Array.from(series.values(), group => ({
      name: group.name,
      items: group.items.filter(item => !feelId || item.feelId === feelId)
    })).filter(group => group.items.length)
  }
  return {feels, groups}
}
if (typeof module !== 'undefined') module.exports = browseCatalogue

;
const shelfRevision = new URL(document.currentScript.src).search
function freeToyHref(id) {
  const query = '?toy=' + encodeURIComponent(id)
  return location.protocol === 'file:' ? query : query + shelfRevision.replace('?', '&')
}

function mountHome({feels, groups}) {
  document.body.classList.add('home')
  document.body.insertAdjacentHTML('afterbegin', `
    <div class="library">
      <header class="mast">
        <h1 class="brand"><img src="${LabUI.mark}" alt="">财神捏金铺</h1>
        <button id="sound" disabled>${LabUI.icon('sound')}<span data-sound-label></span></button>
      </header>
      <main class="browse">
        <div class="heading">
          <div class="filters" role="group" aria-label="按手感筛选"></div>
        </div>
        <div class="results" aria-live="polite"></div>
      </main>
    </div>`)
  const filters = document.querySelector('.filters')
  const results = document.querySelector('.results')
  let active = ''
  function card(item) {
    const link = document.createElement('a')
    link.className = 'toy'
    link.dataset.id = item.id
    const img = document.createElement('img')
    img.alt = ''
    const name = document.createElement('h3')
    name.textContent = item.name
    const art = document.createElement('div')
    art.className = 'cover'
    art.append(img)
    link.append(art, name)
    if (item.free) {
      link.href = freeToyHref(item.id)
      img.src = item.cover + shelfRevision
      link.setAttribute('aria-label', item.name + '，免费玩，无需登录')
    } else {
      link.classList.add('restricted')
      img.src = '/api/cover/' + encodeURIComponent(item.id)
      const choices = item.flavors?.length > 1
      if (choices) {
        // Two representative covers fit the card. The chooser lists every variant.
        const other = img.cloneNode()
        other.src = '/api/cover/' + encodeURIComponent(item.flavors[1].id)
        art.append(other)
      }
      const action = document.createElement('span')
      if (item.kind) {
        const badge = document.createElement('small')
        badge.textContent = item.kind
        link.append(badge)
      }
      const skins = item.category==='SPECIAL'
      const detail = choices ? item.flavors.length+(skins?' 种外观':' 个口味') : item.flavors?.[0].name
      const label = item.baseOnly ? '旧版单款' : detail
      const verb = item.owned ? (choices ? (skins?'选外观':'选口味') : '捏一捏') : '兑换解锁'
      action.textContent = [label,verb].filter(Boolean).join(' · ')
      link.append(action)
      if (choices || (!item.owned && item.flavors?.length)) {
        link.href = '#flavors'
        link.onclick = e => { e.preventDefault(); item.choose() }
      } else if (item.owned) link.href = '/api/play/' + encodeURIComponent(item.id) + '/'
      else {
        link.href = '#redeem'
        link.onclick = e => { e.preventDefault(); item.unlock() }
      }
    }
    return link
  }
  function select(id) {
    active = id
    for (const button of filters.children)
      button.setAttribute('aria-pressed', String(button.value === id))
    results.replaceChildren(...groups(id).map(group => {
      const section = document.createElement('section')
      const title = document.createElement('h2')
      title.textContent = group.name.replace(/系列$/, '') || group.name
      section.append(title, ...group.items.map(card))
      return section
    }))
  }
  function rebuild() {
    filters.replaceChildren()
    for (const [id, name] of [['','全部'], ...feels]) {
      const button = document.createElement('button')
      button.textContent = name
      button.value = id
      button.onclick = () => select(id)
      filters.append(button)
    }
    select(feels.has(active) ? active : '')
  }
  rebuild()
  return items => {
    const view = browseCatalogue([...catalogue,...items],true)
    feels = view.feels
    groups = view.groups
    rebuild()
  }
}

;
async function accountRequest(path, payload) {
  const response = await fetch('/api/' + path, {
    method: payload ? 'POST' : 'GET',
    headers:{'Content-Type':'application/json','X-SquishLab':'1'},
    body:payload && JSON.stringify(payload), cache:'no-store', signal:AbortSignal.timeout(10000)
  }).catch(() => null)
  if (!response) throw new Error('连接失败，请稍后再试')
  const data = await response.json().catch(()=>null)
  if (!response.ok || !data) throw new Error(data?.error || '服务暂时不可用')
  return data
}

function mountAccount(updateShelf, requestedToy) {
  const {icon} = LabUI
  const button = document.createElement('button')
  button.className = 'my-account'
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>我的'
  document.querySelector('.mast').append(button)
  const dialog = document.createElement('dialog')
  dialog.className = 'account'
  dialog.setAttribute('aria-labelledby','account-title')
  document.body.append(dialog)
  const sessions = window.BroadcastChannel && new BroadcastChannel('squishlab-session')
  if (sessions) sessions.onmessage = () => location.reload()
  let state
  const free = `<a class="try-free" href="${freeToyHref('egg')}">先免费玩 →</a>`
  const account = '<label>账号<input name="account" placeholder="邮箱或中国大陆手机号" autocomplete="username" maxlength="254" required></label>'
  function password(create) {
    return `<label>${create?'设置新密码':'密码'}<input name="password" type="password" maxlength="128" ${create?'minlength="10" placeholder="至少 10 位"':''} autocomplete="${create?'new':'current'}-password" required></label>`
  }

  function render(title,content) {
    dialog.innerHTML = `<div class="guide-head"><h2 id="account-title">${title}</h2>
      <button class="round" aria-label="关闭">${icon('close')}</button></div>
      <div class="account-body">${content}<p role="alert"></p></div>`
    dialog.querySelector('.round').onclick = () => dialog.close()
    if (!dialog.open) dialog.showModal()
  }
  dialog.onclose = () => dialog.replaceChildren()
  function action(name,fn) {
    const el = dialog.querySelector('[data-action="'+name+'"]')
    if (el) el.onclick = fn
  }
  function form(title,fields,label,mode,extra='') {
    render(title,`<form>${fields}<button class="primary">${label}</button></form>${extra}${free}`)
    const recipient = state.user?.id
    const el = dialog.querySelector('form')
    const error = dialog.querySelector('[role=alert]')
    el.onsubmit = async event => {
      event.preventDefault()
      const submit = el.querySelector('button')
      if (submit.disabled) return
      submit.disabled = true
      error.textContent = ''
      try {
        const data = Object.fromEntries(new FormData(el))
        if (mode === 'redeem') data.expectedUserId = recipient
        const result = await accountRequest(mode,data)
        sessions?.postMessage('refresh')
        if (mode === 'reset') return login('密码已更新，请重新登录')
        await refresh()
        refreshLuck()
        if (dialog.open && location.hash==='#luck') dialog.close()
        else if (dialog.open) profile(result.added)
      } catch (e) { error.textContent = e.message }
      finally { submit.disabled = false }
    }
  }
  const code = '<label>兑换码<input name="code" placeholder="粘贴店铺兑换码" maxlength="80" autocomplete="off" required></label>'
  function redeem() {
    if (state.user) {
      form('兑换捏捏','<p class="recipient"></p>'+code,'确认兑换','redeem','<button data-action="back">返回</button>')
      dialog.querySelector('.recipient').textContent = '将绑定至 '+state.user.loginName
      action('back',()=>profile())
    } else {
      form('首次兑换捏捏',code+account+password(true),
        '注册并解锁','activate','<button data-action="login">登录后兑换</button>')
      action('login',()=>login())
    }
  }
  function login(note='') {
    form('登录账号','<p>'+note+'</p>'+account+password(false),'登录','login',
      (state.toys.length ? '<button data-action="new">首次兑换捏捏</button>' : '')+
      '<button data-action="register">免费注册</button>'+
      '<button data-action="forgot">忘记密码？</button>')
    action('new',redeem)
    action('register',()=>{
      form('免费注册',account+password(true),'注册并登录','register','<button data-action="login">返回登录</button>')
      action('login',()=>login())
    })
    action('forgot',() => {
      form('重置密码','<p>联系小红书店铺客服核实购买记录，获取一次性凭证。</p><label>重置凭证<input required name="token" autocomplete="off"></label>'+password(true),
        '更新密码','reset','<button data-action="login">返回登录</button>')
      action('login',()=>login())
    })
  }
  function canPlay(toy,id) {
    return state.owned.includes(toy.id) && (!toy.baseOnly || id===toy.id)
  }
  function choose(toy) {
    const skins = toy.category==='SPECIAL'
    const owned = state.owned.includes(toy.id)
    const complete = owned && !toy.baseOnly
    const unlock = skins ? '兑换解锁作品' : '兑换解锁整套'
    const title = skins ? '选择外观' : '选择口味'
    render(complete ? title : toy.name,
      '<p class="flavor-note"></p><div class="flavors"></div>'+
      (complete ? '' : '<button class="primary" data-action="unlock">'+unlock+'</button>'))
    const note = complete ? toy.name+' · '+(skins?'所有外观均可使用':'任选一款捏一捏')
      : toy.baseOnly ? '旧版权益可玩原有单款。兑换整套后可玩本系列全部口味。'
      : skins ? '一次兑换，含原版与本作品后续附赠外观。'
      : '一次兑换，含本系列全部口味及后续新增常规口味。'
    dialog.querySelector('.flavor-note').textContent = note
    for (const flavor of toy.flavors) {
      const playable = canPlay(toy,flavor.id)
      const row = document.createElement(playable ? 'a' : 'div')
      if (playable) row.href = '/api/play/'+encodeURIComponent(flavor.id)+'/'
      const image = document.createElement('img')
      image.src = '/api/cover/'+encodeURIComponent(flavor.id)
      image.alt = ''
      row.append(image,flavor.name)
      if (owned && !playable) {
        const locked = document.createElement('small')
        locked.textContent = '整套解锁'
        row.append(locked)
      }
      dialog.querySelector('.flavors').append(row)
    }
    action('unlock',redeem)
  }
  function profile(added) {
    if (!state.user) return login()
    render('我的捏捏','<p class="identity"></p><div class="owned"></div><button data-action="logout">退出登录</button>')
    if (state.user.unlimited) {
      dialog.querySelector('.identity').insertAdjacentHTML('afterend',
        '<p class="pass">永久畅玩已开通<br>含当前和未来的标准款、特殊款、常规口味及附赠外观。好运藏品需单独收集。</p>')
    }
    dialog.querySelector('.identity').textContent = (added === 'unlimited' ? '兑换成功 · ' : added ? '成功解锁 '+added+' 款 · ' : '')+state.user.loginName
    if (state.toys.length && !state.user.unlimited) {
      dialog.querySelector('.owned').insertAdjacentHTML('afterend','<button data-action="redeem">兑换新捏捏</button>')
      action('redeem',redeem)
    }
    const toys = [...catalogue.filter(t=>t.free && t.playable && t.status==='released'),
      ...state.toys.filter(t=>state.owned.includes(t.id))]
    for (const toy of toys) {
      const link = document.createElement('a')
      link.href = toy.free ? freeToyHref(toy.id) : '/api/play/'+encodeURIComponent(toy.id)+'/'
      if (toy.flavors?.length > 1) {
        link.href = '#flavors'
        link.onclick = event => { event.preventDefault(); choose(toy) }
      }
      link.textContent = toy.name
      const tag = document.createElement('small')
      tag.textContent = toy.free ? '免费玩 ›' : toy.baseOnly ? '旧版单款 ›'
        : toy.flavors?.length>1 ? (toy.category==='SPECIAL'?'选外观 ›':'选口味 ›') : '已拥有 ›'
      link.append(tag)
      dialog.querySelector('.owned').append(link)
    }
    action('logout',async () => {
      try { await accountRequest('logout',{}); sessions?.postMessage('refresh'); location.reload() }
      catch(e) { dialog.querySelector('[role=alert]').textContent = e.message }
    })
  }
  let revision = 0
  async function refresh() {
    const id = ++revision
    const latest = await accountRequest('me')
    if (id !== revision) return
    state = latest
    updateShelf(state.toys.map(toy=>({...toy,status:'released',playable:true,
      owned:state.owned.includes(toy.id),unlock:redeem,choose:()=>choose(toy)})))
  }
  refresh().then(()=>{
    const item = state.toys.find(toy=>toy.id===requestedToy || toy.flavors?.some(f=>f.id===requestedToy))
    if (!item) return
    if (canPlay(item,requestedToy)) location.replace('/api/play/'+encodeURIComponent(requestedToy)+'/')
    else if (item.flavors?.length) choose(item)
    else redeem()
  }).catch(()=>updateShelf([]))
  button.onclick = async () => {
    button.disabled = true
    try { await refresh(); profile() }
    catch { render('暂时无法连接账号',free) }
    finally { button.disabled = false }
  }
  const refreshLuck = mountLuck({login:()=>button.click(),render,dialog})
  window.addEventListener('pageshow',e=>{ if(e.persisted) location.reload() })
}

;
// Service-only view. All prices, balances and ownership come from the same snapshot.
function mountLuck({login,render,dialog}) {
  const shop = document.querySelector('.browse')
  const heading = shop.querySelector('.heading')
  const shopTitle = document.title
  shop.before(heading)
  heading.insertAdjacentHTML('afterbegin',`
    <div class="shop-tabs" role="group" aria-label="浏览">
      <a href="#shop">挑选捏捏</a><a href="#luck">好运藏品馆</a>
    </div>`)
  const shelf = document.createElement('main')
  shelf.className = 'luck'
  shop.after(shelf)
  let version = 0
  function confirm(item, account, price) {
    render('兑换藏品','<p class="confirm-item"></p><button class="primary">确认兑换</button>')
    dialog.querySelector('.confirm-item').textContent = '用 '+price+' 金豆兑换「'+item.name+'」？兑换后还剩 '+(account.beans-price)+' 金豆。'
    const submit = dialog.querySelector('.primary')
    const error = dialog.querySelector('[role=alert]')
    submit.onclick = async () => {
      if (submit.disabled) return
      submit.disabled = true
      try {
        await accountRequest('discovery',{action:'exchange',id:item.id,expectedUserId:account.id})
        if (submit.isConnected) dialog.close()
      } catch(e) { error.textContent = e.message }
      refresh()
    }
  }
  async function refresh() {
    const current = ++version
    const active = location.hash==='#luck'
    shop.hidden = heading.querySelector('.filters').hidden = active
    shelf.hidden = !active
    for (const link of heading.querySelectorAll('a'))
      link.setAttribute('aria-current',String((link.hash==='#luck')===active))
    document.title = active ? '好运藏品馆 · ' + shopTitle : shopTitle
    if (!active) return
    shelf.textContent = '正在打开藏品馆…'
    let data
    try { data = await accountRequest('collection') }
    catch {
      if (current!==version) return
      shelf.innerHTML = '<p>暂时无法打开藏品馆</p><button class="primary">重新加载</button>'
      shelf.querySelector('button').onclick = refresh
      return
    }
    if (current!==version) return
    const {rules,account,items} = data
    const owned = new Set(account?.entitlements.map(e=>e.toyId))
    shelf.innerHTML = `<div class="purse">
      <div><small>我的金豆</small><strong><i aria-hidden="true"></i>${account?.beans ?? '—'}</strong></div>
      <div><small>已收藏</small><strong>${owned.size} / ${items.length}</strong></div>
    </div>
    <div class="luck-grid"></div>`
    if (!account) {
      const sign = document.createElement('button')
      sign.className = 'sign'
      sign.textContent = '登录后可攒金豆、收集藏品  ›'
      sign.onclick = login
      shelf.querySelector('.purse').after(sign)
    }
    if (!items.length) {
      shelf.insertAdjacentHTML('beforeend','<div class="empty-luck"><b>暂无在架藏品</b><p>现在捏捏不会掉落奖励。</p><a href="#shop">回捏捏铺 ›</a></div>')
      return
    }
    if (account) {
      const progress = document.createElement('section')
      progress.className = 'luck-progress'
      if (owned.size===items.length) {
        progress.textContent = '已集齐，重复发现可得 '+rules.duplicate+' 金豆'
      } else {
        const remaining = rules.collectibleEvery-account.missedBags
        const reward = Math.min(remaining,rules.rewardEvery-account.emptyBags)
        progress.innerHTML = `<strong>最多再捏 ${remaining} 袋，必得一件藏品</strong>
          <div aria-hidden="true">${Array.from({length:rules.collectibleEvery},(_,i)=>
            i<account.missedBags?'<i class="lit"></i>':'<i></i>').join('')}</div>
          <small>${reward===1?'下一袋必有奖励':'最多再捏 '+reward+' 袋，必有奖励'} · 每袋都可能提前发现</small>`
      }
      shelf.querySelector('.purse').after(progress)
    }
    for (const item of items) {
      const mine = owned.has(item.id)
      const card = document.createElement(mine?'a':'button')
      const image = document.createElement('img')
      image.src = '/api/cover/'+encodeURIComponent(item.id)
      image.alt = ''
      const tag = document.createElement('small')
      tag.textContent = mine?'已收藏 · 捏一捏 ›':rules.price+' 金豆兑换'
      if (mine) card.href = '/api/play/'+encodeURIComponent(item.id)+'/'
      else if (!account) card.onclick = login
      else if (account.beans<rules.price) {
        tag.textContent = rules.price+' 金豆 · 还差 '+(rules.price-account.beans)
        card.disabled = true
      } else card.onclick = ()=>confirm(item,account,rules.price)
      card.append(image,item.name,tag)
      shelf.querySelector('.luck-grid').append(card)
    }
    shelf.insertAdjacentHTML('beforeend',`<details><summary>怎么发现藏品？</summary>
      <p>登录后，每袋首次捏破结算一次。基础概率为金豆 ${rules.beanChance}%（${rules.beans} 豆）、藏品 ${rules.chance}%、无奖励 ${100-rules.chance-rules.beanChance}%。免费与付费款相同，藏品本身不掉落奖励。</p>
      <p>连续 ${rules.rewardEvery-1} 袋无奖励，下一袋有 ${rules.chance}% 机会发现藏品，其余获得 ${rules.beans} 金豆。连续 ${rules.collectibleEvery-1} 袋未发现藏品，下一袋必得藏品。两项同时触发时优先给藏品。</p>
      <p>首次发现和藏品保底优先从未拥有的在架藏品中等概率选取，其他发现从全部在架藏品中等概率选取。重复发现转为 ${rules.duplicate} 金豆，同样重置两项进度。</p>
      <p>进度跟随账号，跨款式、设备和日期累计。换包装不重复结算。用 ${rules.price} 金豆自选一件不会改变保底和首次发现保护。</p></details>`)
  }
  window.addEventListener('hashchange',refresh)
  window.addEventListener('online',refresh)
  refresh()
  return refresh
}

// Queue only account requests. Rendering, sound and reset never await the network.
function trackDiscovery(id) {
  let turn = 0, opened = false, label
  const request = (action,token)=>accountRequest('discovery',{id,action,token})
  const read = ()=>request('state').catch(()=>null)
  let pending = read()
  function reload() { pending = pending.then(read) }
  function clear() { turn++; label?.remove() }
  window.addEventListener('online',reload)
  window.addEventListener('pagehide',clear)
  window.addEventListener('pageshow',e=>{ if (e.persisted) reload() })
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) clear() })
  function position() {
    if (!label?.isConnected) return
    const stage = document.querySelector('.stage').getBoundingClientRect()
    const bar = document.querySelector('.bar').getBoundingClientRect()
    // Landscape has no gap above the toy. Use the space below the left-hand title.
    const side = getComputedStyle(document.querySelector('main')).display==='grid'
    label.classList.toggle('side',side)
    if (side) {
      const title = document.querySelector('.title').getBoundingClientRect()
      label.style.left = (bar.left+stage.left)/2+'px'
      label.style.maxWidth = stage.left-bar.left-6+'px'
      label.style.top = (title.bottom+innerHeight)/2+'px'
    } else {
      label.style.left = '50%'
      label.style.maxWidth = '90vw'
      label.style.top = (bar.bottom+stage.top)/2+'px'
    }
  }
  window.addEventListener('resize',position)
  function show(result,playCue) {
    if (!result?.beans && !result?.name) return
    const el = document.createElement('output')
    const kind = !result.name ? 'beans' : result.beans ? 'duplicate' : 'new'
    const duration = {beans:800,new:2000,duplicate:1500}[kind]
    el.className = 'found '+kind
    el.style.setProperty('--duration',duration+'ms')
    if (kind==='beans') {
      el.setAttribute('aria-label','金豆 +'+result.beans)
      el.innerHTML = '<i aria-hidden="true"></i>'
      el.append('+'+result.beans)
    } else {
      const image = document.createElement('img')
      image.alt = ''
      image.onerror = ()=>{ image.hidden=true }
      image.src = '/api/cover/'+encodeURIComponent(result.id)
      const text = document.createElement('span')
      text.textContent = (kind==='new'?'发现新藏品 · ':'已拥有')+result.name
      if (kind==='duplicate') {
        const beans = document.createElement('strong')
        beans.textContent = '转为金豆 +'+result.beans
        text.append(beans)
      }
      el.append(image,text)
    }
    document.body.append(el)
    label = el
    position()
    setTimeout(()=>{ el.remove(); if(label===el) label=null },duration)
    // Hz, onset, peak, decay. Leave the first crack in front of the bell.
    const notes = [[1046.5,.18,.024,.36],[2104,.18,.005,.17]]
    if (kind==='new') notes.push([1568,.29,.019,.42],[3139,.29,.003,.18])
    playCue?.(notes)
  }
  return {
    open(playCue) {
      if (opened) return
      opened = true
      const current = turn
      pending = pending.then(async bag=>{
        if (!bag?.token || bag.settled) return bag
        const {result} = await request('open',bag.token)
        if (turn===current && !document.hidden) show(result,playCue)
        return {...bag,settled:true}
      }).catch(read)
    },
    next() {
      clear()
      opened = false
      pending = pending.then(bag=>bag?.token ? request('next',bag.token) : read()).catch(read)
    }
  }
}

;
window.LabUI = (() => {
  // Use the entry page's versioned mark, including embedded SVGs in offline previews.
  const mark = document.querySelector('link[rel="icon"]')?.href || 'assets/mark.svg'
  const icons = {
    sound: '<path d="M3 9h4l5-5v16l-5-5H3Z"/><path id="waves" d="M16 9q3 3 0 6m3-9q6 6 0 12"/>',
    reset: '<path d="M4 10a8.2 8.2 0 1 1 1 7M4 4v6h6"/>',
    plate: '<ellipse cx="12" cy="11" rx="10" ry="5"/><path d="M2 11q1 8 10 8t10-8M7 11q5 4 10 0"/>',
    openBag: '<path d="M4 9v12h16V9M3 9h4m3 0h4m3 0h4M4 5l16-3M8 14q4 5 8 0"/>',
    wrap: '<path d="M4 9v12h16V9M3 9h4m10 0h4M12 2v12m-4-4 4 4 4-4M8 18h8"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2.2c-1.2 1-2 1.1-2 2.6M12 17v.1"/>',
    crack: '<path d="M2 11 6 5l5-2-2 8 3 2-5 7-4-4ZM16 8l3-2 3 7-2 6-8 2 5-8-3-1ZM18 2l-1 1m4 1 1-1"/>',
    drag: '<path d="m7 4-4 4 4 4m10 0 4 4-4 4M4 8h12a4 4 0 0 1 4 4M20 16H8a4 4 0 0 1-4-4"/>',
    stretch: '<path d="M6 3H3v4m0-4 4 4m11 14h3v-4m0 4-4-4M7 17c-2-2 1-4 3-6s4-7 7-4 0 5-3 7-4 6-7 3Z"/>',
    close: '<path d="m5 5 14 14M5 19 19 5"/>',
    arrow: '<path d="m9 6 6 6-6 6"/>',
    touch: '<path d="M6 10a6 6 0 1 1 11-3M10 14V8a1.7 1.7 0 1 1 3.4 0v3l5.5 1.5q2 .6 1.5 3L19 21H9l-5-6a1.7 1.7 0 0 1 2.4-2.4L10 15Z"/>'
  }
  function icon(key) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>`
  }
  const byId = id => document.getElementById(id)

  function instructions(item) {
    const steps = item.guide || [['touch','按住捏捏','按住后拖动手指，揉捏不同位置。']]
    return steps.map(([symbol,title,text]) =>
      `<li>${icon(symbol)}<div><strong>${title}</strong><p>${text}</p></div></li>`).join('')
  }

  function mountStage({current, onGuide, showHome}) {
    const plate = current.packaging === 'plate'
    const resetLabel = current.resetLabel || (plate ? '换一块' : '换一袋')
    document.title = `${current.name} · 财神捏金铺`
    document.body.dataset.style = current.id
    document.body.insertAdjacentHTML('afterbegin', `
      <header class="bar">
        ${showHome
          ? `<a class="back-home" href="${document.body.hasAttribute('data-private') ? '/' : location.protocol === 'file:' ? 'index.html' : './'}">${icon('arrow')}捏捏铺</a>`
          : `<div class="brand"><img src="${mark}" alt=""><img class="wordmark" src="assets/wordmark.svg" alt="SquishLab"></div>`}
        <button id="audio-pending" hidden>轻点预热声音</button>
        <div class="tools">
          <button class="round" id="help" aria-label="玩法说明" aria-haspopup="dialog" title="玩法说明">${icon('help')}</button>
          <button class="round" id="sound" disabled aria-label="静音">${icon('sound')}</button>
        </div>
      </header>
      <main>
        <div class="title"><h1>${current.name}</h1></div>
        <div class="stage">
          <span id="tip" hidden></span>
          <canvas tabindex="0" aria-label="按住揉捏${current.name}，也可按住空格键" aria-describedby="tip"></canvas>
          <div id="loading" role="status">
            <img src="${mark}" alt="" width="70" height="66">
            <p id="phase">加载中…</p>
          </div>
          <div id="failure" hidden role="alert">
            <strong>加载失败</strong><p id="error"></p>
            <button id="retry" class="primary">${icon('reset')}重新加载</button>
          </div>
        </div>
        <footer>
          ${current.assets?.pack ? '<button id="retry-sound" hidden>重试加载音效</button>' : ''}
          <nav aria-label="捏捏操作">
            <button id="unwrap" disabled aria-pressed="false">${plate ? icon('plate')+'撤盘捏' : icon('openBag')+'拆袋捏'}</button>
            <button id="reset" disabled>${icon('reset')}${resetLabel}</button>
          </nav>
        </footer>
      </main>
      <dialog id="guide" aria-labelledby="guide-title">
        <div class="guide-head">
          <h2 id="guide-title">${current.name}玩法</h2>
          <button class="round" id="close-guide" aria-label="关闭玩法说明">${icon('close')}</button>
        </div>
        <div class="instructions">
          <div id="bag-guide">${plate ? icon('plate')+'<div><strong>撤盘与装盘</strong><p>切换保留形变，换一块重玩。</p>' :
            icon('openBag')+'<div><strong>拆装袋</strong><p>拆装保留进度，'+(current.resetLabel || '换袋')+'重玩。</p>'}</div></div>
          <ol>${instructions(current)}</ol>
          ${current.soundCredit ? `<p>${current.soundCredit}</p>` : ''}
        </div>
      </dialog>
    `)

    const canvas = document.querySelector('canvas')
    // Gestures use pointer events. A late touchend can synthesize a click on
    // the help dialog covering the finger that started on the canvas.
    canvas.addEventListener('touchend', event => {
      if (event.cancelable) event.preventDefault()
    }, {passive:false})
    const sound = byId('sound'), reset = byId('reset'), unwrap = byId('unwrap')

    const guide = byId('guide')
    byId('help').onclick = () => {
      onGuide()
      guide.showModal()
      guide.querySelector('.instructions').scrollTop = 0
    }
    byId('close-guide').onclick = () => guide.close()
    // A finger lifted after opening help must not dismiss it.
    let backdropPress = false
    guide.onpointerdown = e => { backdropPress = e.target === guide }
    guide.addEventListener('click', e => {
      if (e.target !== guide || !backdropPress) return
      backdropPress = false
      const rect = guide.getBoundingClientRect()
      if (e.clientY < rect.top || e.clientY > rect.bottom ||
          e.clientX < rect.left || e.clientX > rect.right) guide.close()
    })

    function bindSkins(player) {
      if (!player.skins?.length) return
      const title = document.querySelector('.title')
      const group = document.createElement('div')
      group.className = 'skins'
      group.setAttribute('role', 'group')
      group.setAttribute('aria-label', '切换皮肤')
      const initial = new URLSearchParams(location.search).get('skin')
      function choose(skin) {
        player.setSkin(skin.id)
        title.querySelector('h1').textContent = skin.name
        byId('guide-title').textContent = skin.name + '玩法'
        byId('guide').querySelector('ol').innerHTML = instructions(skin.guide ? skin : current)
        canvas.setAttribute('aria-label', `按住揉捏${skin.name}，也可按住空格键`)
        document.title = `${skin.name} · 财神捏金铺`
        for (const button of group.children)
          button.setAttribute('aria-pressed', String(button.id === 'skin-' + skin.id))
      }
      for (const skin of player.skins) {
        const button = document.createElement('button')
        button.id = 'skin-' + skin.id
        button.textContent = skin.label
        button.onclick = () => {
          if (button.getAttribute('aria-pressed') === 'true') return
          player.cancel()
          choose(skin)
        }
        group.append(button)
      }
      title.append(group)
      choose(player.skins.find(s => s.id === initial) || player.skins[0])
      player.resize()
    }
    return {canvas, sound, reset, unwrap, bindSkins}
  }

  return {byId, icon, mark, mountStage}
})()

;
// Only catalogue entries can launch from the public home page.
const SquishLab = (() => {
  const muteKey = 'squishlab.muted'
  function readMute() {
    try {
      const saved = localStorage.getItem(muteKey)
      if (saved !== null) return saved === '1'
    } catch {}
    try { return sessionStorage.getItem(muteKey) === '1' } catch { return false }
  }
  function saveMute(quiet) {
    const value = quiet ? '1' : '0'
    try { localStorage.setItem(muteKey, value) }
    catch { try { sessionStorage.setItem(muteKey, value) } catch {} }
  }
  function bindHomeSound() {
    const showMute = LabPlayer.bindSound(readMute(), saveMute)
    const events = new AbortController()
    const {signal} = events
    window.addEventListener('pageshow', () => showMute(readMute()), {signal})
    window.addEventListener('storage', event => {
      if (event.key === muteKey || event.key === null) showMute(readMute())
    }, {signal})
    return () => events.abort()
  }

  function start({item, onReady, showHome = false, preloadAudio = false, discovery}) {
    const lifetime = new AbortController()
    const {byId, icon, mountStage} = LabUI
    let player
    let preferredMute = readMute()
    const {canvas, sound, reset, unwrap, bindSkins} = mountStage({
      current: item, showHome, onGuide: () => player?.cancel()
    })
    const showMode = bare => {
      unwrap.setAttribute('aria-pressed', String(bare))
      unwrap.innerHTML = item.packaging === 'plate' ? icon('plate') + (bare ? '装回盘' : '撤盘捏')
        : bare ? icon('wrap') + '装回袋' : icon('openBag') + '拆袋捏'
    }
    function fail(message) {
      lifetime.abort()
      player?.dispose()
      byId('loading').hidden = true
      byId('audio-pending').hidden = true
      byId('failure').hidden = false
      byId('error').textContent = message
      canvas.hidden = true
      unwrap.disabled = sound.disabled = reset.disabled = true
      document.body.classList.remove('ready')
    }
    byId('retry').onclick = () => location.reload()
    window.addEventListener('pagehide', e => { if (!e.persisted) lifetime.abort() })
    canvas.addEventListener('webglcontextlost', () => fail('画面已中断，请重新加载捏捏。'))

    LabPlayer.load({
      item, canvas, initialMute: preferredMute, signal:lifetime.signal,
      onPouchChange: showMode,
      preloadAudio,
      tip: text => { byId('tip').textContent = text },
      onContacts: count => canvas.dispatchEvent(new CustomEvent('contacts', {detail:count})),
      onPhase: text => { byId('phase').textContent = text },
      onAudioPending: pending => { byId('audio-pending').hidden = !pending },
      onBurst: () => {
        document.body.classList.add('burst')
        discovery?.open(notes => player?.playCue(notes))
      }
    }).then(instance => {
      if (lifetime.signal.aborted) return instance.dispose()
      player = instance
      const showMute = LabPlayer.bindButtons(player, {
        initialMute: player.initialMute,
        onMute(quiet) {
          preferredMute = quiet
          saveMute(quiet)
        },
        onReset() {
          document.body.classList.remove('burst')
          discovery?.next()
        }
      })
      // A history traversal can restore an old player without reloading it.
      window.addEventListener('pageshow', event => {
        if (!event.persisted) return
        const quiet = readMute()
        if (quiet !== preferredMute) {
          preferredMute = quiet
          player.setMuted(quiet)
          showMute(quiet)
        }
      })
      unwrap.hidden = byId('bag-guide').hidden = !player.setUnwrapped
      unwrap.disabled = !player.setUnwrapped
      unwrap.onclick = () => {
        const bare = unwrap.getAttribute('aria-pressed') !== 'true'
        player.setUnwrapped(bare)
        showMode(bare)
      }
      bindSkins(player)
      onReady?.(player)
      byId('loading').hidden = true
      document.body.classList.add('ready')
    }).catch(error => {
      if (lifetime.signal.aborted) return
      console.error(error)
      fail(error.message.startsWith('此浏览器') ? error.message : '画面或声音加载失败，请检查连接后重试。')
    })
  }
  return {start, bindHomeSound}
})()

;
const privateEntry = document.body.hasAttribute('data-private')
const requestedToy = privateEntry ? catalogue[0].id : new URLSearchParams(location.search).get('toy')
const direct = !privateEntry && (!document.body.hasAttribute('data-home') || new URLSearchParams(location.hash.slice(1)).has('mix'))
const currentToy = catalogue.find(item => item.playable && item.status === 'released' &&
  item.id === (direct ? 'egg' : requestedToy))

function playToy(item) {
  const discovery = document.body.hasAttribute('data-api') && /^https?:$/.test(location.protocol)
    ? trackDiscovery(item.id) : null
  SquishLab.start({item, showHome:true, preloadAudio:true, discovery})

  // Only a contact accepted by the active toy should dim the controls.
  document.querySelector('canvas').addEventListener('contacts', event => {
    document.body.classList.toggle('pressing', event.detail > 0)
  })
}

if (currentToy) {
  playToy(currentToy)
} else {
  const updateShelf = mountHome(browseCatalogue(catalogue,document.body.hasAttribute('data-api')))
  const unbindSound = SquishLab.bindHomeSound()
  if (document.body.hasAttribute('data-api') && /^https?:$/.test(location.protocol)) {
    mountAccount(updateShelf, requestedToy)
  } else if (navigator.maxTouchPoints && /^https?:$/.test(location.protocol)) {
    // A navigation would lose the card tap before the new audio device
    // can use it. Mount just this one bundled toy in the shelf document.
    const shelf = document.querySelector('.library')
    shelf.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey) return
      const link = event.target.closest('a.toy[href]')
      const item = link && catalogue.find(t => t.id === link.dataset.id)
      if (!item?.free || !item.assets.pack || link.target || link.hasAttribute('download')) return
      history.pushState(null, '', link.href)
      event.preventDefault()
      window.preloadToy?.(item.id)
      unbindSound()
      shelf.remove()
      document.body.classList.remove('home')
      // Classic engines own document globals. Re-enter the shelf in a
      // fresh document instead of loading another engine alongside this one.
      window.addEventListener('popstate', () => {
        if (new URLSearchParams(location.search).get('toy') !== item.id) location.reload()
      })
      playToy(item)
    })
  }
}
