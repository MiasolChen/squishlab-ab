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
