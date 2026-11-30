import './style.css'
import { initNeuralCore } from './core'
import { initLang, langMarkup } from './lang'

/* ------------------------------------------------------------------
   Types & data
   ------------------------------------------------------------------ */

type Tone = 'violet' | 'cyan' | 'ember'

type Signal = {
  label: string
  value: number
  tone: Tone
}

type DecisionRecord = {
  caseId: string
  date: string
  short: string
  verdict: string
  tone: Tone
  confidence: number
  flow: string
  structure: string
  momentum: string
  context: string
  risk: string
  reason: string
  marker: string
  seed: number
  drift: number
  markerIndex: number
  signals: Signal[]
}

const records: DecisionRecord[] = [
  {
    caseId: '014',
    date: '14 Mar',
    short: 'Long',
    verdict: 'LONG',
    tone: 'violet',
    confidence: 88,
    flow: 'Institutional accumulation',
    structure: 'Higher lows into resistance',
    momentum: 'Aligned, not extended',
    context: 'Supportive',
    risk: 'Defined · invalidation set',
    reason: 'Flow and structure agree. Risk is defined before entry.',
    marker: 'SETUP',
    seed: 41,
    drift: 0.0014,
    markerIndex: 47,
    signals: [
      { label: 'Flow', value: 88, tone: 'violet' },
      { label: 'Structure', value: 82, tone: 'violet' },
      { label: 'Momentum', value: 76, tone: 'cyan' },
      { label: 'Risk', value: 84, tone: 'cyan' },
    ],
  },
  {
    caseId: '027',
    date: '02 Apr',
    short: 'Short',
    verdict: 'SHORT',
    tone: 'cyan',
    confidence: 84,
    flow: 'Distribution',
    structure: 'Lower highs, trend intact',
    momentum: 'Aligned',
    context: 'Clear',
    risk: 'Defined · invalidation set',
    reason: 'Distribution and structure agree. The path is clear and the risk is small.',
    marker: 'BREAK',
    seed: 77,
    drift: -0.0026,
    markerIndex: 50,
    signals: [
      { label: 'Flow', value: 86, tone: 'cyan' },
      { label: 'Structure', value: 80, tone: 'violet' },
      { label: 'Momentum', value: 78, tone: 'cyan' },
      { label: 'Risk', value: 74, tone: 'violet' },
    ],
  },
  {
    caseId: '041',
    date: '19 May',
    short: 'Wait',
    verdict: 'WAIT',
    tone: 'ember',
    confidence: 71,
    flow: 'Mixed',
    structure: 'Compression, no direction',
    momentum: 'Flat',
    context: 'Event risk ahead',
    risk: 'No position',
    reason: 'A range is not a setup. Patience is the position.',
    marker: 'RANGE',
    seed: 19,
    drift: 0,
    markerIndex: 40,
    signals: [
      { label: 'Flow', value: 42, tone: 'ember' },
      { label: 'Structure', value: 38, tone: 'ember' },
      { label: 'Momentum', value: 45, tone: 'ember' },
      { label: 'Risk', value: 90, tone: 'cyan' },
    ],
  },
]

/* ------------------------------------------------------------------
   Chart geometry
   ------------------------------------------------------------------ */

function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function makeCloses(seed: number, drift: number, count: number, start = 0.5) {
  const random = seeded(seed)
  const closes: number[] = []
  let price = start

  for (let i = 0; i < count; i++) {
    price += drift + Math.sin(i / 4.6) * 0.012 + (random() - 0.5) * 0.045
    price = Math.max(0.12, Math.min(0.88, price))
    closes.push(price)
  }

  return closes
}

type Box = { x0: number; x1: number; y0: number; y1: number }

function candleLayer(closes: number[], box: Box, seed: number) {
  const step = (box.x1 - box.x0) / Math.max(1, closes.length - 1)
  const y = (price: number) => box.y0 + (1 - price) * (box.y1 - box.y0)
  const x = (index: number) => box.x0 + index * step
  const random = seeded(seed + 99)

  let candles = ''

  for (let i = 0; i < closes.length; i++) {
    const open = i === 0 ? closes[0]! : closes[i - 1]!
    const close = closes[i]!
    const high = Math.min(0.97, Math.max(open, close) + random() * 0.018)
    const low = Math.max(0.03, Math.min(open, close) - random() * 0.018)
    const up = close >= open
    const cx = x(i)
    const bodyWidth = Math.max(2.2, step * 0.5)
    const top = y(Math.max(open, close))
    const bottom = y(Math.min(open, close))

    candles += `<line x1="${cx.toFixed(1)}" y1="${y(high).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${y(low).toFixed(1)}" class="candle-wick ${up ? 'is-up' : 'is-down'}"/>`
    candles += `<rect x="${(cx - bodyWidth / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bodyWidth.toFixed(1)}" height="${Math.max(1.3, bottom - top).toFixed(1)}" class="candle-body ${up ? 'is-up' : 'is-down'}"/>`
  }

  const line = closes
    .map((close, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(close).toFixed(1)}`)
    .join(' ')

  return { candles, line, x, y }
}

function decisionChartMarkup(record: DecisionRecord) {
  const closes = makeCloses(record.seed, record.drift, 64, 0.5)
  const layer = candleLayer(closes, { x0: 24, x1: 720, y0: 30, y1: 320 }, record.seed)
  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const resistanceY = layer.y(max)
  const supportY = layer.y(min)
  const markerIndex = Math.min(record.markerIndex, closes.length - 1)
  const markerX = layer.x(markerIndex)
  const markerY = layer.y(closes[markerIndex]!)
  const last = closes[closes.length - 1]!
  const lastX = layer.x(closes.length - 1)
  const lastY = layer.y(last)

  const grid = [0, 1, 2, 3, 4]
    .map((index) => {
      const y = 70 + index * 62
      return `<line x1="0" y1="${y}" x2="720" y2="${y}"></line>`
    })
    .join('')

  return `<svg viewBox="0 0 760 360" role="img" aria-label="Illustrative market structure chart for case ${record.caseId}">
    <g class="chart-grid">${grid}</g>
    <line class="chart-level" x1="0" y1="${resistanceY.toFixed(1)}" x2="720" y2="${resistanceY.toFixed(1)}"></line>
    <line class="chart-level chart-level--support" x1="0" y1="${supportY.toFixed(1)}" x2="720" y2="${supportY.toFixed(1)}"></line>
    <text class="chart-label chart-label--resistance" x="0" y="${(resistanceY - 6).toFixed(1)}">RESISTANCE</text>
    <text class="chart-label chart-label--support" x="0" y="${(supportY + 12).toFixed(1)}">SUPPORT</text>
    <g class="chart-candles">${layer.candles}</g>
    <path class="chart-line" pathLength="1" d="${layer.line}"></path>
    <line class="chart-crosshair" x1="${markerX.toFixed(1)}" y1="20" x2="${markerX.toFixed(1)}" y2="332"></line>
    <circle class="chart-marker-pulse" cx="${markerX.toFixed(1)}" cy="${markerY.toFixed(1)}" r="4"></circle>
    <circle class="chart-marker" cx="${markerX.toFixed(1)}" cy="${markerY.toFixed(1)}" r="4"></circle>
    <circle class="chart-end" cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="3"></circle>
    <text class="chart-label chart-label--support" x="${(markerX - 8).toFixed(1)}" y="${(markerY - 12).toFixed(1)}" text-anchor="end">${record.marker}</text>
  </svg>`
}

type Ohlc = [number, number, number, number, number]

type Market = {
  id: string
  symbol: string
  name: string
  badge: string
  kind: 'crypto' | 'fx'
  coinId?: string
  base?: string
  quote?: string
  digits: number
}

const liveMarkets: Market[] = [
  { id: 'btc', symbol: 'BTC/USD', name: 'Bitcoin / US Dollar', badge: 'BTC', kind: 'crypto', coinId: 'bitcoin', digits: 2 },
  { id: 'eth', symbol: 'ETH/USD', name: 'Ethereum / US Dollar', badge: 'ETH', kind: 'crypto', coinId: 'ethereum', digits: 2 },
  { id: 'sol', symbol: 'SOL/USD', name: 'Solana / US Dollar', badge: 'SOL', kind: 'crypto', coinId: 'solana', digits: 2 },
  { id: 'eur', symbol: 'EUR/USD', name: 'Euro / US Dollar', badge: 'FX', kind: 'fx', base: 'EUR', quote: 'USD', digits: 4 },
  { id: 'gbp', symbol: 'GBP/USD', name: 'British Pound / US Dollar', badge: 'FX', kind: 'fx', base: 'GBP', quote: 'USD', digits: 4 },
  { id: 'jpy', symbol: 'USD/JPY', name: 'US Dollar / Japanese Yen', badge: 'FX', kind: 'fx', base: 'USD', quote: 'JPY', digits: 3 },
]

const formatters = new Map<number, Intl.NumberFormat>()
function formatPrice(value: number, digits: number) {
  let formatter = formatters.get(digits)
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
    formatters.set(digits, formatter)
  }
  return formatter.format(value)
}

function terminalChartMarkup(candles: Ohlc[], symbol: string, digits: number) {
  const lows = candles.map((candle) => candle[3]!)
  const highs = candles.map((candle) => candle[2]!)
  const min = Math.min(...lows)
  const max = Math.max(...highs)
  const spread = max - min || max * 0.001
  const lo = min - spread * 0.08
  const hi = max + spread * 0.08
  const y = (value: number) => 10 + (1 - (value - lo) / (hi - lo)) * 190
  const x = (index: number) => 8 + (index / Math.max(1, candles.length - 1)) * 644
  const bodyWidth = Math.max(2, Math.min(7, 644 / candles.length / 2))

  const grid = [0, 1, 2, 3]
    .map((index) => `<line x1="0" y1="${26 + index * 56}" x2="720" y2="${26 + index * 56}"/>`)
    .join('')

  const bars = candles
    .map((candle, index) => {
      const [, open, high, low, close] = candle
      const up = close >= open
      const cx = x(index)
      const top = y(Math.max(open, close))
      const bottom = y(Math.min(open, close))
      return `<line x1="${cx.toFixed(1)}" y1="${y(high).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${y(low).toFixed(1)}" class="candle-wick ${up ? 'is-up' : 'is-down'}"/><rect x="${(cx - bodyWidth / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bodyWidth.toFixed(1)}" height="${Math.max(1.4, bottom - top).toFixed(1)}" class="candle-body ${up ? 'is-up' : 'is-down'}"/>`
    })
    .join('')

  const line = candles
    .map((candle, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(candle[4]!).toFixed(1)}`)
    .join(' ')
  const last = candles[candles.length - 1]!

  return `<svg viewBox="0 0 720 220" preserveAspectRatio="none" role="img" aria-label="Live ${symbol} price chart, last 24 hours">
    <g class="chart-grid">${grid}</g>
    <line class="chart-level" x1="0" y1="${y(max).toFixed(1)}" x2="658" y2="${y(max).toFixed(1)}"/>
    <text class="chart-label chart-label--resistance" x="662" y="${(y(max) + 3).toFixed(1)}">${formatPrice(max, digits)}</text>
    <line class="chart-level chart-level--support" x1="0" y1="${y(min).toFixed(1)}" x2="658" y2="${y(min).toFixed(1)}"/>
    <text class="chart-label chart-label--support" x="662" y="${(y(min) + 3).toFixed(1)}">${formatPrice(min, digits)}</text>
    <g class="chart-candles">${bars}</g>
    <path class="chart-line" pathLength="1" d="${line}"></path>
    <circle class="chart-end" cx="${x(candles.length - 1).toFixed(1)}" cy="${y(last[4]!).toFixed(1)}" r="3.5"/>
  </svg>`
}

function fxChartMarkup(values: number[], symbol: string, digits: number) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const spread = max - min || max * 0.0001
  const lo = min - spread * 0.12
  const hi = max + spread * 0.12
  const y = (value: number) => 14 + (1 - (value - lo) / (hi - lo)) * 182
  const x = (index: number) => 8 + (index / Math.max(1, values.length - 1)) * 644

  const grid = [0, 1, 2, 3]
    .map((index) => `<line x1="0" y1="${26 + index * 56}" x2="720" y2="${26 + index * 56}"/>`)
    .join('')
  const line = values
    .map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`)
    .join(' ')
  const area = `${line} L${x(values.length - 1).toFixed(1)} 210 L${x(0).toFixed(1)} 210 Z`

  return `<svg viewBox="0 0 720 220" preserveAspectRatio="none" role="img" aria-label="Live ${symbol} rate chart, last 10 days">
    <g class="chart-grid">${grid}</g>
    <line class="chart-level" x1="0" y1="${y(max).toFixed(1)}" x2="658" y2="${y(max).toFixed(1)}"/>
    <text class="chart-label chart-label--resistance" x="662" y="${(y(max) + 3).toFixed(1)}">${formatPrice(max, digits)}</text>
    <line class="chart-level chart-level--support" x1="0" y1="${y(min).toFixed(1)}" x2="658" y2="${y(min).toFixed(1)}"/>
    <text class="chart-label chart-label--support" x="662" y="${(y(min) + 3).toFixed(1)}">${formatPrice(min, digits)}</text>
    <path class="chart-area" d="${area}"></path>
    <path class="chart-line chart-line--fx" pathLength="1" d="${line}"></path>
    <circle class="chart-end" cx="${x(values.length - 1).toFixed(1)}" cy="${y(values[values.length - 1]!).toFixed(1)}" r="3.5"/>
  </svg>`
}

/* ------------------------------------------------------------------
   Page
   ------------------------------------------------------------------ */

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('Missing #app')

app.innerHTML = `
<a class="skip-link" href="#intelligence">Skip to content</a>
<div class="scroll-progress" aria-hidden="true"><span data-progress></span></div>

<header class="topbar" data-header>
  <div class="wrap topbar__inner">
    <a class="brand" href="#top" aria-label="ỌGBỌN — back to top">
      <svg class="brand__bolt" aria-hidden="true"><use href="#bolt"></use></svg>
      <span class="brand__word">ỌGBỌN</span>
      <span class="brand__slash" aria-hidden="true">/</span>
      <span class="brand__desc">AI Brokerage</span>
    </a>
    <nav class="nav" aria-label="Primary">
      <a href="#intelligence">Platform</a>
      <a href="#decisions">Decisions</a>
      <a href="#human">Control</a>
    </nav>
    <div class="topbar__end">
      <span class="status"><i class="status__dot" aria-hidden="true"></i>System online</span>
      <span class="topbar__clock"><b data-clock>--:--</b> UTC</span>
      ${langMarkup}
      <a class="topbar__access" href="/access.html">Enter system</a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" data-menu-btn>
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
        <span class="sr-only">Open menu</span>
      </button>
    </div>
  </div>
</header>

<div class="menu" id="menu" aria-hidden="true" data-menu>
  <nav class="menu__nav" aria-label="Mobile">
    <a href="#intelligence"><span>01</span> Platform</a>
    <a href="#decisions"><span>02</span> Decisions</a>
    <a href="#human"><span>03</span> Control</a>
    <a href="/access.html"><span>04</span> Enter system</a>
  </nav>
  <div class="menu__foot">
    <span>Private node</span>
    <span data-clock>--:--</span>
  </div>
</div>

<main id="top">
  <section class="hero">
    <div class="hero__art" aria-hidden="true"></div>
    <div class="hero__veil" aria-hidden="true"></div>

    <div class="wrap hero__inner">
      <div class="hero__copy">
        <p class="kicker">
          <span class="kicker__dot" aria-hidden="true"></span>
          Private AI brokerage
          <span class="kicker__tag">By invitation</span>
        </p>
        <h1 class="hero__title">
          Trade with <em>clarity.</em>
        </h1>
        <p class="hero__sub">
          ỌGBỌN reads the market, frames the risk, and prepares each trade.
          Every decision stays with you.
        </p>
        <div class="hero__actions">
          <a class="btn btn--primary" href="/access.html">
            <span>Enter system</span>
            <span class="btn__arrow" aria-hidden="true">→</span>
          </a>
          <a class="btn btn--ghost" href="/request.html">
            <span>Request access</span>
            <span class="btn__arrow" aria-hidden="true">→</span>
          </a>
        </div>
      </div>

      <div class="hero__core">
        <div class="terminal" aria-label="Live ỌGBỌN terminal">
          <div class="terminal__bar">
            <span class="terminal__title"><i aria-hidden="true"></i>ỌGBỌN <span>/ Terminal</span></span>
            <span class="terminal__tag">Live markets</span>
          </div>
          <div class="terminal__instrument">
            <div class="terminal__pair">
              <span class="terminal__pair-badge" data-live-badge>BTC</span>
              <span class="terminal__pair-name"><strong data-live-symbol>BTC/USD</strong><span data-live-name>Bitcoin / US Dollar</span></span>
              <button class="terminal__pair-select" type="button" data-market-toggle aria-expanded="false" aria-controls="terminal-market-menu" aria-label="Choose another market">
                <svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4"/></svg>
              </button>
              <div class="terminal__market-menu" id="terminal-market-menu" data-market-menu hidden>
                ${(['crypto', 'fx'] as const)
                  .map(
                    (kind) => `<span class="terminal__market-menu-title">${kind === 'crypto' ? 'Crypto' : 'FX'}</span>
                    ${liveMarkets
                      .filter((market) => market.kind === kind)
                      .map(
                        (market, index) => `<button class="terminal__market-option${index === 0 && kind === 'crypto' ? ' is-active' : ''}" type="button" aria-pressed="${index === 0 && kind === 'crypto'}" data-market-id="${market.id}"><i aria-hidden="true"></i><b>${market.symbol}</b><span>${market.name}</span></button>`,
                      )
                      .join('')}`,
                  )
                  .join('')}
              </div>
            </div>
            <div class="terminal__price"><strong data-live-price>—</strong><span data-live-change>—</span></div>
          </div>
          <div class="terminal__chart" data-terminal-chart aria-label="Live BTC/USD chart" role="img"></div>
          <div class="terminal__signal">
            <div class="terminal__signal-head">
              <span>Market snapshot</span>
              <span data-live-source>Source: CoinGecko</span>
            </div>
            <div class="terminal__signal-main">
              <span class="terminal__signal-k">Session</span>
              <strong class="terminal__signal-v" data-live-session>—</strong>
              <span class="terminal__signal-conf"><span class="terminal__signal-k" data-live-period>24h change</span><strong data-live-change-main>—</strong></span>
            </div>
            <div class="terminal__levels">
              <div><span data-live-level-1>Open</span><b data-live-open>—</b></div>
              <div><span data-live-level-2>High</span><b data-live-high>—</b></div>
              <div><span data-live-level-3>Low</span><b data-live-low>—</b></div>
            </div>
            <p class="terminal__reason" data-live-reason>Live 30-minute candles. Refreshed every 60 seconds.</p>
            <div class="terminal__signal-foot">
              <span><i aria-hidden="true"></i><span data-live-status>—</span></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <div class="wrap">
    <div class="trustbar" data-reveal>
      <div class="trustbar__item">
        <span class="trustbar__k">01 · Read</span>
        <span class="trustbar__v">Live market context</span>
      </div>
      <div class="trustbar__item">
        <span class="trustbar__k">02 · Reason</span>
        <span class="trustbar__v">Evidence, not noise</span>
      </div>
      <div class="trustbar__item">
        <span class="trustbar__k">03 · Risk</span>
        <span class="trustbar__v">Defined before entry</span>
      </div>
      <div class="trustbar__item">
        <span class="trustbar__k">04 · Decide</span>
        <span class="trustbar__v">Always in your hands</span>
      </div>
    </div>
  </div>

  <section class="section intelligence" id="intelligence">
    <div class="wrap">
      <div class="section__head section__head--split" data-reveal>
        <div>
          <p class="eyebrow"><span>01</span> The platform</p>
          <h2 class="section__title">A clearer view of <em>every decision.</em></h2>
        </div>
        <p class="section__lead">
          Flow, structure, momentum, risk. Read live, explained plain.
        </p>
      </div>

      <div class="ratio" data-reveal>
        <div class="ratio__cell">
          <span class="ratio__v">90<small>%</small></span>
          <span class="ratio__k">The AI</span>
          <p>Does the reading before you look.</p>
        </div>
        <span class="ratio__op" aria-hidden="true">+</span>
        <div class="ratio__cell">
          <span class="ratio__v">10<small>%</small></span>
          <span class="ratio__k">You</span>
          <p>Your read. The part no model has.</p>
        </div>
        <span class="ratio__op" aria-hidden="true">=</span>
        <div class="ratio__cell ratio__cell--total">
          <span class="ratio__v">100<small>%</small></span>
          <span class="ratio__k">The call</span>
          <p>Clear enough to act on.</p>
        </div>
      </div>

      <div class="workflow" data-reveal>
        <article class="workflow__card">
          <span class="workflow__num">Step 01</span>
          <h3>The market is read</h3>
          <p>Institutional flow, structure, momentum, and context are weighed in real time.</p>
        </article>
        <article class="workflow__card">
          <span class="workflow__num">Step 02</span>
          <h3>The case is built</h3>
          <p>You get a verdict, the evidence behind it, and the exact level that invalidates it.</p>
        </article>
        <article class="workflow__card">
          <span class="workflow__num">Step 03</span>
          <h3>You make the call</h3>
          <p>No order is sent until you approve it. You choose whether, when, and how much to trade.</p>
        </article>
      </div>

      <div class="manifesto" data-reveal>
        <p>Not a signal feed. Not a black box. <em>A reasoned view of the market.</em></p>
        <p>No copied calls. No blind execution.</p>
      </div>
    </div>
  </section>

  <section class="section decisions" id="decisions">
    <div class="wrap">
      <div class="section__head section__head--split" data-reveal>
        <div>
          <p class="eyebrow"><span>02</span> Decision records</p>
          <h2 class="section__title">The case, <em>not the call.</em></h2>
        </div>
        <p class="section__lead">Three illustrative records. Evidence, risk, reasoning.</p>
      </div>

      <div class="case-tabs" role="tablist" aria-label="Decision records" data-tabs></div>

      <article class="case" id="case" role="tabpanel" aria-live="polite" data-panel>
        <div class="case__chart">
          <div class="case__chart-head">
            <span>Market · Structure</span>
            <span class="case__flag">Read-only analysis</span>
            <span data-field="caseId"></span>
          </div>
          <div class="case__chart-body" data-chart></div>
          <div class="case__chart-foot">
            <span>Real-time flow</span>
            <span>Reasoning trace</span>
          </div>
        </div>

        <div class="case__readout">
          <div class="case__verdict">
            <span class="case__verdict-k">Verdict</span>
            <strong class="case__verdict-v" data-field="verdict"></strong>
            <span class="case__verdict-c" data-field="confidence"></span>
          </div>

          <div class="case__signals" data-signals></div>

          <dl class="case__rows">
            <div class="case__row"><dt>Flow</dt><dd data-field="flow"></dd></div>
            <div class="case__row"><dt>Structure</dt><dd data-field="structure"></dd></div>
            <div class="case__row"><dt>Momentum</dt><dd data-field="momentum"></dd></div>
            <div class="case__row"><dt>Context</dt><dd data-field="context"></dd></div>
            <div class="case__row"><dt>Risk</dt><dd data-field="risk"></dd></div>
          </dl>

          <p class="case__reason" data-field="reason"></p>
        </div>
      </article>
    </div>
  </section>

  <section class="section human" id="human">
    <div class="wrap">
      <div class="section__head section__head--split" data-reveal>
        <div>
          <p class="eyebrow"><span>03</span> Control</p>
          <h2 class="section__title">You stay <em>in control.</em></h2>
        </div>
        <p class="section__lead">
          The AI prepares the case. Nothing is sent without your approval.
        </p>
      </div>

      <div class="handoff" data-reveal>
        <div class="handoff__grid">
          <article class="handoff__side">
            <span class="handoff__tag">The AI</span>
            <h3>Does the reading.</h3>
            <ul>
              <li>Live market context</li>
              <li>Structure and momentum</li>
              <li>Risk and invalidation</li>
              <li>A verdict, with reasons</li>
            </ul>
          </article>
          <article class="handoff__side handoff__side--you">
            <span class="handoff__tag">You</span>
            <h3>Make the call.</h3>
            <ul>
              <li>The final read</li>
              <li>Size and timing</li>
              <li>The order</li>
            </ul>
          </article>
        </div>
        <p class="handoff__note">No auto-execution · You approve every order · Full control stays with you</p>
      </div>
    </div>
  </section>
</main>

<aside class="disclosure" aria-label="Important disclosure">
  <div class="wrap disclosure__inner">
    <span class="disclosure__tag">Disclosure</span>
    <p>
      ỌGBỌN provides AI-assisted market analysis, not financial advice. Every order
      requires your approval. Trading involves risk, and past performance does not
      guarantee future results.       Live market data is provided by CoinGecko and FXRatesAPI;
      case records shown are illustrative.
    </p>
  </div>
</aside>

<footer class="footer">
  <div class="wrap">
    <div class="footer__top">
      <div>
        <p class="footer__line">Wisdom, before the trade.</p>
        <p class="footer__sub">Private by design.</p>
      </div>
      <div class="footer__meta">
        <span>Private node</span>
        <span data-clock>--:--</span>
        <span>Model Ọ-1</span>
        <span>Private by design</span>
      </div>
    </div>
    <div class="footer__word" aria-hidden="true">ỌGBỌN</div>
    <div class="footer__fine">
      <span>© <span data-year>2026</span> ỌGBỌN</span>
        <span>Not financial advice · You decide</span>
    </div>
  </div>
</footer>
`

/* ------------------------------------------------------------------
   Canvas layers
   ------------------------------------------------------------------ */

const neural = document.querySelector<HTMLCanvasElement>('[data-neural]')
if (neural) initNeuralCore(neural)

let activeMarket = liveMarkets[0]!
let activeRequest = 0

function setLiveText(selector: string, value: string) {
  const element = document.querySelector<HTMLElement>(selector)
  if (element) element.textContent = value
}

function marketPeriod(market: Market) {
  return market.kind === 'crypto' ? '24h' : '10d'
}

function marketPrice(market: Market, value: number) {
  const prefix = market.kind === 'crypto' ? '$' : ''
  return `${prefix}${formatPrice(value, market.digits)}`
}

function applyMarketChrome(market: Market) {
  setLiveText('[data-live-badge]', market.badge)
  setLiveText('[data-live-symbol]', market.symbol)
  setLiveText('[data-live-name]', market.name)
  setLiveText('[data-live-source]', market.kind === 'crypto' ? 'Source: CoinGecko' : 'Source: FXRatesAPI')
  setLiveText('[data-live-period]', `${marketPeriod(market)} change`)
  setLiveText('[data-live-level-1]', market.kind === 'crypto' ? 'Open' : 'First')
  setLiveText('[data-live-level-2]', 'High')
  setLiveText('[data-live-level-3]', market.kind === 'crypto' ? 'Low' : 'Trough')
  setLiveText(
    '[data-live-reason]',
    market.kind === 'crypto'
      ? 'Live 30-minute candles. Refreshed every 60 seconds.'
      : 'Live daily closes, last 10 days. Refreshed every 5 minutes.',
  )
  document.querySelector('[data-terminal-chart]')?.setAttribute('aria-label', `Live ${market.symbol} chart`)
  document.querySelectorAll<HTMLButtonElement>('[data-market-id]').forEach((button) => {
    const selected = button.dataset.marketId === market.id
    button.classList.toggle('is-active', selected)
    button.setAttribute('aria-pressed', String(selected))
  })
}

function setFeedState(state: 'loading' | 'live' | 'error') {
  const dot = document.querySelector('.terminal__signal-foot i')
  dot?.classList.toggle('is-live', state === 'live')
  dot?.classList.toggle('is-error', state === 'error')
}

type LiveSnapshot = { values: number[]; high: number; low: number; markup: string }
const marketCache = new Map<string, LiveSnapshot>()

function renderLiveValues(market: Market, values: number[], high: number, low: number, markup: string, requestId: number) {
  if (requestId !== activeRequest) return
  marketCache.set(market.id, { values, high, low, markup })
  const chart = document.querySelector<HTMLElement>('[data-terminal-chart]')
  if (chart) {
    chart.innerHTML = markup
    chart.classList.remove('is-refreshing')
  }

  const first = values[0]!
  const last = values[values.length - 1]!
  const change = ((last - first) / first) * 100
  const up = change >= 0
  const period = marketPeriod(market)

  setLiveText('[data-live-price]', marketPrice(market, last))
  setLiveText('[data-live-session]', up ? 'UP' : 'DOWN')
  setLiveText('[data-live-change-main]', `${up ? '+' : ''}${change.toFixed(2)}%`)
  setLiveText('[data-live-open]', marketPrice(market, first))
  setLiveText('[data-live-high]', marketPrice(market, high))
  setLiveText('[data-live-low]', marketPrice(market, low))
  setLiveText('[data-live-status]', 'Live feed connected')

  const changeEl = document.querySelector<HTMLElement>('[data-live-change]')
  if (changeEl) {
    changeEl.textContent = `${up ? '+' : ''}${change.toFixed(2)}% · ${period}`
    changeEl.classList.toggle('is-up', up)
    changeEl.classList.toggle('is-down', !up)
  }
  document.querySelector('[data-live-session]')?.classList.toggle('is-down', !up)
  setFeedState('live')
}

function applyCachedMarket(market: Market, requestId: number) {
  const cached = marketCache.get(market.id)
  if (cached) {
    renderLiveValues(market, cached.values, cached.high, cached.low, cached.markup, requestId)
    return true
  }
  return false
}

function showLiveFeedError(market: Market, requestId: number) {
  if (requestId !== activeRequest) return
  const chart = document.querySelector<HTMLElement>('[data-terminal-chart]')
  if (chart) {
    chart.innerHTML = '<p class="terminal__chart-empty">Live feed unavailable — retrying…</p>'
    chart.classList.remove('is-refreshing')
  }
  setLiveText('[data-live-status]', `${market.symbol} feed unavailable — retrying`)
  setFeedState('error')
}

async function loadCrypto(market: Market, requestId: number) {
  const url = `https://api.coingecko.com/api/v3/coins/${market.coinId}/ohlc?vs_currency=usd&days=1`
  const response = await fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store' })
  if (!response.ok) throw new Error(`Feed responded ${response.status}`)
  const payload: unknown = await response.json()
  if (!Array.isArray(payload)) throw new Error('Unexpected feed response')

  const candles = payload.filter(
    (item): item is Ohlc =>
      Array.isArray(item) &&
      item.length >= 5 &&
      item.slice(0, 5).every((value) => typeof value === 'number' && Number.isFinite(value)),
  )
  if (candles.length < 10) throw new Error('Not enough candles')

  renderLiveValues(
    market,
    candles.map((candle) => candle[4]!),
    Math.max(...candles.map((candle) => candle[2]!)),
    Math.min(...candles.map((candle) => candle[3]!)),
    terminalChartMarkup(candles, market.symbol, market.digits),
    requestId,
  )
}

async function loadFx(market: Market, requestId: number) {
  const start = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10)
  const end = new Date().toISOString().slice(0, 10)
  const url = `https://api.fxratesapi.com/timeseries?start_date=${start}&end_date=${end}&base=${market.base}&currencies=${market.quote}`
  const response = await fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store' })
  if (!response.ok) throw new Error(`Feed responded ${response.status}`)
  const payload: unknown = await response.json()
  if (typeof payload !== 'object' || payload === null) throw new Error('Unexpected feed response')

  const rates = (payload as { success?: unknown; rates?: unknown }).rates
  if ((payload as { success?: unknown }).success !== true || typeof rates !== 'object' || rates === null) {
    throw new Error('Unexpected feed response')
  }

  const values = Object.entries(rates as Record<string, Record<string, unknown>>)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-10)
    .map(([, entry]) => entry[market.quote!])
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  if (values.length < 5) throw new Error('Not enough rates')

  renderLiveValues(
    market,
    values,
    Math.max(...values),
    Math.min(...values),
    fxChartMarkup(values, market.symbol, market.digits),
    requestId,
  )
}

async function loadLiveFeed(market: Market = activeMarket, silent = false) {
  const requestId = ++activeRequest
  const chart = document.querySelector<HTMLElement>('[data-terminal-chart]')
  if (!silent) {
    applyMarketChrome(market)
    const cached = applyCachedMarket(market, requestId)
    chart?.classList.toggle('is-refreshing', !cached)
  }
  try {
    if (market.kind === 'crypto') await loadCrypto(market, requestId)
    else await loadFx(market, requestId)
  } catch {
    showLiveFeedError(market, requestId)
  }
}

const marketToggle = document.querySelector<HTMLButtonElement>('[data-market-toggle]')
const marketMenu = document.querySelector<HTMLElement>('[data-market-menu]')
const marketOptions = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-market-id]'))

function setMarketMenu(open: boolean) {
  marketMenu?.toggleAttribute('hidden', !open)
  marketToggle?.setAttribute('aria-expanded', String(open))
}

marketToggle?.addEventListener('click', () => setMarketMenu(marketMenu?.hasAttribute('hidden') ?? true))

marketOptions.forEach((button, index) => {
  button.addEventListener('click', () => {
    const market = liveMarkets.find((item) => item.id === button.dataset.marketId)
    setMarketMenu(false)
    marketToggle?.focus()
    if (!market || market.id === activeMarket.id) return
    activeMarket = market
    void loadLiveFeed(market)
  })
  button.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const step = event.key === 'ArrowDown' ? 1 : marketOptions.length - 1
    marketOptions[(index + step) % marketOptions.length]!.focus()
  })
})

document.addEventListener('click', (event) => {
  if (event.target instanceof Element && !event.target.closest('.terminal__pair')) setMarketMenu(false)
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMarketMenu(false)
})

void loadLiveFeed()
window.setInterval(() => void loadLiveFeed(activeMarket, true), 60000)

/* ------------------------------------------------------------------
   Decision records
   ------------------------------------------------------------------ */

const tabsEl = document.querySelector<HTMLElement>('[data-tabs]')
const panel = document.querySelector<HTMLElement>('[data-panel]')

if (tabsEl && panel) {
  const panelEl = panel
  const fields = new Map<string, HTMLElement>()
  panelEl.querySelectorAll<HTMLElement>('[data-field]').forEach((el) => {
    if (el.dataset.field) fields.set(el.dataset.field, el)
  })

  tabsEl.innerHTML = records
    .map(
      (record, index) => `
      <button
        class="case-tab"
        type="button"
        role="tab"
        id="case-tab-${index}"
        aria-controls="case"
        aria-selected="${index === 0}"
        tabindex="${index === 0 ? 0 : -1}"
        data-record="${index}"
      >
        <span class="case-tab__id">Case ${record.caseId}</span>
        <span class="case-tab__date">${record.date}</span>
        <span class="case-tab__verdict"><i class="dot dot--${record.tone}" aria-hidden="true"></i>${record.short}</span>
      </button>`,
    )
    .join('')

  const tabs = Array.from(tabsEl.querySelectorAll<HTMLButtonElement>('[data-record]'))
  let activeIndex = 0
  let swapTimer = 0

  function renderSignals(record: DecisionRecord) {
    const container = panelEl.querySelector<HTMLElement>('[data-signals]')
    if (!container) return

    container.innerHTML = record.signals
      .map(
        (signal) => `
        <div class="signal signal--${signal.tone}">
          <span class="signal__label">${signal.label}</span>
          <span class="signal__bar"><i style="width: ${signal.value}%"></i></span>
          <span class="signal__value">${signal.value}</span>
        </div>`,
      )
      .join('')
  }

  function renderRecord(index: number) {
    const record = records[index]
    if (!record) return

    fields.get('flow')!.textContent = record.flow
    fields.get('structure')!.textContent = record.structure
    fields.get('momentum')!.textContent = record.momentum
    fields.get('context')!.textContent = record.context
    fields.get('risk')!.textContent = record.risk
    fields.get('reason')!.textContent = record.reason
    fields.get('caseId')!.textContent = `Case ${record.caseId}`
    fields.get('confidence')!.textContent = `${record.confidence}% conviction`

    const verdict = fields.get('verdict')!
    verdict.textContent = record.verdict
    verdict.classList.toggle('is-violet', record.tone === 'violet')
    verdict.classList.toggle('is-cyan', record.tone === 'cyan')

    const chart = panelEl.querySelector<HTMLElement>('[data-chart]')
    if (chart) chart.innerHTML = decisionChartMarkup(record)

    renderSignals(record)
  }

  function selectRecord(index: number, immediate = false) {
    if (index === activeIndex && !immediate) return
    activeIndex = index

    tabs.forEach((tab, tabIndex) => {
      const selected = tabIndex === index
      tab.setAttribute('aria-selected', String(selected))
      tab.tabIndex = selected ? 0 : -1
    })

    if (immediate) {
      renderRecord(index)
      return
    }

    panelEl.classList.add('is-swapping')
    window.clearTimeout(swapTimer)
    swapTimer = window.setTimeout(() => {
      renderRecord(index)
      window.requestAnimationFrame(() => panelEl.classList.remove('is-swapping'))
    }, 160)
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectRecord(index))
  })

  tabsEl.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const next = (activeIndex + direction + tabs.length) % tabs.length
    tabs[next]?.focus()
    selectRecord(next)
  })

  selectRecord(0, true)
}

/* ------------------------------------------------------------------
   Reveal on scroll
   ------------------------------------------------------------------ */

const revealEls = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-in')
        observer.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
  )

  revealEls.forEach((el) => observer.observe(el))
} else {
  revealEls.forEach((el) => el.classList.add('is-in'))
}

/* ------------------------------------------------------------------
   Header & scroll progress
   ------------------------------------------------------------------ */

const header = document.querySelector<HTMLElement>('[data-header]')
const progress = document.querySelector<HTMLElement>('[data-progress]')

function onScroll() {
  const y = window.scrollY
  header?.classList.toggle('is-scrolled', y > 24)

  if (progress) {
    const max = document.documentElement.scrollHeight - window.innerHeight
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`
  }
}

window.addEventListener('scroll', onScroll, { passive: true })
onScroll()

/* ------------------------------------------------------------------
   Menu
   ------------------------------------------------------------------ */

const menuBtn = document.querySelector<HTMLButtonElement>('[data-menu-btn]')
const menu = document.querySelector<HTMLElement>('[data-menu]')

if (menuBtn && menu) {
  const setMenu = (open: boolean) => {
    menuBtn.setAttribute('aria-expanded', String(open))
    menuBtn.querySelector('.sr-only')!.textContent = open ? 'Close menu' : 'Open menu'
    menu.setAttribute('aria-hidden', String(!open))
    document.body.classList.toggle('menu-open', open)

    if (open) {
      menu.querySelector<HTMLAnchorElement>('a')?.focus({ preventScroll: true })
    } else {
      menuBtn.focus({ preventScroll: true })
    }
  }

  menuBtn.addEventListener('click', () => {
    setMenu(menuBtn.getAttribute('aria-expanded') !== 'true')
  })

  menu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setMenu(false))
  })

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
      setMenu(false)
    }
  })
}

/* ------------------------------------------------------------------
   Clock & year
   ------------------------------------------------------------------ */

const clocks = Array.from(document.querySelectorAll<HTMLElement>('[data-clock]'))
const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'UTC',
})

function updateTime() {
  const time = timeFormatter.format(new Date())
  clocks.forEach((clock) => {
    clock.textContent = time
  })
}

updateTime()
window.setInterval(updateTime, 20000)

document.querySelectorAll<HTMLElement>('[data-year]').forEach((el) => {
  el.textContent = String(new Date().getFullYear())
})

initLang()
