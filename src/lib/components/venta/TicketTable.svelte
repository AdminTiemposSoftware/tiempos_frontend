<script lang="ts">
    type TicketEntry = {
        type: 'number' | 'named';
        number: string;
        price: number;
        reventadoAmount: number;
        amount_name: string | null;
    };

    let {
        entries = [],
        selectedRowIndex = $bindable(0),
        deleteEntry
    } = $props();
</script>

<div class="sold-table scroll-thin">
    <table>
        <thead>
            <tr><th>Número</th><th>Monto</th><th aria-label="Acciones"></th></tr>
        </thead>
        <tbody>
            {#each entries as entry: TicketEntry, index}
                <tr
                    class:selected-row={index === selectedRowIndex}
                    onclick={() => selectedRowIndex = index}
                    aria-selected={index === selectedRowIndex}
                >
                    <td>{entry.number}</td>
                    <td class="amount-cell">
                        {#if entry.amount_name}
                            <span>{entry.amount_name}</span>
                        {:else if entry.price > 0}
                            <span>₡{entry.price}</span>
                        {/if}
                        {#if entry.reventadoAmount > 0}
                            <span class="reventado-badge">₡{entry.reventadoAmount}</span>
                        {/if}
                    </td>
                    <td class="delete-cell">
                        <button type="button" class="negative" aria-label={`Eliminar número ${entry.number}`} onclick={() => deleteEntry(index)}>×</button>
                    </td>
                </tr>
            {/each}
        </tbody>
    </table>
</div>

<style>
    .sold-table {
        max-height: 330px;
        overflow: auto;
        border: 1px solid #ccc;
        background: white;
    }

    table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
    }

    th,
    td {
        padding: 0.4rem 0.55rem;
        text-align: left;
        border: 1px solid #ddd;
    }

    th {
        position: sticky;
        top: 0;
        z-index: 1;
        background: var(--color-box-background);
    }

    th:last-child,
    .delete-cell {
        width: 3.5rem;
        text-align: center;
    }

    tr:hover {
        background: #f9fafb;
    }

    .selected-row {
        outline: 2px solid var(--color-theme-1);
        outline-offset: -2px;
    }

    .amount-cell {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.4rem;
    }

    .reventado-badge {
        display: inline-flex;
        align-items: center;
        border-radius: 9999px;
        padding: 0.1rem 0.5rem;
        color: white;
        background: #dc2626;
        font-size: 0.75rem;
        font-weight: 700;
        white-space: nowrap;
    }

    .delete-cell button {
        width: 100%;
        padding: 0.2rem;
    }
</style>
