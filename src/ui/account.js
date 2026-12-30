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

function mountAccount(updateShelf) {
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
        if (dialog.open) profile(result.added)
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
      '<button data-action="forgot">忘记密码？</button>')
    action('new',redeem)
    action('forgot',() => {
      form('重置密码','<p>联系小红书店铺客服核实购买记录，获取一次性凭证。</p><label>重置凭证<input required name="token" autocomplete="off"></label>'+password(true),
        '更新密码','reset','<button data-action="login">返回登录</button>')
      action('login',()=>login())
    })
  }
  function profile(added) {
    if (!state.user) return login()
    render('我的捏捏','<p class="identity"></p><div class="owned"></div><button data-action="logout">退出登录</button>')
    dialog.querySelector('.identity').textContent = (added ? '成功解锁 '+added+' 款 · ' : '')+state.user.loginName
    if (state.toys.length) {
      dialog.querySelector('.owned').insertAdjacentHTML('afterend','<button data-action="redeem">兑换新捏捏</button>')
      action('redeem',redeem)
    }
    const toys = [...catalogue.filter(t=>t.free && t.playable && t.status==='released'),
      ...state.toys.filter(t=>state.owned.includes(t.id))]
    for (const toy of toys) {
      const link = document.createElement('a')
      link.href = toy.free ? freeToyHref(toy.id) : '/api/play/'+encodeURIComponent(toy.id)+'/'
      link.textContent = toy.name
      const tag = document.createElement('small')
      tag.textContent = toy.free ? '免费玩 ›' : '已拥有 ›'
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
      owned:state.owned.includes(toy.id),unlock:redeem})))
  }
  refresh().catch(()=>updateShelf([]))
  button.onclick = async () => {
    button.disabled = true
    try { await refresh(); profile() }
    catch { render('暂时无法连接账号',free) }
    finally { button.disabled = false }
  }
  window.addEventListener('pageshow',e=>{ if(e.persisted) location.reload() })
}
