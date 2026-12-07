<script lang="ts">
  import {onMount} from "svelte"
  import {isMobile} from "src/util/html"
  import {fade} from "src/util/transition"
  import {router} from "src/app/util/router"
  import {signer} from "src/engine/core"

  type Selected = {
    id: string
    text: string
    sourceContext?: string
    range: Range
  }

  type Position = {
    top: number
    left: number
    below: boolean
  }

  // Room to leave for the top nav, and the bottom nav on phones
  const NAV_CLEARANCE = 120

  // Elements that make up a paragraph of an article, whose text gives a highlight its context
  const PARAGRAPH_SELECTOR = "p, li, blockquote, pre, td, h1, h2, h3, h4, h5, h6"

  const toElement = (node: Node) => (node instanceof Element ? node : node.parentElement)

  const getSource = (node: Node) => toElement(node)?.closest<HTMLElement>("[data-highlight-source]")

  const getSourceContext = (range: Range, source: HTMLElement, text: string) => {
    const paragraph = toElement(range.commonAncestorContainer)?.closest(PARAGRAPH_SELECTOR)
    const context = paragraph && source.contains(paragraph) ? paragraph.textContent.trim() : ""

    // NIP-84 context is only useful when it says more than the highlight itself
    return context.length > text.length && context.includes(text) ? context : undefined
  }

  const getSelected = (selection: Selection): Selected | undefined => {
    if (!selection || selection.isCollapsed || selection.rangeCount !== 1) {
      return
    }

    const range = selection.getRangeAt(0)
    const source = getSource(range.startContainer)

    if (!source || source !== getSource(range.endContainer)) {
      return
    }

    // Text from a quoted note belongs to that note, not to the note quoting it
    for (const quote of source.querySelectorAll("[data-highlight-source]")) {
      if (range.intersectsNode(quote)) {
        return
      }
    }

    const text = selection.toString().trim()

    if (!text) {
      return
    }

    return {
      id: source.dataset.highlightSource,
      text,
      sourceContext: getSourceContext(range, source, text),
      range,
    }
  }

  const getPosition = (range: Range): Position | undefined => {
    const rect = range.getBoundingClientRect()

    // Don't point at a selection that has been scrolled out of view
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      return
    }

    // Phones show their own menu above a selection, so stay out of its way. Elsewhere, go below
    // when there isn't room for the button between the selection and the top nav.
    const below = isMobile || rect.top < NAV_CLEARANCE

    return {
      below,
      // Stay clear of the bottom nav, even if that means covering part of a long selection
      top: below ? Math.min(rect.bottom + 8, window.innerHeight - NAV_CLEARANCE) : rect.top - 8,
      left: rect.left + rect.width / 2,
    }
  }

  // Keep the button on screen however close to the edge the selection is
  const getStyle = ({top, left, below}: Position) =>
    [
      `top: ${top}px`,
      `left: clamp(4.5rem, ${left}px, calc(100% - 4.5rem))`,
      `transform: translate(-50%, ${below ? 0 : -100}%)`,
    ].join("; ")

  const reposition = () => {
    // Once pressed, the button stays put even though pressing it may clear the selection
    if (!pressed) {
      position = selected ? getPosition(selected.range) : undefined
    }
  }

  const onSelectionChange = () => {
    selected = $signer ? getSelected(document.getSelection()) : undefined
    reposition()
  }

  const onPointerDown = (e: PointerEvent) => {
    if (button?.contains(e.target as Node)) {
      pressed = selected
    } else {
      pressed = undefined
      selecting = true
      selectedOnPointerDown = selected
    }
  }

  // A click elsewhere that leaves the selection alone means the user has moved on from it
  const onClick = (e: MouseEvent) => {
    if (!button?.contains(e.target as Node) && selected === selectedOnPointerDown) {
      selected = undefined
      reposition()
    }
  }

  const onPointerUp = () => {
    selecting = false
  }

  const highlight = () => {
    const current = pressed || selected

    pressed = undefined
    selected = undefined
    position = undefined

    if (current) {
      const {id, text, sourceContext} = current

      document.getSelection()?.removeAllRanges()
      router.at("notes").of(id).at("highlight").cx({text, sourceContext}).open()
    }
  }

  let button: HTMLElement
  let selected: Selected | undefined
  let pressed: Selected | undefined
  let selectedOnPointerDown: Selected | undefined
  let position: Position | undefined
  let selecting = false
  let frame: number

  onMount(() => {
    // Scroll events don't bubble, so listen in the capture phase to catch scrolling modals too
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(reposition)
    }

    document.addEventListener("scroll", onScroll, {capture: true, passive: true})

    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener("scroll", onScroll, {capture: true})
    }
  })
</script>

<svelte:document on:selectionchange={onSelectionChange} />

<svelte:window
  on:pointerdown={onPointerDown}
  on:pointerup={onPointerUp}
  on:pointercancel={onPointerUp}
  on:click|capture={onClick}
  on:resize={reposition} />

{#if position && (pressed || (selected && !selecting))}
  <button
    bind:this={button}
    type="button"
    transition:fade|local={{duration: 100}}
    class="fixed z-overlay flex items-center gap-2 whitespace-nowrap rounded-full bg-accent px-4 py-2 text-sm text-white shadow-2xl"
    style={getStyle(position)}
    on:mousedown|preventDefault
    on:click={highlight}>
    <i class="fa fa-highlighter" />
    Highlight
  </button>
{/if}
