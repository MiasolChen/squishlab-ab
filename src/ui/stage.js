window.LabUI = (() => {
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
    const steps = item.guide || [['touch','按住捏捏','跟随画面下方的提示继续操作。']]
    return steps.map(([symbol,title,text]) =>
      `<li>${icon(symbol)}<div><strong>${title}</strong><p>${text}</p></div></li>`).join('')
  }

  function mountStage({current, onGuide, showHome}) {
    const plate = current.packaging === 'plate'
    document.title = `${current.name} · SquishLab`
    document.body.dataset.style = current.id
    document.body.insertAdjacentHTML('afterbegin', `
      <header class="bar">
        ${showHome
          ? `<a class="back-home" href="${location.protocol === 'file:' ? 'index.html' : './'}">${icon('arrow')}捏捏馆</a>`
          : '<div class="brand"><img src="assets/mark.svg" alt=""><img class="wordmark" src="assets/wordmark.svg" alt="SquishLab"></div>'}
        <div class="tools">
          <button class="round" id="help" aria-label="玩法说明" aria-haspopup="dialog" title="玩法说明">${icon('help')}</button>
          <button class="round" id="sound" disabled aria-label="静音">${icon('sound')}</button>
        </div>
      </header>
      <main>
        <div class="title"><h1>${current.name}</h1></div>
        <div class="stage">
          <canvas tabindex="0" aria-label="按住揉捏${current.name}，也可按住空格键" aria-describedby="tip"></canvas>
          <div id="loading" role="status">
            <img src="assets/mark.svg" alt="" width="70" height="66">
            <p id="phase">加载中…</p>
            <button id="learn" aria-haspopup="dialog">玩法说明 ${icon('arrow')}</button>
          </div>
          <div id="failure" hidden role="alert">
            <strong>加载失败</strong><p id="error"></p>
            <button id="retry" class="primary">${icon('reset')}重新加载</button>
          </div>
        </div>
        <footer>
          <div class="hint">${icon('touch')}<span id="tip" aria-live="polite"></span></div>
          ${current.assets?.pack ? '<button id="retry-sound" hidden>重试加载音效</button>' : ''}
          <nav aria-label="捏捏操作">
            <button id="unwrap" disabled aria-pressed="false">${plate ? icon('plate')+'撤盘捏' : icon('openBag')+'拆袋捏'}</button>
            <button id="reset" disabled>${icon('reset')}${plate?'换一块':'换一袋'}</button>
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
            icon('openBag')+'<div><strong>拆装袋</strong><p>拆装保留进度，换袋重玩。</p>'}</div></div>
          <ol>${instructions(current)}</ol>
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
    byId('help').onclick = byId('learn').onclick = () => {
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

    return {canvas, sound, reset, unwrap}
  }

  return {byId, icon, mountStage}
})()
