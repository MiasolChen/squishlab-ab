// Keep labels and ordering from the public catalogue. No engine or asset loads here.
function browseCatalogue(items, shop = false) {
  const available = items.filter(item => item.status === 'released' && item.playable)
  const feels = new Map(available.map(item => [item.feelId, item.feelName]))
  const series = new Map()
  for (const item of available) {
    const key = shop ? (item.free ? '免费体验' : '精选捏捏') : item.seriesId
    if (!series.has(key)) series.set(key, {name:shop ? key : item.seriesName, items:[]})
    series.get(key).items.push(item)
  }
  function groups(feelId = '') {
    return Array.from(series.values(), group => ({
      name: group.name,
      items: group.items.filter(item => !feelId || item.feelId === feelId)
    })).filter(group => group.items.length)
  }
  return {feels, groups}
}
if (typeof module !== 'undefined') module.exports = browseCatalogue
