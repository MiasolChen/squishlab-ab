// A document owns one toy. Changing styles still navigates to a fresh page.
// Classic scripts keep the source and the exported site usable over file:.
const LabPlayer = (() => {
  const factories = new Map()
  // The catalogue and every module it names must use the same release.
  // Inline listening builds and Node tests have no external script URL.
  const source = typeof document !== 'undefined' && document.currentScript?.src
  const revision = source ? new URL(source).search : ''

  // Some WebViews only grant activation on release. Never block a gesture
  // on a pending resume promise, or replay the contact on retry.
  function resumeAudio(context) {
    if (!context || context.state === 'closed' || context.state === 'running') return
    try {
      return Promise.resolve(context.resume()).then(
        () => context.state === 'running', () => false)
    } catch { return false }
  }

  // The first context in a browser process opens the output device, which
  // takes 120-150 ms in Chrome. A later context needs about 15 ms. Pay this
  // once on the tap that chooses a toy, never on mount, so the first squeeze
  // does not wait. Closing it at once keeps autoplay and mute semantics.
  let warmed = false
  function warmAudio() {
    const Audio = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
    if (warmed || !Audio) return
    warmed = true
    try { new Audio({latencyHint:'interactive'}).close().catch(() => {}) } catch {}
  }

  // Only adjust the backing store. Keep CSS geometry, hit tests and
  // simulation clocks independent of frame pressure.
  function renderBudget(enabled = navigator.maxTouchPoints > 0 && devicePixelRatio >= 2, startSmall = false) {
    const scales = [1, .8, .64]
    let level = enabled && startSmall ? scales.length - 1 : 0, slow = 0, fast = 0
    return {
      get scale() { return scales[level] },
      // Apply the cap before the adaptive scale so each step reduces pixels.
      density(dpr, ceiling = Infinity) {
        return scales[level] * Math.min(dpr, enabled ? 2 : Infinity, ceiling)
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
  function connect(toy, {canvas, initialMute = false, onContacts = () => {}}) {
    const events = new AbortController()
    const listen = (target, name, fn) => target.addEventListener(name, fn, {signal: events.signal})
    const active = new Set()
    const position = toy.position || (event => {
      const rect = canvas.getBoundingClientRect()
      return {x:(event.clientX - rect.left) / rect.width, y:(event.clientY - rect.top) / rect.height}
    })
    const start = (id, {x, y}) => {
      if (active.has(id) || !toy.down(id, x, y)) return
      active.add(id)
      onContacts(active.size)
    }
    const end = id => {
      if (!active.delete(id)) return
      toy.up(id)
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
    function reset() {
      if (events.signal.aborted) return
      clear()
      toy.reset()
    }
    function dispose() {
      if (events.signal.aborted) return
      events.abort()
      clear()
      toy.dispose()
    }

    let quiet = initialMute
    const retryAudio = () => {
      if (!quiet && !document.hidden) toy.resumeAudio?.()
    }
    function setMuted(value) {
      quiet = value
      toy.setMuted(value)
      if (!value) retryAudio()
    }
    // Resume an existing context only. Mounting a page must not open a device.
    if (toy.resumeAudio) {
      for (const name of ['pointerup','touchend','click','keyup']) listen(document, name, retryAudio)
      listen(window, 'pageshow', retryAudio)
      listen(document, 'visibilitychange', retryAudio)
      // A direct link has no home tap. Help, packaging and reset buttons
      // still warm the device before the first squeeze. The canvas does not.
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
      start(e.pointerId, position(e))
    })
    listen(canvas, 'pointermove', e => {
      if (!active.has(e.pointerId)) return
      const {x, y} = position(e)
      toy.move(e.pointerId, x, y)
    })
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      listen(canvas, name, e => end(e.pointerId))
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
    return {...toy, setMuted, cancel, reset, dispose}
  }

  // The three entry points share the buttons, but own their own labels and storage.
  function bindButtons(player, {initialMute = false, onMute, onReset} = {}) {
    const sound = document.getElementById('sound')
    const reset = document.getElementById('reset')
    let quiet = initialMute
    function showMute() {
      sound.title = quiet ? '已静音，点击打开声音' : '静音'
      sound.setAttribute('aria-label', quiet ? '打开声音' : '静音')
      document.getElementById('waves').setAttribute('d', quiet ? 'M16 9l5 6m0-6l-5 6' : 'M16 9q3 3 0 6m3-9q6 6 0 12')
    }
    showMute()
    sound.onclick = () => {
      quiet = !quiet
      player.setMuted(quiet)
      showMute()
      onMute?.(quiet)
    }
    reset.onclick = () => {
      player.reset()
      player.animateReset?.()
      onReset?.()
    }
    sound.disabled = reset.disabled = false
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

  async function load(options) {
    const {item, onPhase, signal} = options
    const {assets} = item
    const staged = assets.pack && /^https?:$/.test(location.protocol) &&
      !new URLSearchParams(location.hash.slice(1)).has('mix')
    let packs
    try {
      if (staged) {
        await loadScript(assets.pack)
        packs = webSounds
        signal?.throwIfAborted()
        signal?.addEventListener('abort', packs.dispose, {once:true})
      } else {
        onPhase(assets.loading || '正在加载原声…')
      }
      const scripts = staged ? assets.webScripts ?? assets.scripts.filter(name => !assets.embedded.includes(name)) : assets.scripts
      if (staged) {
        for (const src of assets.webImages ?? []) images.set(src, decodeImage(src))
      }
      await Promise.all([
        ...images.values(),
        packs?.first(pct => onPhase('正在准备声音  ' + pct + '%')),
        loadScripts(scripts, signal)
      ])
      signal?.throwIfAborted()
      const create = factories.get(assets.player)
      if (!create) throw new Error('播放器未注册 ' + assets.player)
      onPhase('正在准备画面…')
      const toy = await create({...options, mix:item.mixPreset, packs})
      images.clear()
      try {
        signal?.throwIfAborted()
        // Non-molten toys only use mono pools and have no layer bank.
        if (packs && !packs.hasLayers) {
          const dispose = toy.dispose
          const frame = requestAnimationFrame(()=>packs.background({},document.getElementById('retry-sound')))
          toy.dispose = () => {cancelAnimationFrame(frame);packs.dispose();dispose()}
        }
        return connect(toy, options)
      } catch (error) {
        toy.dispose()
        throw error
      }
    } catch (error) {
      images.clear()
      packs?.dispose()
      throw error
    }
  }
  return {decodeImage, renderBudget, resumeAudio, warmAudio, register, createModes, connect, bindButtons, load}
})()
if (typeof module !== 'undefined') module.exports = LabPlayer
