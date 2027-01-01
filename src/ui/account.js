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
