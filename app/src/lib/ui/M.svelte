<!-- Text mit Formeln zwischen Dollarzeichen (E307); alles andere bleibt sicherer Text. -->
<script lang="ts">
  import { mathe } from '../../../static/e/mathe.js';
  let { t }: { t: unknown } = $props();
</script>

<!-- eslint-disable-next-line svelte/no-at-html-tags -->
<span>{@html mathe(t)}</span>
