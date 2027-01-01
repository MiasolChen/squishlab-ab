const privateEntry = document.body.hasAttribute('data-private')
const requestedToy = privateEntry ? catalogue[0].id : new URLSearchParams(location.search).get('toy')
const direct = !privateEntry && (!document.body.hasAttribute('data-home') || new URLSearchParams(location.hash.slice(1)).has('mix'))
const currentToy = catalogue.find(item => item.playable && item.status === 'released' &&
  item.id === (direct ? 'egg' : requestedToy))

function playToy(item) {
  const discovery = document.body.hasAttribute('data-api') && /^https?:$/.test(location.protocol)
    ? trackDiscovery(item.id) : null
  SquishLab.start({item, showHome:true, preloadAudio:true, discovery})

  // Only a contact accepted by the active toy should dim the controls.
  document.querySelector('canvas').addEventListener('contacts', event => {
    document.body.classList.toggle('pressing', event.detail > 0)
  })
}

if (currentToy) {
  playToy(currentToy)
} else {
  const updateShelf = mountHome(browseCatalogue(catalogue,document.body.hasAttribute('data-api')))
  const unbindSound = SquishLab.bindHomeSound()
  if (document.body.hasAttribute('data-api') && /^https?:$/.test(location.protocol)) {
    mountAccount(updateShelf, requestedToy)
  } else if (navigator.maxTouchPoints && /^https?:$/.test(location.protocol)) {
    // A navigation would lose the card tap before the new audio device
    // can use it. Mount just this one bundled toy in the shelf document.
    const shelf = document.querySelector('.library')
    shelf.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey) return
      const link = event.target.closest('a.toy[href]')
      const item = link && catalogue.find(t => t.id === link.dataset.id)
      if (!item?.free || !item.assets.pack || link.target || link.hasAttribute('download')) return
      history.pushState(null, '', link.href)
      event.preventDefault()
      window.preloadToy?.(item.id)
      unbindSound()
      shelf.remove()
      document.body.classList.remove('home')
      // Classic engines own document globals. Re-enter the shelf in a
      // fresh document instead of loading another engine alongside this one.
      window.addEventListener('popstate', () => {
        if (new URLSearchParams(location.search).get('toy') !== item.id) location.reload()
      })
      playToy(item)
    })
  }
}
