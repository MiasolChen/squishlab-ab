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
