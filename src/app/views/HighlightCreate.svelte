<script lang="ts">
  import {LONG_FORM} from "@welshman/util"
  import {Events, publish} from "@welshman/app"
  import {Highlight} from "@welshman/domain"
  import {showInfo} from "src/partials/Toast.svelte"
  import Heading from "src/partials/Heading.svelte"
  import FlexColumn from "src/partials/FlexColumn.svelte"
  import Button from "src/partials/Button.svelte"
  import Field from "src/partials/Field.svelte"
  import Textarea from "src/partials/Textarea.svelte"
  import PersonLink from "src/app/shared/PersonLink.svelte"
  import {router} from "src/app/util/router"
  import {command, fromApp, writer} from "src/engine/core"
  import {getClientTags} from "src/engine"

  export let id
  export let text
  export let sourceContext = null

  const eventStore = fromApp($app => $app.use(Events).one(id).$)

  const submit = async () => {
    if (!event) {
      return
    }

    const eventWriter = writer(Highlight)
      .setContent(text)
      .setSourceEvent(event)
      .addTags(...getClientTags())

    if (sourceContext) {
      eventWriter.setSourceContext(sourceContext)
    }

    // A comment makes this a quote highlight, so there's no need for a separate note about it
    if (comment.trim()) {
      eventWriter.setComment(comment.trim())
    }

    await command(eventWriter).then(publish)

    showInfo("Your highlight has been published!")
    router.pop()
  }

  let comment = ""

  $: event = $eventStore
</script>

<form on:submit|preventDefault={submit}>
  <FlexColumn>
    <Heading class="text-center">Create a Highlight</Heading>
    <div class="flex flex-col gap-2">
      <p class="whitespace-pre-wrap border-l-2 border-solid border-neutral-600 pl-4">{text}</p>
      {#if event}
        <p class="flex items-center gap-1 text-sm text-neutral-400">
          <i class="fa fa-highlighter fa-xs" />
          From {event.kind === LONG_FORM ? "an article" : "a note"} by
          <PersonLink pubkey={event.pubkey} />
        </p>
      {/if}
    </div>
    <Field label="Comment (optional)">
      <Textarea bind:value={comment} placeholder="What do you think about it?" />
      <div slot="info">Your comment is shared along with the highlight.</div>
    </Field>
    <div class="flex justify-end">
      <Button class="btn btn-accent" type="submit" disabled={!event}>Publish</Button>
    </div>
  </FlexColumn>
</form>
