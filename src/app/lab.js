// Only catalogue entries can launch from the public home page.
const SquishLab = (() => {
  function start({item, onReady, showHome = false}) {
    const lifetime = new AbortController()
    const {byId, icon, mountStage} = LabUI
    let player, initialMute = false
    try { initialMute = sessionStorage.getItem('squishlab.muted') === '1' } catch {}
    const {canvas, sound, reset, unwrap} = mountStage({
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
      item, canvas, initialMute, signal:lifetime.signal,
      tip: text => { byId('tip').textContent = text },
      onContacts: count => canvas.dispatchEvent(new CustomEvent('contacts', {detail:count})),
      onPhase: text => { byId('phase').textContent = text },
      onBurst: () => document.body.classList.add('burst')
    }).then(instance => {
      if (lifetime.signal.aborted) return instance.dispose()
      player = instance
      LabPlayer.bindButtons(player, {
        initialMute,
        onMute(value) {
          try { sessionStorage.setItem('squishlab.muted', value ? '1' : '0') } catch {}
        },
        onReset() {
          document.body.classList.remove('burst')
        }
      })
      unwrap.hidden = byId('bag-guide').hidden = !player.setUnwrapped
      unwrap.disabled = !player.setUnwrapped
      unwrap.onclick = () => {
        const bare = unwrap.getAttribute('aria-pressed') !== 'true'
        player.setUnwrapped(bare)
        showMode(bare)
      }
      onReady?.(player)
      byId('loading').hidden = true
      document.body.classList.add('ready')
    }).catch(error => {
      if (lifetime.signal.aborted) return
      console.error(error)
      fail(error.message.startsWith('此浏览器') ? error.message : '画面或声音加载失败，请检查连接后重试。')
    })
  }
  return {start}
})()
