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
