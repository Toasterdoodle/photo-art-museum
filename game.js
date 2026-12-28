'use strict'
const $ = selector => document.querySelector(selector)
const world = $('#world'), sprite = $('#sprite'), promptButton = $('#prompt')
const dialog = $('dialog'), content = $('#content')
const width = 1672, height = 941, floor = 834
let floorIndex = 0, roomWidth = width, liftX = width / 2
// Keep all cast shadows on the floor, below every prop.
const shadows = $('#prop-shadows')
shadows.width = width
shadows.height = height
const ink = shadows.getContext('2d')
// Sample the fade once per sprite block to keep the edges pixelated.
function drawShadow(ctx, center, base, radius) {
  ctx.save()
  ctx.fillStyle = '#330f19'
  const extent = radius + 6
  for (let y = -9; y <= 9; y += 3) {
    for (let x = -extent; x < extent; x += 3) {
      const distance = Math.hypot((x + 1.5) / extent, y / 10.5)
      if (distance >= 1) continue
      ctx.globalAlpha = Math.min(1, (1 - distance) * 2.2)
      ctx.fillRect(center + x, base + y - 1, 3, 3)
    }
  }
  ctx.restore()
}

const playerShadow = $('#shadow')
drawShadow(playerShadow.getContext('2d'), playerShadow.width / 2, 10, 36)
for (const prop of world.querySelectorAll('[data-shadow-radius]')) {
  // Statues are positioned by their center, lanterns by their left edge.
  const lantern = prop.parentElement.id === 'lanterns'
  const center = prop.offsetLeft + (lantern ? prop.offsetWidth / 2 : 0)
  const base = prop.offsetTop + prop.offsetHeight - (lantern ? 4 : 2)
  drawShadow(ink, center + Number(prop.dataset.shadowOffsetX ?? 0), base, Number(prop.dataset.shadowRadius))
}

const keys = new Set()
let x = width / 2, elevation = 0, velocity = 0, facing = 1, stride = null
let target = null, nearby = null, current = -1, scale, camera, topOffset
let audio, enabled = false
function chime(note) {
  if (!enabled) return
  const oscillator = audio.createOscillator(), gain = audio.createGain()
  oscillator.frequency.value = note
  gain.gain.value = .055
  gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.32)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start()
  oscillator.stop(audio.currentTime+.34)
}
$('#sound').onclick = () => {
  audio ??= new AudioContext()
  audio.resume()
  enabled = !enabled
  $('#sound').setAttribute('aria-pressed', enabled)
  $('#waves').setAttribute('d',enabled ? 'M17 8q4 4 0 8M20 5q7 7 0 14' : 'm17 10 5 5m0-5-5 5')
  chime(660)
}
function element(tag, text, action) {
  const node = document.createElement(tag)
  node.textContent = text
  if (action) node.onclick = action
  return node
}
function picture(item) {
  const image = new Image()
  image.alt = item.title
  image.src = item.src
  return image
}
function panel(title, body, index=-1) {
  clearMovement()
  const hasCaption = body.matches('figure')
  dialog.classList.toggle('photo-viewer', hasCaption || body.matches('#gallery-list, .play-guide'))
  current = index
  content.replaceChildren(body)
  if (!hasCaption) content.prepend(element('h2',title))
  if (!dialog.open) dialog.showModal()
  $('#close').focus()
  if (hasCaption) dialog.scrollTop = 0
  chime(784)
}
function visibleExhibits() {
  return exhibits.filter(exhibit => floorIndex === 0 || exhibit.index === floorIndex)
}

function gallery() {
  const visible = visibleExhibits()
  const photos = visible.flatMap(exhibit => exhibit.photos)
  const grid = element('div','')
  grid.className = 'grid'
  photos.forEach((item,i) => {
    const button = element('button',item.title,()=>view(i))
    const thumbnail = picture(item)
    thumbnail.onload = () => thumbnail.classList.toggle('portrait-thumbnail', thumbnail.naturalHeight > thumbnail.naturalWidth)
    button.prepend(thumbnail)
    grid.append(button)
  })
  const body = element('div','')
  body.id = 'gallery-list'
  const messages = visible.filter(exhibit => exhibit.status)
  for (const exhibit of messages) {
    body.append(element('p',floors[exhibit.index] + ' — ' + exhibit.status))
  }
  if (photos.length) body.append(grid)
  else if (!messages.length) body.append(element('p','No photos yet.'))
  if (location.protocol === 'file:') {
    for (const exhibit of visible) {
      const picker = element('input','')
      picker.type = 'file'
      picker.accept = '.txt'
      picker.onchange = () => {
        if (picker.files.length) loadFloor(exhibit, picker.files[0].text())
      }
      const load = element('button','Load ' + exhibit.file,()=>picker.click())
      load.disabled = exhibit.status === 'Loading photos…'
      body.append(load)
    }
  }
  panel('Gallery',body)
}
function fitLandscape() {
  const image = dialog.querySelector('figure:not(.portrait) .photo')
  if (!image?.naturalWidth) return
  const figure = image.closest('figure')
  const ratio = image.naturalWidth / image.naturalHeight
  const height = dialog.clientHeight
  figure.style.zoom = ''
  const maxWidth = Math.min(dialog.clientWidth * .92, height * ratio)
  let width = maxWidth
  // Start at full width. Each new line of text reduces the available photo height.
  while (width > 0) {
    figure.style.width = width + 'px'
    const overflow = figure.getBoundingClientRect().height - height
    if (overflow <= 0) return
    width -= Math.ceil(overflow * ratio)
  }
  // If wrapping leaves no room for the photo, scale the complete layout together.
  figure.style.width = Math.min(maxWidth, height * .75 * ratio) + 'px'
  figure.style.zoom = (height - 2) / figure.offsetHeight
}
function revealWallPhoto(image) {
  // Match the wall grid without carrying its portrait crop into the viewer.
  const pixels = document.createElement('canvas')
  pixels.width = 86
  pixels.height = Math.max(1, Math.round(pixels.width * image.naturalHeight / image.naturalWidth))
  const context = pixels.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, pixels.width, pixels.height)
  pixels.setAttribute('aria-hidden', 'true')
  image.after(pixels)
  const fade = pixels.animate([{opacity:1}, {opacity:0}], {
    duration:640, delay:160, easing:'ease-in-out', fill:'both'
  })
  fade.onfinish = () => pixels.remove()
}

function view(index, fromWall = false) {
  const photos = visibleExhibits().flatMap(exhibit => exhibit.photos)
  if (!photos.length) return gallery()
  const i = (index+photos.length)%photos.length
  const item = photos[i]
  const figure = element('figure',''), image = picture(item)
  if (dialog.open && $('#gallery-list')) figure.classList.add('from-gallery')
  image.onload = () => {
    if (!dialog.open || !figure.isConnected) return
    if (fromWall && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      const wrap = element('div','')
      wrap.className = 'wall-reveal'
      image.replaceWith(wrap)
      wrap.append(image)
      revealWallPhoto(image)
    }
    if (image.naturalHeight <= image.naturalWidth) return fitLandscape()
    figure.classList.add('portrait')
    new ResizeObserver(([entry]) => {
      figure.style.setProperty('--half-photo-height', entry.contentRect.height / 2 + 'px')
    }).observe(image)
  }
  image.className = 'photo'
  const controls = element('div','')
  controls.className = 'controls'
  if (photos.length > 1) controls.append(element('button','← Prev',()=>view(i-1)))
  controls.append(element('button',$('#gallery span').textContent,gallery))
  if (photos.length > 1) controls.append(element('button','Next →',()=>view(i+1)))
  const description = element('figcaption','')
  description.append(element('h2',item.title))
  if (item.caption) description.append(element('p',item.caption))
  if (item.flickr) {
    const source = element('a','View on Flickr ↗')
    source.href = item.flickr
    source.target = '_blank'
    source.rel = 'noopener noreferrer'
    description.append(source)
  }
  figure.append(image,description,controls)
  panel(item.title,figure,i)
}
$('#about').onclick = () => panel('About Me', $('#about-me').content.firstElementChild.cloneNode(true))
$('#gallery').onclick = gallery
$('#help').onclick = () => panel('How to play', $('#how-to-play').content.firstElementChild.cloneNode(true))
$('#close').onclick = () => dialog.close()
dialog.onclick = e => {
  if (e.target === dialog && (dialog.matches('.binoculars,.photo-viewer') || !dialog.matches(':hover'))) dialog.close()
}
const lift = $('#lift')
const floors = ['Main Lobby', 'Korea', 'Texas', 'New York', 'Massachusetts']
const koreaWall = element('div','')
koreaWall.id = 'korea-wall'
const skyline = element('div','')
skyline.id = 'skyline'
world.prepend(skyline, koreaWall)
// Bright pixels sampled from seoul-evening.png at native size.
const stars = [
    [386,13], [397,73], [447,17], [499,93], [513,11], [558,59], [615,21], [662,52],
    [696,12], [765,49], [879,31], [927,47], [1024,62], [1084,16], [1084,78], [1125,122],
    [1165,36], [1177,128], [1230,50], [1283,77], [1285,14], [1355,75], [1382,11], [1441,102],
    [1474,36], [1594,12], [1629,45], [1677,23], [1897,33], [1942,46], [2025,36], [2063,75],
    [2129,46], [2145,106], [2171,16], [2210,48], [2252,14], [2264,96], [2322,65], [2406,23],
    [2516,34], [2558,66], [2620,53], [2779,52], [2836,14], [2917,14], [2919,63], [2982,40],
    [3065,75], [3099,25], [3240,12]
]
const cityLights = [
    [383,297], [385,245], [433,257], [454,304], [476,264], [503,298], [541,257], [559,296],
    [591,260], [634,240], [644,295], [677,244], [687,291], [738,244], [757,299], [778,257],
    [818,245], [835,297], [868,252], [903,299], [943,239], [951,300], [985,258], [1002,300],
    [1039,250], [1064,300], [1085,264], [1105,305], [1147,260], [1162,302], [1192,273], [1225,305],
    [1227,251], [1273,277], [1286,238], [1333,291], [1338,238], [1375,290], [1409,261], [1458,267],
    [1495,238], [1508,277], [1546,259], [1556,300], [1585,249], [1612,306], [1625,258], [1651,296],
    [1675,261], [1710,287], [1735,245], [1772,301], [1777,261], [1816,245], [1825,299], [1858,244],
    [1885,292], [1931,238], [1942,281], [1990,244], [1992,296], [2049,241], [2065,281], [2100,238],
    [2111,283], [2152,242], [2155,287], [2195,271], [2246,269], [2285,249], [2299,293], [2325,239],
    [2343,288], [2386,270], [2426,255], [2438,301], [2467,238], [2491,300], [2520,262], [2539,305],
    [2580,242], [2589,285], [2630,270], [2661,303], [2685,243], [2698,284], [2725,250], [2750,288],
    [2790,254], [2800,300], [2847,280], [2880,306], [2890,247], [2915,281], [2941,239], [2949,304],
    [2988,268], [3010,302], [3023,244], [3050,305], [3061,259], [3095,299], [3101,244], [3141,251],
    [3158,292], [3181,243], [3198,289], [3221,244], [3240,304], [3260,258], [3302,261], [3333,288]
]
function lightLayer(parent, width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.setAttribute('aria-hidden','true')
  parent.append(canvas)
  return canvas.getContext('2d')
}
const windowLights = lightLayer(skyline, 3432, 466)
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
// Reuse a soft amber light at each window, varying only its brightness.
const cityGlow = document.createElement('canvas')
cityGlow.width = cityGlow.height = 21
const brush = cityGlow.getContext('2d')
const warmth = brush.createRadialGradient(10.5,10.5,0,10.5,10.5,10.5)
warmth.addColorStop(0,'#fff2bd')
warmth.addColorStop(.3,'#ffb85880')
warmth.addColorStop(1,'#ff963000')
brush.fillStyle = warmth
brush.fillRect(0,0,21,21)

let lastTwinkle = -Infinity
function twinkle(now, lights, stars, cityLights) {
  if (reducedMotion.matches || now - lastTwinkle < 80) return
  lastTwinkle = now
  lights.clearRect(0,0,lights.canvas.width,lights.canvas.height)
  const magnified = lights === vistaLights
  function sparkle([x,y]) {
    // Stagger short glints with long quiet intervals, without random frame noise.
    const period = 4200 + (x*73 + y*37) % 3400
    const phase = ((now + x*173 + y*391) % period) / period
    const duration = magnified ? .39 : .32
    if (phase > duration) return
    const intensity = Math.sin(Math.PI * phase / duration) ** 2
    if (magnified) {
      // Stepped glints with a soft outer pixel ring and a bright center.
      const arm = Math.round(intensity * 6) + 1
      lights.fillStyle = '#abcfff'
      lights.globalAlpha = intensity * .25
      lights.fillRect(x-3,y-3,7,7)
      lights.fillStyle = '#f6fcff'
      lights.globalAlpha = intensity
      lights.fillRect(x-1,y-1,3,3)
      lights.fillRect(x-arm,y,arm*2+1,1)
      lights.fillRect(x,y-arm,1,arm*2+1)
      return
    }
    lights.fillStyle = '#e2f6ff'
    lights.globalAlpha = intensity * .85
    lights.fillRect(x-1,y-1,3,3)
    const radius = 2 + Math.round(intensity*3)
    lights.globalAlpha *= .65
    lights.fillRect(x-radius,y,2*radius+1,1)
    lights.fillRect(x,y-radius,1,2*radius+1)
  }
  for (const point of stars) sparkle(point)
  const radius = magnified ? 10 : 7
  lights.save()
  lights.globalCompositeOperation = 'lighter'
  for (const [x,y] of cityLights) {
    const period = 5000 + (x*73 + y*37) % 3500
    const phase = (now + x*173 + y*391) / period
    lights.globalAlpha = .38 + .25 * Math.sin(2 * Math.PI * phase)
    lights.drawImage(cityGlow,x-radius,y-radius,2*radius+1,2*radius+1)
  }
  lights.restore()
}

const koreaExhibit = {index: 1, file: 'korea.txt', photos: [], selectWalls: () => [], status: ''}
// Register each open exhibit here in lobby viewing order.
const exhibits = [koreaExhibit]
function addBay(type) {
  const bay = element('div','')
  bay.className = type
  koreaWall.append(bay)
  return bay
}
const photoBays = []
for (let wall = 0; wall < 3; wall++) {
  addBay('window-bay')
  addBay('window-bay')
  addBay(wall === 1 ? 'window-bay telescope' : 'window-bay')
  photoBays.push(addBay('photo-bay'))
}
addBay('window-bay bench')
// Render each prop once at half resolution, then display it with crisp 2px pixels.
function pixelProp(selector, src, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.setAttribute('aria-hidden','true')
  const image = new Image()
  image.onload = () => {
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(image, 0, 0, w, h)
  }
  image.src = src
  koreaWall.querySelector(selector).append(canvas)
}
pixelProp('.telescope', 'assets/pixelated/korea/namsan-binoculars.png', 58, 125)
pixelProp('.bench', 'assets/pixelated/korea/bench.png', 97, 60)

const binoculars = element('button','',openBinoculars)
binoculars.setAttribute('aria-label','Look through binoculars')
$('.telescope').append(binoculars)
let koreaTargets = []
const vista = new Image()
vista.className = 'vista'
vista.alt = 'Seoul evening panorama with the Han River and Lotte World Tower'
vista.src = 'assets/pixelated/korea/seoul-night.png'
vista.draggable = false
const panorama = element('div','')
panorama.className = 'panorama'
panorama.append(vista)
// Positions are native pixels of seoul-night.png, distinct from the window panorama.
const vistaStars = [
  [30,80], [31,26], [75,53], [124,60], [126,17], [201,82], [231,195], [233,51],
  [287,154], [287,14], [293,109], [348,154], [366,19], [411,85], [433,48], [466,151],
  [492,25], [551,35], [585,118], [601,80], [620,16], [636,110], [693,194], [706,29],
  [724,126], [728,77], [781,82], [814,11], [855,27], [881,101], [941,103], [945,51],
  [962,140], [979,19], [1012,183], [1037,78], [1076,109], [1080,14], [1138,39], [1144,183],
  [1169,64], [1171,190], [1267,106], [1267,154], [1279,29], [1299,66], [1382,14], [1407,195],
  [1416,50], [1416,132], [1485,20], [1508,73], [1559,36], [1572,121], [1592,70], [1592,160],
  [1751,18], [1775,164], [1781,107], [1803,60], [1835,116], [1851,22], [1855,177], [1865,49],
  [1902,87], [1914,35], [1921,132], [1941,176], [2011,98], [2024,21], [2069,60], [2124,44]
]
const vistaCity = [
  [4,360], [24,527], [25,330], [27,407], [48,370], [57,523], [67,409], [70,345],
  [79,549], [82,380], [104,405], [105,345], [105,584], [120,532], [134,389], [142,338],
  [162,539], [169,383], [179,581], [183,348], [192,416], [193,552], [201,380], [204,606],
  [218,577], [219,327], [227,544], [232,400], [239,359], [244,616], [256,520], [256,563],
  [268,380], [271,329], [279,625], [288,406], [294,361], [296,591], [298,557], [305,327],
  [306,519], [312,627], [327,391], [340,571], [340,519], [343,362], [344,630], [347,330],
  [353,410], [365,591], [372,522], [385,388], [396,348], [401,628], [411,413], [420,382],
  [422,586], [423,533], [439,623], [440,356], [457,411], [464,591], [472,630], [476,544],
  [479,350], [500,396], [500,568], [501,600], [503,523], [515,349], [530,410], [533,606],
  [540,529], [549,378], [558,326], [562,566], [564,413], [579,631], [580,358], [594,536],
  [604,413], [605,329], [607,581], [614,360], [621,615], [634,529], [637,386], [652,630],
  [652,332], [653,598], [655,413], [668,367], [679,545], [687,591], [690,627], [691,408],
  [704,524], [709,567], [710,368], [717,332], [727,396], [737,549], [747,629], [747,584],
  [766,393], [768,356], [774,539], [780,582], [790,629], [797,338], [798,405], [814,540],
  [817,598], [821,362], [826,631], [843,393], [847,579], [847,327], [850,529], [853,359],
  [865,613], [875,549], [884,387], [886,587], [896,340], [903,631], [909,408], [915,557],
  [930,605], [930,381], [956,630], [957,329], [958,410], [963,579], [963,538], [977,378],
  [991,410], [991,332], [1003,584], [1003,548], [1023,619], [1034,384], [1039,336], [1040,549],
  [1043,415], [1058,625], [1071,561], [1075,392], [1075,345], [1103,627], [1107,407], [1108,373],
  [1111,537], [1115,576], [1132,343], [1150,584], [1154,373], [1155,407], [1160,537], [1167,343],
  [1180,570], [1190,383], [1191,416], [1201,346], [1209,522], [1212,589], [1241,575], [1243,525],
  [1252,402], [1261,348], [1269,595], [1284,533], [1291,410], [1299,564], [1305,345], [1315,384],
  [1317,611], [1317,533], [1335,563], [1339,362], [1345,416], [1362,630], [1363,525], [1368,573],
  [1370,340], [1380,603], [1390,377], [1397,551], [1408,584], [1418,356], [1433,388], [1436,567],
  [1441,530], [1450,627], [1456,353], [1457,411], [1459,590], [1484,530], [1487,388], [1489,629],
  [1495,568], [1510,601], [1512,345], [1521,386], [1537,582], [1538,535], [1542,329], [1552,612],
  [1556,375], [1558,410], [1568,547], [1573,341], [1582,587], [1601,535], [1601,406], [1603,368],
  [1613,600], [1613,332], [1635,533], [1639,376], [1640,565], [1645,326], [1650,414], [1662,593],
  [1679,396], [1679,630], [1687,323], [1687,360], [1690,521], [1701,554], [1714,606], [1722,344],
  [1722,402], [1744,368], [1744,582], [1751,529], [1752,415], [1756,617], [1758,332], [1781,387],
  [1785,603], [1795,323], [1796,526], [1809,568], [1818,385], [1830,523], [1836,348], [1838,600],
  [1848,566], [1858,628], [1863,395], [1867,357], [1884,528], [1886,601], [1893,378], [1895,340],
  [1911,569], [1917,409], [1919,534], [1926,610], [1939,372], [1950,586], [1952,341], [1952,404],
  [1983,362], [1986,552], [1998,393], [2004,326], [2026,367], [2036,406], [2046,584], [2049,545],
  [2052,342], [2059,375], [2081,546], [2089,596], [2092,413], [2096,327], [2103,377], [2120,554],
  [2141,393], [2142,354]
]
const glow = lightLayer(panorama, 2172, 724)
const vistaLights = lightLayer(panorama, 2172, 724)
vistaLights.canvas.className = 'glints'
function halo(x, y, rx, ry, color) {
  glow.save()
  glow.translate(x,y)
  glow.scale(rx,ry)
  const gradient = glow.createRadialGradient(0,0,0,0,0,1)
  gradient.addColorStop(0,color)
  gradient.addColorStop(1,'transparent')
  glow.fillStyle = gradient
  glow.fillRect(-1,-1,2,2)
  glow.restore()
}
halo(416,206,65,65,'#ffb05c44')
halo(417,206,29,29,'#ffdf8870')

const guide = element('div','')
guide.className = 'pan-guide'
const panHint = element('span','')
panHint.append(element('kbd','A'), element('kbd','D'), ' or ', element('kbd','←'), element('kbd','→'), ' Pan')
const exitHint = element('span','')
exitHint.append(element('kbd','Esc'), ' Exit')
guide.append(panHint, element('span','Drag or swipe to pan'), exitHint)
const panKeys = new Set()
let vistaPosition = .5
function panVista(delta) {
  vistaPosition = clamp(vistaPosition + delta, 0, 1)
  panorama.style.setProperty('--pan', (vistaPosition * 100) + '%')
}
vista.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return
  const travel = vista.clientHeight * vista.naturalWidth / vista.naturalHeight - vista.clientWidth
  if (travel <= 0) return
  vista.setPointerCapture(e.pointerId)
  let previous = e.clientX
  vista.onpointermove = move => {
    if (move.pointerId !== e.pointerId) return
    panVista((previous - move.clientX) / travel)
    previous = move.clientX
  }
}
vista.onlostpointercapture = () => { vista.onpointermove = null }
function openBinoculars() {
  vistaPosition = .5
  panVista(0)
  dialog.classList.add('binoculars')
  panel('Seoul',panorama)
  content.append(guide)
}

function mountPhotos() {
  for (const frame of koreaWall.querySelectorAll('.mount')) frame.remove()
  const walls = koreaExhibit.selectWalls()
  for (let i = 0; i < 4; i++) {
    const item = walls[i] || {src:''}
    const frame = item.src ? element('button','',()=>view(koreaExhibit.photos.indexOf(item), true)) : element('div','')
    frame.className = 'mount'
    frame.classList.toggle('portrait', i >= 2)
    frame.dataset.number = String(i+1).padStart(2,'0')
    if (item.src) {
      const image = new Image()
      image.src = item.floorSrc || item.src
      image.alt = item.title
      frame.append(image)
    }
    // Two landscapes share the first wall, then one portrait per wall.
    photoBays[i < 2 ? 0 : i - 1].append(frame)
  }
  if (floorIndex === 1) updateTargets()
}

let selectedFrame = null
function selectFrame(frame) {
  if (selectedFrame === frame) return
  selectedFrame?.removeAttribute('aria-current')
  selectedFrame = frame
  promptButton.classList.toggle('beside-frame', !!frame)
  if (!frame) {
    promptButton.style.removeProperty('top')
    promptButton.setAttribute('aria-label', 'Choose photo')
    return
  }
  frame.setAttribute('aria-current', 'true')
  promptButton.style.top = koreaWall.offsetTop + frame.offsetTop + frame.offsetHeight / 2 + 'px'
  promptButton.setAttribute('aria-label', 'View ' + frame.querySelector('img').alt)
}

function interactWithStack(first) {
  if (selectedFrame) return selectedFrame.click()
  clearMovement()
  selectFrame(first)
}

function bayCenter(bay) {
  return koreaWall.offsetLeft + bay.offsetLeft + bay.offsetWidth / 2
}

function updateTargets() {
  const bay = $('.telescope')
  koreaTargets = [{bay, action: openBinoculars, center: bayCenter(bay), radius: 135, label: 'Binoculars'}]
  for (const wall of photoBays) {
    const frames = wall.querySelectorAll('button.mount')
    if (!frames.length) continue
    const stacked = frames.length > 1
    koreaTargets.push({
      action: stacked ? () => interactWithStack(frames[0]) : () => frames[0].click(),
      bay: wall, center: bayCenter(wall), radius: wall.offsetWidth / 2,
      label: stacked ? 'Choose photo' : 'View photo'
    })
  }
}

async function loadFloor(exhibit, file) {
  function refresh() {
    if (floorIndex && floorIndex !== exhibit.index) return
    if (dialog.open && ($('#gallery-list') || current >= 0)) gallery()
  }
  exhibit.status = 'Loading photos…'
  refresh()
  try {
    const {photos, selectWalls, errors} = await readPhotos(await file, floors[exhibit.index])
    exhibit.status = errors.length ? 'Could not load photo positions ' + errors.join(', ') + '. Check the public Flickr links.' : ''
    exhibit.photos = photos
    exhibit.selectWalls = selectWalls
    if (exhibit === koreaExhibit && floorIndex === exhibit.index) mountPhotos()
  } catch {
    exhibit.status = 'Could not read ' + exhibit.file
  }
  refresh()
}
for (const exhibit of exhibits) {
  if (useSavedLists) {
    if (savedLists[exhibit.file]) loadFloor(exhibit, savedLists[exhibit.file])
  } else {
    loadFloor(exhibit, fetch('photos/' + exhibit.file, {cache:'no-store'}).then(response => {
      if (!response.ok) throw Error(response.status)
      return response.text()
    }))
  }
}

function travel(index) {
  dialog.close()
  if (index === floorIndex) return
  floorIndex = index
  const korea = index === 1
  roomWidth = korea ? width * 2 : width
  liftX = korea ? 182 : width / 2
  world.classList.toggle('korea',korea)
  world.style.width = roomWidth + 'px'
  if (korea) mountPhotos()
  lift.style.left = (liftX - 80) + 'px'
  promptButton.style.left = liftX + 'px'
  world.setAttribute('aria-label', floors[index])
  $('.brand small').textContent = floors[index]
  $('#gallery span').textContent = korea ? 'View All Korea Photos' : 'View All Photos'
  document.title = 'Moonlight Museum · ' + floors[index]
  x = liftX
  elevation = velocity = 0
  stride = null
  facing = 1
  update(0)
  render()
}
function elevator() {
  const directory = element('div','')
  directory.className = 'directory'
  floors.forEach((name,index)=>{
    const row = element('button','',()=>travel(index))
    row.disabled = index > 1
    row.dataset.floor = index
    row.append(element('b',index+1),element('span',name))
    if (index === floorIndex) row.setAttribute('aria-current','location')
    else row.append(element('em',row.disabled ? 'Closed' : 'Visit'))
    directory.prepend(row)
  })
  lift.classList.add('open')
  dialog.classList.add('elevator')
  panel('Elevator',directory)
}
dialog.onclose = () => {
  // A queued close event can arrive after the next photo has opened.
  if (dialog.open) return
  panKeys.clear()
  lift.classList.remove('open')
  dialog.classList.remove('elevator','binoculars','photo-viewer')
}
lift.onclick = elevator
promptButton.onclick = () => nearby?.()
function clearMovement() {
  selectFrame(null)
  panKeys.clear()
  keys.clear()
  target = null
}
function jump() {
  selectFrame(null)
  if (!elevation && !velocity) {
    velocity = 730
    chime(440)
  }
}
window.addEventListener('blur',clearMovement)
window.addEventListener('keydown',e=>{
  if (e.altKey || e.metaKey || e.ctrlKey) return
  if (dialog.open) {
    if (dialog.classList.contains('binoculars') && ['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)) {
      e.preventDefault()
      panKeys.add(e.code)
      if (!e.repeat) panVista(directionOf(panKeys) * .035)
    }
    if (current>=0 && ['ArrowLeft','ArrowRight'].includes(e.code)) view(current+(e.code==='ArrowLeft'?-1:1))
    return
  }
  if (selectedFrame && ['ArrowUp','ArrowDown','KeyW','KeyS','Enter','Escape'].includes(e.code)) {
    e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Escape') return selectFrame(null)
    if (e.code === 'Enter') return selectedFrame.click()
    const frames = selectedFrame.parentElement.querySelectorAll('button.mount')
    selectFrame(frames[e.code === 'ArrowUp' || e.code === 'KeyW' ? 0 : 1])
  } else if (['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)) {
    selectFrame(null)
    target = null
    keys.add(e.code)
  } else if (['Space','ArrowUp','KeyW'].includes(e.code)) {
    if (!e.repeat) jump()
  } else if (e.code==='KeyE' && nearby && !e.repeat) nearby()
  else return
  e.preventDefault()
})
window.addEventListener('keyup',e=>{
  keys.delete(e.code)
  panKeys.delete(e.code)
})
for (const button of document.querySelectorAll('[data-dir]')) {
  const key = button.dataset.dir==='1'?'ArrowRight':'ArrowLeft'
  button.onpointerdown = e=>{
    selectFrame(null)
    button.setPointerCapture(e.pointerId)
    target = null
    keys.add(key)
  }
  button.onlostpointercapture = ()=>keys.delete(key)
}
$('#jump').onpointerdown = jump
const clamp = (value,min,max)=>Math.max(min,Math.min(max,value))
world.onpointerdown = e=>{
  if (e.target !== world) return
  selectFrame(null)
  target = clamp((e.clientX+camera)/scale,65,roomWidth-65)
}
function resize() {
  if (dialog.open) fitLandscape()
  scale = Math.max(innerHeight/height,innerWidth/width)
  topOffset = (innerHeight-height*scale)*.83
}
window.addEventListener('resize',resize)
resize()
function directionOf(pressed) {
  return Number(pressed.has('ArrowRight') || pressed.has('KeyD')) -
         Number(pressed.has('ArrowLeft') || pressed.has('KeyA'))
}
function update(dt) {
  const direction = directionOf(keys)
  const step = 310*dt
  const before = x
  x = clamp(x+(target===null ? direction*step : clamp(target-x,-step,step)),65,roomWidth-65)
  if (target===x) target=null
  velocity -= 1900*dt
  elevation = Math.max(0,elevation+velocity*dt)
  if (!elevation) velocity=0
  if (x!==before) {
    facing = Math.sign(x-before)
    // Four frames per step, scaled with the character on the Korea floor.
    const stepLength = 66 * (floorIndex === 1 ? 1.7 : 1)
    stride = ((stride ?? 0) + Math.abs(x-before)*4/stepLength)%8
  } else stride = null
  const exhibit = floorIndex === 1 && koreaTargets.find(t => Math.abs(x-t.center) <= t.radius)
  const interaction = elevation ? null : Math.abs(x-liftX)<170 ? elevator : exhibit?.action
  if (interaction !== nearby) {
    selectFrame(null)
    nearby = interaction
    world.querySelector('.in-range')?.classList.remove('in-range')
    if (!nearby) return
    const atLift = nearby === elevator
    const display = atLift ? lift : exhibit.bay
    display.classList.add('in-range')
    promptButton.setAttribute('aria-label', atLift ? 'Open elevator' : exhibit.label)
    promptButton.style.left = (atLift ? liftX : exhibit.center) + 'px'
    promptButton.classList.toggle('at-viewer', nearby === openBinoculars)
    promptButton.classList.toggle('at-photo', !atLift && nearby !== openBinoculars)
  }
}
function render() {
  let focus = floorIndex === 1 ? x : clamp(width/2,x-innerWidth*.33/scale,x+innerWidth*.33/scale)
  // Keep the entire bay and side arrow visible on narrow screens.
  if (selectedFrame) {
    const bay = selectedFrame.parentElement
    const center = bayCenter(bay)
    const margin = Math.max(0, (innerWidth / scale - bay.offsetWidth) / 2)
    focus = clamp(x, center - margin, center + margin)
  }
  camera = clamp(focus*scale-innerWidth/2,0,roomWidth*scale-innerWidth)
  if (floorIndex === 1) {
    // Offset 10% of camera travel in world pixels, anchored at Lotte World Tower.
    const center = (camera + innerWidth/2) / scale
    const screenX = (center - 2694) * .1 * scale - camera
    const snapped = Math.round(screenX * devicePixelRatio) / devicePixelRatio
    skyline.style.transform = `translateX(${(snapped + camera) / scale}px)`
  }
  world.style.transform = `translate(${-camera}px,${topOffset}px) scale(${scale})`
  playerShadow.style.left = (x - playerShadow.width / 2)+'px'
  $('#player').style.transform = `translate(${x-74}px,${floor-148-elevation}px) scaleX(${facing})`
  const frame = elevation ? 0 : Math.floor(stride ?? 8)
  sprite.classList.toggle('idle', frame === 8)
  sprite.style.backgroundPosition = `${-(frame%3)*148}px ${-Math.floor(frame/3)*148}px`
  promptButton.hidden = !nearby
}
let last = performance.now()
function loop(now) {
  const dt = Math.min((now-last)/1000,.05)
  if (!dialog.open) {
    if (floorIndex === 1) twinkle(now, windowLights, stars, cityLights)
    update(dt)
    render()
  } else if (dialog.classList.contains('binoculars')) {
    twinkle(now, vistaLights, vistaStars, vistaCity)
    if (panKeys.size) panVista(directionOf(panKeys) * dt * .36)
  }
  last=now
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
