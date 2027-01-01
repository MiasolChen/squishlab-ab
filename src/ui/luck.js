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
