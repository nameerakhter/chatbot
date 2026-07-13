declare const __WIDGET_URL__: string
;(function () {
  'use strict'

  const w = window as Window & { __nataChatbotLoaded?: boolean }
  if (w.__nataChatbotLoaded) {
    return
  }
  w.__nataChatbotLoaded = true

  const WIDGET_URL = __WIDGET_URL__
  const ANIM_MS = 280

  const STYLES = `
    #nata-chat-bubble {
      position: fixed;
      bottom: 24px;
      left: 24px;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: oklch(0.6027 0.0929 214.21);
      border: none;
      cursor: pointer;
      z-index: 2147483640;
      box-shadow: 0 4px 16px rgba(0,0,0,.24);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 120ms ease, box-shadow 120ms ease;
      outline: none;
      padding: 0;
    }
    #nata-chat-bubble:hover {
      transform: scale(1.08);
      box-shadow: 0 6px 20px rgba(0,0,0,.32);
    }
    #nata-chat-panel {
      position: fixed;
      bottom: 92px;
      left: 24px;
      width: min(400px, calc(100vw - 48px));
      height: min(600px, calc(100vh - 108px));
      border: none;
      border-radius: 16px;
      box-shadow: 0 8px 40px rgba(0,0,0,.20);
      z-index: 2147483641;
      opacity: 0;
      pointer-events: none;
      transform: translateY(12px) scale(.97);
      transition: opacity ${ANIM_MS}ms ease, transform ${ANIM_MS}ms ease;
    }
    #nata-chat-panel.nata-open {
      opacity: 1;
      pointer-events: auto;
      transform: translateY(0) scale(1);
    }
    @media (max-width: 480px) {
      #nata-chat-panel {
        width: 100%;
        height: 100%;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        border-radius: 0;
      }
      #nata-chat-bubble.nata-panel-open {
        display: none;
      }
    }
  `

  const CHAT_SVG =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6V2H8"/><path d="M15 11v2"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M20 16a2 2 0 0 1-2 2H8.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 4 20.286V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/><path d="M9 11v2"/></svg>'

  const CLOSE_SVG =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" stroke="white" stroke-width="2.5" stroke-linecap="round"/><line x1="6" y1="6" x2="18" y2="18" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>'

  const styleEl = document.createElement('style')
  styleEl.textContent = STYLES
  document.head.appendChild(styleEl)

  const bubble = document.createElement('button')
  bubble.id = 'nata-chat-bubble'
  bubble.setAttribute('aria-label', 'Open NATA chatbot')
  bubble.setAttribute('type', 'button')
  bubble.innerHTML = CHAT_SVG
  document.body.appendChild(bubble)

  let iframe: HTMLIFrameElement | null = null
  let isOpen = false

  function getLang(): string {
    const lang = new URLSearchParams(window.location.search).get('lang') ?? 'en'
    return lang === 'hi' ? 'hi' : 'en'
  }

  function createIframe(): HTMLIFrameElement {
    const el = document.createElement('iframe')
    el.id = 'nata-chat-panel'
    el.setAttribute('loading', 'lazy')
    el.setAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox',
    )
    el.title = 'NATA Chatbot'
    el.src = `${WIDGET_URL}/chatbot/widget?lang=${getLang()}`
    document.body.appendChild(el)
    return el
  }

  function open(): void {
    if (!iframe) {
      iframe = createIframe()
      void iframe.offsetWidth
    }
    iframe.classList.add('nata-open')
    bubble.classList.add('nata-panel-open')
    bubble.setAttribute('aria-label', 'Close NATA chatbot')
    bubble.innerHTML = CLOSE_SVG
    isOpen = true
  }

  function close(): void {
    iframe?.classList.remove('nata-open')
    bubble.classList.remove('nata-panel-open')
    bubble.setAttribute('aria-label', 'Open NATA chatbot')
    bubble.innerHTML = CHAT_SVG
    isOpen = false
  }

  bubble.addEventListener('click', () => (isOpen ? close() : open()))

  window.addEventListener('message', (e) => {
    if (e.data === 'nata:close') close()
  })

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) close()
  })
})()
