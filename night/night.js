const requestedToy = new URLSearchParams(location.search).get('toy')
const direct = !document.body.hasAttribute('data-home') || new URLSearchParams(location.hash.slice(1)).has('mix')
const currentToy = catalogue.find(item => item.playable && item.status === 'released' &&
  item.id === (direct ? 'egg' : requestedToy))

if (currentToy) {
  SquishLab.start({item:currentToy, showHome:true})

  // Only a contact accepted by the active toy should dim the controls.
  document.querySelector('canvas').addEventListener('contacts', event => {
    document.body.classList.toggle('pressing', event.detail > 0)
  })
} else {
  const updateShelf = mountHome(browseCatalogue(catalogue))
  if (document.body.hasAttribute('data-api') && /^https?:$/.test(location.protocol)) mountAccount(updateShelf)
}
