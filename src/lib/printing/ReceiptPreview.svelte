<script lang="ts">
    import { onMount, tick } from 'svelte';

    let { receipt, details, qrData = $bindable(), onReady = undefined } = $props();
    let QrCode = $state<any>(null);

    onMount(async () => {
        if (qrData) {
            try {
                const module = await import('@castlenine/svelte-qrcode');
                QrCode = module.default;
            } catch (error) {
                console.error('No se pudo cargar el código QR del tiquete.', error);
            }
        }

        await tick();
        onReady?.();
    });

    const lines = $derived.by(() => {
        const sourceItems = [...(receipt.numbers ?? [])].sort((left, right) => {
            const numberDifference = Number(left.number) - Number(right.number);
            if (numberDifference !== 0) return numberDifference;
            const leftIsReventado = left.is_reventado === true || Number(left.is_reventado) === 1;
            const rightIsReventado = right.is_reventado === true || Number(right.is_reventado) === 1;
            return Number(leftIsReventado) - Number(rightIsReventado);
        });
        const numbersWithReventado = new Set(
            sourceItems
                .filter((item) => item.is_reventado === true || Number(item.is_reventado) === 1)
                .map((item) => String(item.number))
        );
        const groups = new Map<string, {
            numbers: string[];
            amount: string | number;
            amount_name?: string | null;
            is_reventado: boolean;
        }>();

        for (const [index, item] of sourceItems.entries()) {
            const isReventado = item.is_reventado === true || Number(item.is_reventado) === 1;
            const hasReventado = numbersWithReventado.has(String(item.number));
            const key = item.amount_name
                ? `named:${index}`
                : hasReventado
                    ? `paired:${index}`
                    : `${isReventado ? 'reventado' : 'normal'}:${item.amount}`;
            const current = groups.get(key);

            if (current) {
                current.numbers.push(String(item.number));
                continue;
            }

            groups.set(key, {
                numbers: [String(item.number)],
                amount: item.amount,
                amount_name: item.amount_name,
                is_reventado: isReventado,
            });
        }

        return Array.from(groups.values());
    });

    function chunk<T>(items: T[], size: number): T[][] {
        const result: T[][] = [];

        for (let i = 0; i < items.length; i += size) {
            result.push(items.slice(i, i + size));
        }

        return result;
    }
</script>
<div class="receipt">
{#if receipt.ticket_number}
<div class="line">
    <p>{receipt.serial}</p>
    <span class="separator top" aria-hidden="true"></span>
    <p>{receipt.ticket_number}</p>
</div>
{:else if receipt.serial}
    <p>{receipt.serial}</p>
{/if}
    {#if receipt.upperLines}
        {#each receipt.upperLines as line}
            <p>{line}</p>
        {/each}
    {/if}
    <span class="space"> </span>

    <div class="line">
        <span class="amount">Monto</span>
        <span class="separator" aria-hidden="true"></span>
        <span class="numbers">Numero</span>
    </div>

    <hr>

    {#each lines as item}
        <div class="line">
            <span class="amount v">
                {item.amount_name || `₡${item.amount}`}
            </span>

            <span class="separator" aria-hidden="true"></span>

            <span class="numbers">
                {#each chunk(item.numbers, 4) as numbers, i}
                    {#if i > 0}<br>{/if}
                    {numbers.join(' x ')}
                {/each}
                {#if item.is_reventado}<span> (Reventado)</span>{/if}
            </span>
        </div>
    {/each}

    <hr>

    <div class="line total">
        <span class="amount">₡{receipt.total}</span>
        <span class="separator" aria-hidden="true"></span>
        <span class="numbers">Total</span>
    </div>

    {#if details}
        <p>Detalles</p>
        <p>{details}</p>
    {/if}

    {#if QrCode && qrData}
    <div class="qr-code">
        {#key qrData}
            <QrCode data={qrData} size={100} errorCorrection="L" />
        {/key}
    </div>
    {/if}
    {#if receipt.footerLines}
        {#each receipt.footerLines as footerItem}
            <p>{footerItem}</p>
        {/each}
    {/if}
    <span class="space"> </span>
</div>

<style>
.receipt {
    width: 80mm;
    background: white;
    color: black;
    font-family: monospace;
    padding: 15px 8px;
    text-align: center;
    box-sizing: border-box;
    height: auto;
    max-height: none;
    overflow: visible;
}

.qr-code {
    margin: 0 auto;
    display: flex;
    justify-content: center;
    padding: 3mm 0;
}

.line {
    display: flex;
    align-items: top;
    justify-content: space-between;
    gap: 5px;
}

.space {
    display: block;
    height: 5mm;
}

.numbers {
    text-align: left;
    width: auto;
    min-width: 0;
    flex: 6;
    white-space: normal;
    overflow-wrap: break-word;
}

.amount {
    flex: 2;
    text-align: right;
}

.separator {
    align-self: flex-start;
    height: 0;
    flex: 1.;
    min-width: 5mm;
    margin-top: 0.6em;
    border-top: 2px dashed currentColor;
}

.separator.top {
    width: 100%;
}

.amount.v {
    width: 20mm ;
    overflow-wrap: break-word;
}

</style>
