<script lang="ts">
  import {makeListFeed} from "@welshman/feeds"
  import {app, profiles} from "src/engine/core"
  import {Lists} from "src/engine/plugins"
  import Link from "src/partials/Link.svelte"
  import SearchSelect from "src/partials/SearchSelect.svelte"
  import {listSearch} from "src/engine"
  import {router} from "src/app/util"

  export let feed
  export let onChange

  const onAddressesChange = addresses => onChange(makeListFeed({addresses}))

  const displayAddress = address => {
    const event = app.get().use(Lists).get(address)?.event

    return event
      ? `${$listSearch.displayValue(address)} by ${$profiles.display(event.pubkey).get()}`
      : $listSearch.displayValue(address)
  }

  $: addresses = feed.slice(1).flatMap(it => it.addresses)
</script>

<span class="staatliches text-lg">Which lists would you like to use?</span>
<SearchSelect
  multiple
  value={addresses}
  search={$listSearch.searchValues}
  onChange={onAddressesChange}>
  <span slot="item" let:item let:context>
    {#if context === "option"}
      {displayAddress(item)}
    {:else}
      <Link modal href={router.at("lists").of(item).toString()}>
        {displayAddress(item)}
      </Link>
    {/if}
  </span>
</SearchSelect>
