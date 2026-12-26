'use strict'

// Flickr's oEmbed endpoint supports JSONP on static sites without an API key.
let flickrRequest = 0
const useSavedLists = location.protocol === 'file:' || document.documentElement.hasAttribute('data-static')

// Page, share and image URLs can all refer to the same saved photograph.
function flickrId(url) {
  if (url.hostname.endsWith('.staticflickr.com')) return url.pathname.match(/\/(\d+)_/)?.[1]
  if (/^(www\.|m\.)?flickr\.com$/.test(url.hostname)) {
    return url.pathname.match(/^\/photos\/[^/]+\/(\d+)(?:\/|$)/)?.[1]
  }
  if (url.hostname !== 'flic.kr') return
  const code = url.pathname.match(/^\/p\/([a-zA-Z0-9]+)\/?$/)?.[1]
  if (!code) return
  // Flickr short links encode the numeric ID in base 58.
  const alphabet = '123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'
  let id = 0n
  for (const letter of code) {
    const digit = alphabet.indexOf(letter)
    if (digit < 0) return
    id = id * 58n + BigInt(digit)
  }
  return String(id)
}

async function flickrPhoto(url) {
  const id = flickrId(url)
  const direct = url.hostname.endsWith('.staticflickr.com')
  if (!id && direct) return {src: url.href}
  if (!id) throw Error('Expected a Flickr photo link')

  let photo = flickrCache[id]
  if (!useSavedLists) {
    try {
      const response = await fetch('api/flickr/' + id, {signal: AbortSignal.timeout(12000)})
      if (response.ok) {
        const data = await response.json()
        if (data.src) photo = data
      }
    } catch {
      // Offline or static host. Use the exported metadata or Flickr oEmbed.
    }
  }
  if (direct) return {...photo, src: url.href}
  if (photo) return photo
  url.search = url.hash = ''
  return new Promise((resolve, reject) => {
    const name = 'museumPhoto' + ++flickrRequest
    const script = document.createElement('script')
    const timer = setTimeout(finish, 12000)
    function finish(data) {
      clearTimeout(timer)
      script.remove()
      delete window[name]
      if (data?.type !== 'photo' || !data.url) return reject(Error('Photo unavailable'))
      resolve({src: data.url, title: data.title, caption: data.description, flickr: url.href})
    }
    window[name] = finish
    script.onerror = () => finish()
    const params = new URLSearchParams({format:'json', url:url.href, jsoncallback:name, callback:name})
    script.src = 'https://www.flickr.com/services/oembed/?' + params
    document.head.append(script)
  })
}

async function readPhotos(text, floor) {
  const rows = []
  let orientation = null
  for (const line of text.split(/\r?\n/)) {
    const row = line.trim()
    if (!row || row.startsWith('#')) continue
    if (/^(portrait|landscape)$/i.test(row)) {
      orientation = row.toLowerCase()
      continue
    }
    rows.push({row, orientation})
  }
  const errors = []
  const slots = await Promise.all(rows.map(async ({row}, i) => {
    if (row === '-') return null
    const [link, title, caption] = row.split('|').map(part => part.trim())
    try {
      const url = new URL(link)
      if (!['http:', 'https:'].includes(url.protocol)) throw Error('Invalid link')
      url.protocol = 'https:'
      const photo = await flickrPhoto(url)
      return {...photo, title: title || photo.title || floor + ' ' + (i+1), caption: caption || photo.caption}
    } catch {
      errors.push(i+1)
      return null
    }
  }))
  // Keep gallery order independent of the random wall selection.
  const photos = slots.filter(Boolean)
  const selectWalls = () => orientation
    ? ['landscape', 'portrait'].flatMap(type => {
        const pool = slots.filter((photo, i) => photo && rows[i].orientation === type)
        const pick = () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]
        return [pick(), pick()]
      })
    : slots.slice(0, 4) // Legacy lists use fixed positions, including dashes.
  return {photos, selectWalls, errors: errors.sort((a,b) => a-b)}
}
