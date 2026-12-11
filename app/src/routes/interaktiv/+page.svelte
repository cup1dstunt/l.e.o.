<script lang="ts">
  // Interaktiv ist in die Sammlung der Planung gezogen (P28, E224). Alte Links (#sammlung, #arten) führen dorthin.
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  onMount(() => { goto(`/planung?reiter=interaktiv${location.hash}`, { replaceState: true }); });
</script>

<svelte:head><title>Sammlung</title></svelte:head>
<p class="leise" style="padding: 24px">Weiter zur Sammlung …</p>
