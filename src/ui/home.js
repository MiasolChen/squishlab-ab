const shelfRevision = new URL(document.currentScript.src).search
function freeToyHref(id) {
  const query = '?toy=' + encodeURIComponent(id)
  return location.protocol === 'file:' ? query : query + shelfRevision.replace('?', '&')
}

function mountHome({feels, groups}) {
  document.body.classList.add('home')
  document.title = '捏捏馆 · SquishLab'
  document.body.insertAdjacentHTML('afterbegin', `
    <div class="library">
      <header class="mast">
        <div class="brand"><img src="assets/mark.svg" alt=""><img class="wordmark" src="assets/wordmark.svg" alt="SquishLab"></div>
        <span>免费玩 · 无需登录</span>
      </header>
      <main class="browse">
        <div class="heading">
          <h1>捏捏馆</h1>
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
    const img = document.createElement('img')
    img.alt = ''
    const name = document.createElement('h3')
    name.textContent = item.name
    link.append(img, name)
    // Choosing a toy is a gesture. Open the audio device here unless muted.
    link.addEventListener('click', event => {
      if (!event.isTrusted || event.defaultPrevented || !(item.free || item.owned)) return
      let muted = false
      try { muted = sessionStorage.getItem('squishlab.muted') === '1' } catch {}
      if (!muted) LabPlayer.warmAudio()
    })
    if (item.free) {
      link.href = freeToyHref(item.id)
      img.src = item.cover + shelfRevision
      link.setAttribute('aria-label', item.name + '，免费玩，无需登录')
    } else {
      link.classList.add('restricted')
      img.src = '/api/cover/' + encodeURIComponent(item.id)
      const action = document.createElement('span')
      action.textContent = item.owned ? '捏一捏' : '兑换解锁'
      link.append(action)
      if (item.owned) link.href = '/api/play/' + encodeURIComponent(item.id) + '/'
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
    document.querySelector('.mast span').textContent = items.length ? '免费款无需登录' : '免费玩 · 无需登录'
    const view = browseCatalogue([...catalogue,...items])
    feels = view.feels
    groups = view.groups
    rebuild()
  }
}
