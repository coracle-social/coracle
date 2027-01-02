import {first, nth, uniq} from "@welshman/lib"
import type {Maybe, MaybeAsync} from "@welshman/lib"
import {
  COMMENT,
  EventRef,
  getIdAndAddress,
  getIdentifier,
  getRelayHints,
  hexTags,
  matchTags,
  outbox,
  relays,
} from "@welshman/util"
import type {RelaySelection, TrustedEvent} from "@welshman/util"
import {
  getCommentParent,
  getCommentRoot,
  getCommentTagValues,
  getNoteParent,
  getNoteRoot,
} from "@welshman/domain"
import type {CommentWriter} from "@welshman/domain"

// Ancestors

const getAncestorRef = (
  event: Pick<TrustedEvent, "kind"> & Pick<TrustedEvent, "tags">,
  scope: "roots" | "replies",
): Maybe<EventRef> => {
  if (event.kind === COMMENT) {
    return scope === "roots"
      ? getCommentRoot(event as TrustedEvent)
      : getCommentParent(event as TrustedEvent)
  }

  return scope === "roots"
    ? getNoteRoot(event as TrustedEvent)
    : getNoteParent(event as TrustedEvent)
}

export const getAncestors = (event: Pick<TrustedEvent, "kind" | "tags">) => {
  if (event.kind === COMMENT) {
    return getCommentTagValues(event.tags)
  }

  return {
    roots: getNoteRoot(event as TrustedEvent)?.getIdAndAddress() ?? [],
    replies: getNoteParent(event as TrustedEvent)?.getIdAndAddress() ?? [],
  }
}

export const getParentIdsAndAddrs = (event: TrustedEvent) => {
  const {roots, replies} = getAncestors(event)

  return replies.length > 0 ? replies : roots
}

export const getParentIdOrAddr = (event: TrustedEvent) => first(getParentIdsAndAddrs(event))

export const isChildOf = (child: TrustedEvent, parent: TrustedEvent) => {
  const idsAndAddrs = getParentIdsAndAddrs(child)

  return getIdAndAddress(parent).some(x => idsAndAddrs.includes(x))
}

// Comment ancestors

const ROOT_TAG_NAMES = ["K", "E", "A", "I", "P"]

export type GetEvent = (id: string) => MaybeAsync<Maybe<TrustedEvent>>

const setDerivedRoot = async (writer: CommentWriter, parent: TrustedEvent, getEvent: GetEvent) => {
  const root = getNoteRoot(parent) ?? getNoteParent(parent)

  // If the parent doesn't have any ancestors, it's the root itself
  if (!root) {
    return writer.setRootFromEvent(parent)
  }

  const event = root.id ? await getEvent(root.id) : undefined

  writer.setRoot(
    // Threads are usually homogeneous, so fall back to the parent's kind
    root.kind ?? event?.kind ?? parent.kind,
    root.id || "",
    root.pubkey || event?.pubkey || "",
    root.identifier || (event && getIdentifier(event)),
  )

  writer.rootTags = writer.rootTags.filter(t => t[1])

  return writer
}

export const setCommentAncestors = async (
  writer: CommentWriter,
  parent: TrustedEvent,
  getEvent: GetEvent = () => undefined,
) => {
  const inherited = parent.tags.filter(t => ROOT_TAG_NAMES.includes(t[0]))

  if (inherited.length > 0) {
    writer.rootTags = inherited
  } else {
    await setDerivedRoot(writer, parent, getEvent)
  }

  return writer.setParentFromEvent(parent)
}

export const getAncestorRelaySelections = (
  event: TrustedEvent,
  scope: "roots" | "replies",
): RelaySelection[] => {
  const ref = getAncestorRef(event, scope)
  const mentions = matchTags(hexTags("p"), event.tags)
  const authors = ref?.pubkey ? [ref.pubkey] : []
  const hints = uniq([...(ref?.relays ?? []), ...mentions.flatMap(getRelayHints)])

  return [
    ...authors.map(pubkey => outbox(pubkey, 10)),
    ...mentions.map(nth(1)).map(pubkey => outbox(pubkey)),
    ...relays(hints),
  ]
}
