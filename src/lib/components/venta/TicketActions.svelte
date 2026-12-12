<script lang="ts">
    import { CameraPhotoSolid, EyeSolid, PrinterSolid, ReceiptSolid } from 'flowbite-svelte-icons';

    let {
        hasItems,
        isSubmitting,
        handlePrint,
        showQrModal = $bindable(false),
        showJalarModal = $bindable(false),
        viewTickets
    } = $props();
</script>

<form onsubmit={handlePrint}>
    <button type="submit" disabled={!hasItems || isSubmitting}>
        <PrinterSolid class="shrink-0 h-4 w-4" />
        <span class="button-name">Imp<p>r</p>imir</span>
    </button>
</form>
<div class="ticket-actions">
    <button type="button" onclick={() => showQrModal = true} disabled={!hasItems}>
        <EyeSolid class="shrink-0 h-4 w-4" />
        <span class="button-name"><p>V</p>er QR</span>
    </button>
    <button type="button" onclick={() => showJalarModal = true}>
        <CameraPhotoSolid class="shrink-0 h-4 w-4" />
        <span class="button-name"><p>J</p>alar tiquete</span>
    </button>
    <button type="button" onclick={viewTickets}>
        <ReceiptSolid class="shrink-0 h-4 w-4" />
        <span class="button-name"><p>T</p>iquetes</span>
    </button>
</div>

<style>
    form {
        width: 100%;
        margin: 0.75rem 0;
    }

    form > button {
        width: 100%;
        min-height: 2.5rem;
    }

    .ticket-actions {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
    }

    .ticket-actions button {
        min-width: 0;
        min-height: 2.5rem;
    }
</style>
