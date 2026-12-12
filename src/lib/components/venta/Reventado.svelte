<script lang="ts">
    let {
        number = $bindable(''),
        price = $bindable(''),
        megareventado = $bindable(false),
        showMegareventado = false
    } = $props();

    const hasSaleInput = $derived(Boolean(number?.trim() && price?.trim()));

    function handleKeydown(event: KeyboardEvent) {
        const target = event.target;
        if (
            !hasSaleInput ||
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            (target instanceof HTMLElement && target.isContentEditable)
        ) return;

        if (event.key.toLowerCase() === 'm' && showMegareventado) {
            megareventado = !megareventado;
        }
    }
</script>

<svelte:window onkeydown={handleKeydown} />
<div class="reventado-controls">
    {#if showMegareventado}
        <label class="reventado-option">
            <span>Megareventado</span>
            <input type="checkbox" class="switch-input" bind:checked={megareventado} disabled={!hasSaleInput} />
        </label>
    {/if}
</div>

<style>
    .reventado-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
    }

    .reventado-option {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.35rem 0.65rem;
        border: 1px solid var(--color-border);
        border-radius: 0.35rem;
        background: white;
        font-size: 0.9rem;
    }
</style>
