<script lang="ts">
  import cx from "classnames"
  import {noop, remove} from "@welshman/lib"
  import {NAMED_BOOKMARKS, toNostrURI, Address, seen} from "@welshman/util"
  import type {TrustedEvent} from "@welshman/util"
  import {Events} from "@welshman/app"
  import {slide} from "src/util/transition"
  import {boolCtrl} from "src/partials/utils"
  import FlexColumn from "src/partials/FlexColumn.svelte"
  import Chip from "src/partials/Chip.svelte"
  import Button from "src/partials/Button.svelte"
  import CopyValueSimple from "src/partials/CopyValueSimple.svelte"
  import PersonCircles from "src/app/shared/PersonCircles.svelte"
  import FeedSummary from "src/app/shared/FeedSummary.svelte"
  import PersonBadgeSmall from "src/app/shared/PersonBadgeSmall.svelte"
  import {readFeed, readUserList, displayFeed, mapListToFeed} from "src/domain"
  import {app, fromApp, pubkey, resolveRelays} from "src/engine/core"
  import {
    addFeedFavorite,
    removeFeedFavorite,
    userFeedFavorites,
    feedFavoritesByAddress,
  } from "src/engine"
  import {router} from "src/app/util"

  export let address

  const expandDefinition = boolCtrl()
  const eventStore = fromApp($app => $app.use(Events).one(address).$)

  const toggleFavorite = () => (isFavorite ? removeFeedFavorite(address) : addFeedFavorite(address))

  const loadFeed = () => router.at("notes").cx({feed}).push()

  const deriveDeleted = (event: TrustedEvent) =>
    fromApp($app => $app.use(Events).isDeleted(event).$)

  const setFeed = (event: TrustedEvent) => {
    feed = address.startsWith(NAMED_BOOKMARKS) ? undefined : readFeed(event)

    if (!feed) {
      readUserList(event).then(list => {
        feed = mapListToFeed(list)
      }, noop)
    }
  }

  const setNaddr = (event: TrustedEvent) => {
    naddr = Address.from(address, Array.from($app.repository.tracker.getRelays(event.id))).toNaddr()

    resolveRelays([seen(event)])
      .then(urls => {
        naddr = Address.from(address, urls).toNaddr()
      })
      .catch(noop)
  }

  let feed
  let naddr = Address.from(address).toNaddr()

  $: event = $eventStore
  $: if (event) {
    setFeed(event)
    setNaddr(event)
  }
  $: deleted = event && deriveDeleted(event)
  $: isFavorite = Boolean($userFeedFavorites?.includes(address))
  $: favoritedPubkeys = remove(
    $pubkey,
    ($feedFavoritesByAddress.get(address) || []).map(s => s.event.pubkey),
  )
</script>

{#if feed}
  <FlexColumn small>
    <div class="flex flex-col justify-between sm:flex-row">
      <span class="flex items-start gap-3">
        <div>
          <Button on:click={loadFeed} class="staatliches text-xl">
            <span class:text-neutral-400={!feed.title} class:line-through={$deleted}>
              {displayFeed(feed)}
            </span>
          </Button>
          {#if $deleted}
            <Chip danger small>Deleted</Chip>
          {/if}
        </div>
        <div class="flex gap-1">
          by <PersonBadgeSmall pubkey={feed.event ? feed.event.pubkey : feed.list.event.pubkey} />
        </div>
      </span>
      <slot name="controls">
        <Button class="underline" on:click={loadFeed}>Load feed</Button>
      </slot>
    </div>
    {#if feed.description}
      <p>{feed.description}</p>
    {/if}
    {#if favoritedPubkeys.length > 0}
      <div class="flex gap-2">
        <span class="text-neutral-300">Bookmarked by</span>
        <PersonCircles class="h-6 w-6" pubkeys={favoritedPubkeys.slice(0, 20)} />
      </div>
    {/if}
    <div
      class="mt-2 flex flex-col items-start justify-between sm:flex-row"
      on:click|stopPropagation>
      <FeedSummary feed={feed.definition} />
      <div class="flex gap-1">
        <div
          class="cursor-pointer p-1 text-neutral-400 transition-colors hover:text-neutral-100"
          on:click={$expandDefinition.toggle}>
          {#if $expandDefinition.enabled}
            <i class="fa fa-angle-down" />
          {:else}
            <i class="fa fa-angle-right" />
          {/if}
        </div>
        <div
          class={cx("p-1 text-neutral-400 transition-colors hover:text-neutral-100", {
            "cursor-pointer": feed.event.pubkey !== $pubkey,
            "pointer-events-none opacity-25": feed.event.pubkey === $pubkey,
          })}
          on:click={toggleFavorite}>
          <i class="fa fa-bookmark" class:text-accent={isFavorite} />
        </div>
        <CopyValueSimple label="Feed address" value={toNostrURI(naddr)} />
      </div>
    </div>
    {#if $expandDefinition.enabled}
      <pre class="overflow-auto rounded bg-neutral-900" transition:slide|local>{JSON.stringify(
          feed.definition,
          null,
          2,
        )}</pre>
    {/if}
  </FlexColumn>
{/if}
