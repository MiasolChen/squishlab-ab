// The exporter reads this same list. No dev-only script belongs here.
const startupScripts = [
  'src/catalog/catalog.js', 'src/player/player.js',
  'src/catalog/browse.js', 'src/ui/home.js', 'src/ui/account.js', 'src/ui/luck.js', 'src/ui/stage.js', 'src/app/lab.js'
]
if (typeof module !== 'undefined') module.exports = startupScripts
else {
  // Keep the catalogue, home view and covers on the same release as the HTML.
  const revision = new URL(document.currentScript.src).search
  const load = src => new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src + revision
    script.async = false
    script.onload = resolve
    script.onerror = () => reject(new Error('启动脚本加载失败 ' + src))
    document.body.append(script)
  })
  window.bootLab = async (...entries) => {
    try {
      await Promise.all(startupScripts.slice(0, 2).map(load))
      const service = document.body.hasAttribute('data-api')
      await Promise.all(startupScripts.slice(2).filter(file =>
        service || !['src/ui/account.js','src/ui/luck.js'].includes(file)).map(load))
      for (const src of entries) await load(src)
    } catch (error) {
      console.error(error)
      document.getElementById('startup').hidden = false
    }
  }
}
