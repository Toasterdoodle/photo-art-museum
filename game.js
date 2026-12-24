'use strict'
const $ = selector => document.querySelector(selector)
const world = $('#world'), sprite = $('#sprite'), promptButton = $('#prompt')
const dialog = $('dialog'), content = $('#content')
const width = 1672, height = 941, floor = 834
// Keep all cast shadows on the floor, below every prop.
const shadows = $('#floor-shadows canvas')
shadows.width = width
shadows.height = height
const ink = shadows.getContext('2d')
ink.fillStyle = '#392447'
for (const prop of world.querySelectorAll('#sculptures img, #lanterns img')) {
  const lantern = prop.parentElement.id === 'lanterns'
  const center = lantern ? prop.offsetLeft + prop.offsetWidth / 2 : prop.offsetLeft
  const size = prop.offsetHeight
  const base = prop.offsetTop + size - (lantern ? 4 : 2)
  const direction = Math.sign(center - width / 2)
  const length = size * (lantern ? .82 : .9)
  // Continuous outlines let the canvas antialias the shallow edges.
  const profile = lantern
    ? [[0,.038],[.24,.038],[.28,.021],[.65,.021],[.7,.038],[.8,.038],[1,0]]
    : [[0,.048],[.8,.048],[1,0]]
  ink.beginPath()
  for (const side of [-1, 1]) {
    for (const [t, radius] of side < 0 ? profile : [...profile].reverse()) {
      const distance = length * t
      ink.lineTo(center + direction * distance, base - 6 + distance * .17 + side * size * radius)
    }
  }
  ink.closePath()
  ink.fill()
}

const frames = [59,343,1115,1399]
const artWidth = 215, artHeight = 135, artTop = 460
const keys = new Set()
let x = width / 2, elevation = 0, velocity = 0, facing = 1, stride = 0
let target = null, nearby = false, current = -1, scale, camera, topOffset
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
function picture(index) {
  if (!collection[index].src) {
    const canvas = document.createElement('canvas')
    canvas.width = artWidth
    canvas.height = artHeight
    canvas.setAttribute('aria-label', collection[index].title)
    const draw = () => canvas.getContext('2d').drawImage(lobby,-frames[index],-artTop)
    if (lobby.complete) draw()
    else lobby.addEventListener('load',draw,{once:true})
    return canvas
  }
  const image = new Image()
  image.alt = collection[index].title
  image.src = collection[index].src
  return image
}
// Use the original sample artwork only in the portfolio viewer.
const lobby = new Image()
lobby.src = 'assets/lobby.png'
function panel(title, body, index=-1) {
  clearMovement()
  current = index
  content.replaceChildren(element('h2',title),body)
  if (!dialog.open) dialog.showModal()
  $('#close').focus()
  chime(784)
}
function gallery() {
  const grid = element('div','')
  grid.className = 'grid'
  collection.forEach((item,i) => {
    const button = element('button',item.title,()=>view(i))
    button.prepend(picture(i))
    grid.append(button)
  })
  panel('Gallery',grid)
}
function view(index) {
  const i = (index+collection.length)%collection.length
  const figure = element('figure',''), image = picture(i)
  image.className = 'photo'
  const controls = element('div','')
  controls.className = 'controls'
  controls.append(element('button','← Prev',()=>view(i-1)),element('button','Gallery',gallery),element('button','Next →',()=>view(i+1)))
  figure.append(image)
  if (collection[i].caption || !collection[i].src) figure.append(element('p',collection[i].caption || 'Sample illustration'))
  figure.append(controls)
  panel(collection[i].title,figure,i)
}
$('#gallery').onclick = gallery
$('#help').onclick = () => panel('How to play',element('p','Walk with ← → or A and D, or tap the floor to move. Jump with Space, W, or ↑. Press E near the central elevator or tap its doors to see the floor directory. Open Gallery to view photos. Use the arrow keys to browse and Escape to return to the lobby.'))
$('#close').onclick = () => dialog.close()
dialog.onclick = e => {if (e.target === dialog && !dialog.matches(':hover')) dialog.close()}
const lift = $('#lift')
const floors = ['Main Lobby', 'Street Photography', 'Portraits', 'Landscapes']
function elevator() {
  const directory = element('div','')
  directory.className = 'directory'
  floors.forEach((name,index)=>{
    const row = element('button','',()=>dialog.close())
    row.disabled = index !== 0
    row.append(element('b',index+1),element('span',name),element('em',index ? 'Closed' : 'You are here'))
    directory.prepend(row)
  })
  lift.classList.add('open')
  dialog.classList.add('elevator')
  panel('Elevator',directory)
}
dialog.onclose = () => {
  lift.classList.remove('open')
  dialog.classList.remove('elevator')
}
lift.onclick = promptButton.onclick = elevator
function clearMovement() {
  keys.clear()
  target = null
}
function jump() {
  if (!elevation && !velocity) {
    velocity = 730
    chime(440)
  }
}
window.addEventListener('blur',clearMovement)
window.addEventListener('keydown',e=>{
  if (e.altKey || e.metaKey || e.ctrlKey) return
  if (dialog.open) {
    if (current>=0 && ['ArrowLeft','ArrowRight'].includes(e.code)) view(current+(e.code==='ArrowLeft'?-1:1))
    return
  }
  if (['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)) {
    target = null
    keys.add(e.code)
  } else if (['Space','ArrowUp','KeyW'].includes(e.code)) {
    if (!e.repeat) jump()
  } else if (e.code==='KeyE' && nearby && !e.repeat) elevator()
  else return
  e.preventDefault()
})
window.addEventListener('keyup',e=>keys.delete(e.code))
for (const button of document.querySelectorAll('[data-dir]')) {
  const key = button.dataset.dir==='1'?'ArrowRight':'ArrowLeft'
  button.onpointerdown = e=>{
    button.setPointerCapture(e.pointerId)
    target = null
    keys.add(key)
  }
  button.onlostpointercapture = ()=>keys.delete(key)
}
$('#jump').onpointerdown = jump
const clamp = (value,min,max)=>Math.max(min,Math.min(max,value))
world.onpointerdown = e=>{
  if (e.target===world) target = clamp((e.clientX+camera)/scale,65,width-65)
}
function resize() {
  scale = Math.max(innerHeight/height,innerWidth/width)
  topOffset = (innerHeight-height*scale)*.83
}
window.addEventListener('resize',resize)
resize()
function update(dt) {
  const direction = Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'))
  const step = 310*dt
  const before = x
  x = clamp(x+(target===null ? direction*step : clamp(target-x,-step,step)),65,width-65)
  if (target===x) target=null
  velocity -= 1900*dt
  elevation = Math.max(0,elevation+velocity*dt)
  if (!elevation) velocity=0
  if (x!==before) {
    facing = Math.sign(x-before)
    stride = (stride+dt*11)%8
  } else stride=0
  nearby = Math.abs(x-width/2)<170 && !elevation
}
function render() {
  const focus = clamp(width/2,x-innerWidth*.33/scale,x+innerWidth*.33/scale)
  camera = clamp(focus*scale-innerWidth/2,0,width*scale-innerWidth)
  world.style.transform = `translate(${-camera}px,${topOffset}px) scale(${scale})`
  $('#shadow').style.left = (x-36)+'px'
  $('#player').style.transform = `translate(${x-74}px,${floor-148-elevation}px) scaleX(${facing})`
  const frame = elevation ? 2 : Math.floor(stride)
  // The generated sheet has extra horizontal padding at its outer edges.
  sprite.style.backgroundPosition = `${-10-(frame%4)*139}px ${frame>=4?-143:3}px`
  promptButton.hidden = !nearby
}
let last = performance.now()
function loop(now) {
  if (!dialog.open) {
    update(Math.min((now-last)/1000,.05))
    render()
  }
  last=now
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
