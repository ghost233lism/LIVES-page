import './chapters.css'

export function initChapters() {
  const strip = document.querySelector('#strip')
  if (strip) bindStrip(strip)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver) return

  // Observe each beat separately so reading at a normal pace never starts
  // a long sequence of animations below the fold.
  const entrances = document.querySelectorAll(`
    .section-start, #galleryWipe, .gallery-notes, #strip, .rs-intro,
    .rs-preview, .rs-steps li, .rs-scroll, .rs-notes`)
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      observer.unobserve(target)
      if (target.matches(':focus-within')) continue
      target.classList.add('chapter-in')
      setTimeout(() => target.classList.remove('chapter-in'), 1100)
    }
  })
  for (const node of entrances) observer.observe(node)
}

function bindStrip(strip) {
  const buttons = [...strip.querySelectorAll('button')]
  if (!buttons.length) return
  for (const [i, button] of buttons.entries()) {
    button.style.setProperty('--frame-index', i)
    button.querySelector('video').draggable = false
  }
  let press, preview, autoScroll, suppressClick = false

  // Preview under the pointer. Commit on release so crossing several
  // frames doesn't start several video requests or reset playback.
  function frameAtPointer() {
    const x = press.x - strip.getBoundingClientRect().left + strip.scrollLeft
    const pitch = buttons[1].offsetLeft - buttons[0].offsetLeft
    const index = Math.round((x - buttons[0].offsetWidth / 2) / pitch)
    const target = buttons[Math.max(0, Math.min(index, buttons.length - 1))]
    if (preview === target) return
    preview?.classList.remove('strip-target')
    preview = target
    target.classList.add('strip-target')
  }

  function glide() {
    const { left, right } = strip.getBoundingClientRect()
    const edge = Math.min(54, strip.clientWidth * .14)
    const speed = Math.max(0, press.x - right + edge) - Math.max(0, left + edge - press.x)
    const before = strip.scrollLeft
    strip.scrollLeft += Math.max(-14, Math.min(14, speed / 4))
    frameAtPointer()
    autoScroll = before !== strip.scrollLeft ? requestAnimationFrame(glide) : null
  }

  strip.addEventListener('pointerdown', event => {
    suppressClick = false
    if (!event.isPrimary || event.button !== 0) return
    // Leave native momentum scrolling, taps and pinch-zoom intact on phones.
    if (event.pointerType === 'touch' && strip.scrollWidth > strip.clientWidth) return
    press = { id: event.pointerId, start: event.clientX, x: event.clientX }
    const button = event.target.closest('button')
    ;(button || strip).setPointerCapture(event.pointerId)
  })
  strip.addEventListener('pointermove', event => {
    if (press?.id !== event.pointerId) return
    if (!preview && Math.abs(event.clientX - press.start) < 6) return
    press.x = event.clientX
    strip.classList.remove('chapter-in')
    strip.classList.add('strip-drag')
    if (!autoScroll) glide()
  })
  function release(event) {
    if (press?.id !== event.pointerId) return
    press = null
    cancelAnimationFrame(autoScroll)
    autoScroll = null
    if (!preview) return
    const target = preview
    preview = null
    strip.classList.remove('strip-drag')
    target.classList.remove('strip-target')
    if (event.type === 'pointerup') {
      suppressClick = true
      target.click()
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    strip.addEventListener(type, release)
  }
  strip.addEventListener('click', event => {
    if (suppressClick && event.detail > 0) {
      event.preventDefault()
      event.stopPropagation()
      suppressClick = false
    }
  }, true)
  strip.addEventListener('keydown', event => {
    const index = buttons.indexOf(event.target)
    if (index < 0) return
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: buttons.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const target = buttons[(next + buttons.length) % buttons.length]
    target.focus({ preventScroll: true })
    target.click()
  })
}
