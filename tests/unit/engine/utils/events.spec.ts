import {describe, expect, it} from "vitest"
import {Resolver, sortEventsDesc} from "@welshman/util"
import type {TrustedEvent} from "@welshman/util"
import {Comment} from "@welshman/domain"
import {setCommentAncestors} from "../../../../src/engine/utils"
import {getTestTrustedEvent} from "../../../utils/fake"

const makeWriter = () => Comment.configure({resolver: new Resolver(() => [])}).writer()

const tagComment = async (
  parent: TrustedEvent,
  getEvent?: (id: string) => TrustedEvent | undefined,
) => (await setCommentAncestors(makeWriter(), parent, getEvent)).renderTags()

describe("engine events utils", () => {
  describe("sortEventsDesc", () => {
    it("should return events in descending order (created_at timestamp)", () => {
      const events: TrustedEvent[] = [
        getTestTrustedEvent({created_at: 100}),
        getTestTrustedEvent({content: "I love Bitcoin!", created_at: 200}),
      ]

      const sortedEvents = sortEventsDesc(events)

      expect(sortedEvents[0].content).toEqual("I love Bitcoin!")
      expect(sortedEvents[0].created_at).toEqual(200)
    })
  })

  describe("setCommentAncestors", () => {
    it("should scope a comment on a root note to that note", async () => {
      const parent = getTestTrustedEvent({
        id: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        pubkey: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      })
      const tags = await tagComment(parent)

      expect(tags).toContainEqual(["K", "1"])
      expect(tags).toContainEqual([
        "P",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        "",
      ])
      expect(tags).toContainEqual([
        "E",
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        "",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      ])
      expect(tags).toContainEqual(["k", "1"])
      expect(tags).toContainEqual([
        "p",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        "",
      ])
      expect(tags).toContainEqual([
        "e",
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        "",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      ])
    })

    it("should scope a comment on a legacy reply to the root of the thread", async () => {
      const parent = getTestTrustedEvent({
        id: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        pubkey: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        tags: [
          [
            "e",
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            "wss://root.example.com/",
            "root",
            "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
          ],
          [
            "e",
            "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
            "wss://grandparent.example.com/",
            "reply",
            "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
          ],
        ],
      })
      const tags = await tagComment(parent)

      expect(tags).toContainEqual(["K", "1"])
      expect(tags).toContainEqual([
        "P",
        "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
        "",
      ])
      expect(tags).toContainEqual([
        "E",
        "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        "",
        "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
      ])
      expect(tags).toContainEqual([
        "e",
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        "",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      ])
      expect(tags.filter(t => t[0] === "E")).toHaveLength(1)
    })

    it("should scope a comment on a direct legacy reply to the root of the thread", async () => {
      const parent = getTestTrustedEvent({
        id: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        pubkey: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        tags: [
          [
            "e",
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            "wss://root.example.com/",
            "root",
            "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
          ],
        ],
      })
      const tags = await tagComment(parent)

      expect(tags).toContainEqual([
        "E",
        "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        "",
        "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
      ])
      expect(tags).toContainEqual([
        "e",
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        "",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      ])
    })

    it("should take the root's kind and author from the repository when the tag omits them", async () => {
      const root = getTestTrustedEvent({
        id: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        kind: 30023,
        pubkey: "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
        tags: [["d", "my-article"]],
      })
      const parent = getTestTrustedEvent({
        id: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        pubkey: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        tags: [
          ["e", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "", "root"],
          ["e", "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc", "", "reply"],
        ],
      })
      const tags = await tagComment(parent, id =>
        id === "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
          ? root
          : undefined,
      )

      expect(tags).toContainEqual(["K", "30023"])
      expect(tags).toContainEqual([
        "E",
        "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        "",
        "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
      ])
      expect(tags).toContainEqual([
        "P",
        "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
        "",
      ])
      expect(tags).toContainEqual([
        "A",
        "30023:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd:my-article",
        "",
      ])
    })

    it("should omit the root author when nothing tells us who it is", async () => {
      const parent = getTestTrustedEvent({
        id: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        pubkey: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        tags: [
          ["e", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "", "root"],
          ["e", "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc", "", "reply"],
        ],
      })
      const tags = await tagComment(parent)

      expect(tags).toContainEqual([
        "E",
        "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        "",
        "",
      ])
      expect(tags.filter(t => t[0] === "P")).toHaveLength(0)
    })

    it("should scope a comment on an addressable event to that event", async () => {
      const parent = getTestTrustedEvent({
        id: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        kind: 30023,
        pubkey: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        tags: [["d", "my-article"]],
      })
      const tags = await tagComment(parent)

      expect(tags).toContainEqual(["K", "30023"])
      expect(tags).toContainEqual([
        "E",
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        "",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      ])
      expect(tags).toContainEqual([
        "A",
        "30023:eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee:my-article",
        "",
      ])
      expect(tags).toContainEqual([
        "a",
        "30023:eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee:my-article",
        "",
      ])
    })

    it("should inherit the root scope of a parent comment", async () => {
      const parent = getTestTrustedEvent({
        id: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        kind: 1111,
        pubkey: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        tags: [
          ["K", "web"],
          ["I", "https://example.com/article"],
          ["k", "1111"],
          ["i", "https://example.com/article"],
        ],
      })
      const tags = await tagComment(parent)

      expect(tags).toContainEqual(["K", "web"])
      expect(tags).toContainEqual(["I", "https://example.com/article"])
      expect(tags).toContainEqual(["k", "1111"])
      expect(tags).toContainEqual([
        "e",
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        "",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      ])
      expect(tags.filter(t => t[0] === "E")).toHaveLength(0)
    })
  })
})
