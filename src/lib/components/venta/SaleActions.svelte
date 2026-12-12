<script lang="ts">
    import { CubeSolid, QuestionCircleSolid, TrashBinSolid } from 'flowbite-svelte-icons';

    let {
        sold,
        hasNamedEntries = false,
        hasPendingSale = false,
        priceValue = $bindable(''),
        priceInput = $bindable<HTMLInputElement | undefined>(),
        randomCount = $bindable(1),
        randomCountInput = $bindable<HTMLInputElement | undefined>(),
        updateSalesData,
        clearSell
    } = $props();

    function readPrice() {
        const price = Number.parseInt(priceValue.replace(/\./g, ''), 10);
        if (!price || Number.isNaN(price)) {
            priceInput?.focus();
            return null;
        }
        return price;
    }

    function generateRandomNumbers() {
        const price = readPrice();
        if (price === null) {
            randomCountInput?.focus();
            return;
        }
        const count = Math.min(100, Math.max(1, Math.floor(Number(randomCount) || 1)));
        const existing = new Set(Object.keys(sold).map(Number));
        const pool = Array.from({ length: 100 }, (_, number) => number)
            .filter((number) => !existing.has(number));
        const numbers: string[] = [];
        for (let i = 0; i < Math.min(count, pool.length); i++) {
            const index = Math.floor(Math.random() * pool.length);
            numbers.push(String(pool.splice(index, 1)[0]).padStart(2, '0'));
        }
        updateSalesData(numbers, price);
        randomCount = 1;
    }

    function generatePairs() {
        const price = readPrice();
        if (price === null) return;
        updateSalesData(Array.from({ length: 10 }, (_, index) => String(index * 11).padStart(2, '0')), price);
    }

    function handleKeydown(event: KeyboardEvent) {
        const target = event.target;
        if (
            event.repeat ||
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            (target instanceof HTMLElement && target.isContentEditable)
        ) return;

        switch (event.key.toLowerCase()) {
            case 'p':
                generatePairs();
                break;
            case 'i':
                generateRandomNumbers();
                break;
            case 'l':
                clearSell();
                break;
        }
    }
</script>

<svelte:window onkeydown={handleKeydown} />
<div class="sale-actions">
    <button
        type="button"
        onclick={clearSell}
        disabled={Object.keys(sold).length === 0 && !hasNamedEntries && !hasPendingSale}
    >
        <TrashBinSolid class="shrink-0 h-4 w-4" />
        <span class="button-name"><p>L</p>impiar</span>
    </button>
    <button type="button" onclick={generatePairs}>
        <CubeSolid class="shrink-0 h-4 w-4" />
        <span class="button-name"><p>P</p>ares</span>
    </button>
    <div class="random-controls">
        <button type="button" onclick={generateRandomNumbers}>
            <QuestionCircleSolid class="shrink-0 h-4 w-4" />
            <span class="button-name">Aleator<p>i</p>o</span>
        </button>
        <input
            id="random-count"
            type="number"
            min="1"
            max="100"
            step="1"
            bind:value={randomCount}
            bind:this={randomCountInput}
            aria-label="Cantidad de aleatorios"
        />
    </div>
</div>

<style>
    .sale-actions {
        display: flex;
        width: 100%;
        gap: 0.5rem;
        margin: 0.75rem 0;
    }

    .sale-actions > button,
    .random-controls {
        flex: 1;
        min-height: 2.5rem;
    }

    .random-controls {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0 0.5rem;
        border-radius: 0.35rem;
        background: var(--color-theme-1);
    }

    .random-controls > button {
        flex: 1;
        background: transparent;
        padding: 0;
    }

    .random-controls input {
        padding: 0;
        text-align: center;
        box-sizing: border-box;
    }
</style>
