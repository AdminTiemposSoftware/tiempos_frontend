<script lang="ts">
    import { onMount } from 'svelte';
    import { acts } from '@tadashi/svelte-notification';
    import { auth } from '../../stores/auth';
    import {
        reventadoSellingMatrix,
        sellingMatrix,
        total,
        prohibitedNumbers
    } from '../../stores/UpdateSellMatrix';
    import { formatAmount } from '../../printing/printing';
    import ConfirmModalWithInput from '../ConfirmModalWithInput.svelte';
    import JalarTicketModal from './JalarTicketModal.svelte';
    import QrModal from './QrModal.svelte';
    import SaleActions from './SaleActions.svelte';
    import SaleForm from './SaleForm.svelte';
    import TicketActions from './TicketActions.svelte';
    import TicketPreviewModal from './TicketPreviewModal.svelte';
    import TicketTable from './TicketTable.svelte';
    import TicketsModal from './TicketsModal.svelte';

    type TicketDetail = {
        number: string;
        amount: number;
        amount_name: string | null;
        is_reventado: number;
        is_megareventado: number;
        reventadoForId?: number;
        id: number;
    };

    type SoldOrderEntry =
        | { type: 'number'; id: number }
        | { type: 'named'; id: number };

    type TicketRowEntry = {
        type: 'number' | 'named';
        number: string;
        price: number;
        reventadoAmount: number;
        amount_name: string | null;
        ids: number[];
    };

    let {
        getTickets,
        getSoldNumbersForTicket,
        getSoldAmountNamesForTicket,
        getSoldEntriesForTicket,
        selectedBet,
        selectedDate,
        showingReventadoMatrix = $bindable(false),
        isPrintConfirmationOpen = $bindable(false),
        amountNameItems = []
    } = $props();

    let previousSelectedScheduleId: number | null = null;
    let hasObservedSelectedSchedule = false;
    let sold = $state<Record<string, number>>({});
    let unnamedSoldEntries = $state<TicketDetail[]>([]);
    let namedSoldEntries = $state<TicketDetail[]>([]);
    let soldOrder = $state<SoldOrderEntry[]>([]);
    let nextEntryId = 0;
    let priceValue = $state('');
    let numberValue = $state('');
    let reventadoAmountValue = $state('');
    let showReventadoAmount = $state(false);
    let selectedAmountName = $state<string | null>(null);
    let isMegareventado = $state(false);
    let randomCount = $state(1);
    let priceInput = $state<HTMLInputElement>();
    let numberInput = $state<HTMLInputElement>();
    let randomCountInput = $state<HTMLInputElement>();
    let showTicketsModal = $state(false);
    let showJalarModal = $state(false);
    let showQrModal = $state(false);
    let showTicketPreviewModal = $state(false);
    let showConfirmModal = $state(false);
    let isSubmitting = $state(false);
    let selectedRowIndex = $state(0);
    let tickets = $state<any[]>([]);
    let details = $state('');
    let detailsSnapshot = $state('');
    let soldSnapshot = $state<Record<string, number>>({});
    let namedSoldEntriesSnapshot = $state<TicketDetail[]>([]);
    let ticketEntriesSnapshot = $state<TicketDetail[]>([]);
    let soldAmountNamesSnapshot = $state<Record<string, string | null>>({});
    let createdTicket = $state<any>(null);
    let ticketPreviewBet = $state<any>(null);
    let ticketPreviewDate = $state('');

    const utcMinus6Date = new Date(Date.now() - 6 * 60 * 60 * 1000);
    const today = utcMinus6Date.toISOString().split('T')[0];

    const soldAmount = $derived(
        Object.values(sold).reduce((sum, amount) => sum + amount, 0)
        + namedSoldEntries.reduce((sum, entry) => sum + entry.amount, 0)
    );

    const displayedSoldEntries = $derived.by(() => {
        const rows: TicketRowEntry[] = [];
        for (const order of soldOrder) {
            const sourceEntries = order.type === 'number' ? unnamedSoldEntries : namedSoldEntries;
            const entry = sourceEntries.find((item) => item.id === order.id);
            if (!entry || entry.reventadoForId !== undefined) continue;

            const reventadoEntry = sourceEntries.find((item) => item.reventadoForId === entry.id);
            rows.push({
                type: order.type,
                number: entry.number,
                price: entry.is_reventado ? 0 : entry.amount,
                reventadoAmount: reventadoEntry?.amount ?? (entry.is_reventado ? entry.amount : 0),
                amount_name: entry.amount_name,
                ids: [entry.id, ...(reventadoEntry ? [reventadoEntry.id] : [])]
            });
        }
        return rows.reverse();
    });

    onMount(() => priceInput?.focus());

    $effect(() => {
        const currentScheduleId = selectedBet?.schedule_id ?? null;
        if (!hasObservedSelectedSchedule) {
            previousSelectedScheduleId = currentScheduleId;
            hasObservedSelectedSchedule = true;
            return;
        }
        if (currentScheduleId === previousSelectedScheduleId) return;

        previousSelectedScheduleId = currentScheduleId;
        if (!selectedBet || selectedBet.draw_is_reventado) return;

        const hasPendingTicket = unnamedSoldEntries.length > 0
            || namedSoldEntries.length > 0
            || Boolean(
                priceValue
                || numberValue
                || reventadoAmountValue
                || showReventadoAmount
                || selectedAmountName
                || isMegareventado
            );
        if (!hasPendingTicket) return;

        cleanSell();
        acts.add({
            message: 'Tiquete limpiado: sorteo sin reventado.',
            mode: 'warning',
            lifetime: 3
        });
    });

    function updateSalesData(numbers: string[], price: number, amountName: string | null = null) {
        if (!Number.isFinite(price) || price <= 0 || numbers.length === 0) return;

        const reventadoAmount = Number.parseInt(reventadoAmountValue.replace(/\./g, ''), 10);
        if (
            Boolean(selectedBet?.draw_is_reventado)
            && Number.isFinite(reventadoAmount)
            && reventadoAmount > 0
            && reventadoAmount >= price
        ) {
            acts.add({
                message: 'Reventado debe ser menor que el monto.',
                mode: 'warning',
                lifetime: 3
            });
            return;
        }
        const applyReventado = Boolean(selectedBet?.draw_is_reventado)
            && Number.isFinite(reventadoAmount)
            && reventadoAmount > 0;

        if (amountName) {
            const newEntries = numbers.flatMap((number): TicketDetail[] => {
                const normalizedNumber = number.padStart(2, '0');
                const normalEntryId = nextEntryId++;
                const entries: TicketDetail[] = [{
                    number: normalizedNumber,
                    amount: price,
                    amount_name: amountName,
                    is_reventado: 0,
                    is_megareventado: 0,
                    id: normalEntryId
                }];
                if (applyReventado) {
                    entries.push({
                        number: normalizedNumber,
                        amount: reventadoAmount,
                        amount_name: amountName,
                        is_reventado: 1,
                        is_megareventado: 0,
                        reventadoForId: normalEntryId,
                        id: nextEntryId++
                    });
                }
                return entries;
            });
            namedSoldEntries = [...namedSoldEntries, ...newEntries];
            soldOrder = [
                ...soldOrder,
                ...newEntries.map((entry) => ({ type: 'named' as const, id: entry.id }))
            ];
        } else {
            const newEntries = numbers.flatMap((number): TicketDetail[] => {
                const normalizedNumber = number.padStart(2, '0');
                const normalEntryId = nextEntryId++;
                const entries: TicketDetail[] = [{
                    number: normalizedNumber,
                    amount: price,
                    amount_name: null,
                    is_reventado: 0,
                    is_megareventado: Number(isMegareventado),
                    id: normalEntryId
                }];
                if (applyReventado) {
                    entries.push({
                        number: normalizedNumber,
                        amount: reventadoAmount,
                        amount_name: null,
                        is_reventado: 1,
                        is_megareventado: 0,
                        reventadoForId: normalEntryId,
                        id: nextEntryId++
                    });
                }
                return entries;
            });
            const nextSold = { ...sold };
            for (const entry of newEntries) {
                nextSold[entry.number] = (nextSold[entry.number] ?? 0) + entry.amount;
            }
            sold = nextSold;
            unnamedSoldEntries = [...unnamedSoldEntries, ...newEntries];
            soldOrder = [
                ...soldOrder,
                ...newEntries.map((entry) => ({ type: 'number' as const, id: entry.id }))
            ];
        }

        priceValue = '';
        numberValue = '';
        reventadoAmountValue = '';
        showReventadoAmount = false;
        selectedAmountName = null;
        isMegareventado = false;
        priceInput?.focus();
    }

    function buildNumbersPayload(entries: TicketDetail[]) {
        const grouped = new Map<string, {
            number: number;
            amount: number;
            is_reventado: number;
            is_megareventado: number;
            amount_name: string | null;
        }>();

        for (const entry of entries) {
            const number = Number.parseInt(entry.number, 10);
            const key = `${number}:${entry.is_reventado}:${entry.is_megareventado}:${entry.amount_name ?? ''}`;
            const current = grouped.get(key);
            if (current) {
                current.amount += entry.amount;
            } else {
                grouped.set(key, {
                    number,
                    amount: entry.amount,
                    is_reventado: entry.is_reventado,
                    is_megareventado: entry.is_megareventado,
                    amount_name: entry.amount_name
                });
            }
        }
        return [...grouped.values()];
    }

    function currentAmountsByNumber() {
        const amounts = { ...sold };
        for (const entry of namedSoldEntries) {
            amounts[entry.number] = (amounts[entry.number] ?? 0) + entry.amount;
        }
        return amounts;
    }

    function hasProhibitedNumbers(amounts: Record<string, number>) {
        const prohibitedInSold = $prohibitedNumbers.filter((item) =>
            amounts[item.number] !== undefined && item.can_sell_after_amount === false
        );
        if (prohibitedInSold.length === 0) return false;

        const currentMatrix = Object.fromEntries(
            Object.entries($sellingMatrix).filter(([number]) =>
                prohibitedInSold.some((item) => item.number === Number(number))
            )
        );
        const exceededByAmount = prohibitedInSold.filter((item) =>
            item.by_amount && Number(currentMatrix[item.number] ?? 0) >= item.amount
        );

        if (exceededByAmount.length > 0) {
            acts.add({
                message: exceededByAmount.length === 1
                    ? `El número ${exceededByAmount[0].number} excede el monto permitido.`
                    : `Los números ${exceededByAmount.map((item) => item.number).join(', ')} exceden el monto permitido.`,
                mode: 'error',
                lifetime: 3
            });
            return true;
        }

        const percentageLimit = $total * ($auth.user?.prohibitedPercentage
            ? $auth.user.prohibitedPercentage / 100
            : 100);
        const exceededByPercentage = prohibitedInSold.filter((item) =>
            item.by_percentage
            && Number(currentMatrix[item.number] ?? 0) >= percentageLimit
            && Number(currentMatrix[item.number] ?? 0) >= item.starter
        );
        if (exceededByPercentage.length > 0) {
            acts.add({
                message: exceededByPercentage.length === 1
                    ? `El número ${exceededByPercentage[0].number} excede lo que tienes permitido vender.`
                    : `Los números ${exceededByPercentage.map((item) => item.number).join(', ')} exceden lo que tienes permitido vender.`,
                mode: 'error',
                lifetime: 3
            });
            return true;
        }
        return false;
    }

    function canSellSelectedNumbers(drawScheduleId: number) {
        if (!drawScheduleId) {
            acts.add({ message: 'No se ha seleccionado un sorteo.', mode: 'error', lifetime: 3 });
            return false;
        }
        if (Object.keys(sold).length === 0 && namedSoldEntries.length === 0) {
            acts.add({ message: 'No hay números seleccionados.', mode: 'error', lifetime: 3 });
            return false;
        }
        return true;
    }

    function snapshotBetForPreview(bet: any) {
        if (!bet) return null;
        return {
            ...bet,
            positions: Array.isArray(bet.positions)
                ? bet.positions.map((position: any) => ({ ...position }))
                : []
        };
    }

    async function processTicket() {
        const drawScheduleId = selectedBet?.schedule_id ?? selectedBet?.draw_schedule_id;
        if (!canSellSelectedNumbers(drawScheduleId)) return;
        if (hasProhibitedNumbers(currentAmountsByNumber())) return;

        soldSnapshot = { ...sold };
        namedSoldEntriesSnapshot = [...namedSoldEntries];
        ticketEntriesSnapshot = [...unnamedSoldEntries, ...namedSoldEntries];
        soldAmountNamesSnapshot = {};
        isSubmitting = true;

        try {
            const response = await fetch('/puesto/venta', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: selectedDate,
                    draw_schedule_id: drawScheduleId,
                    details,
                    numbers: buildNumbersPayload([...unnamedSoldEntries, ...namedSoldEntries])
                })
            });

            if (!response.ok) {
                const errorBody = await response.text();
                console.error('No se pudo crear el tiquete.', {
                    status: response.status,
                    statusText: response.statusText,
                    response: errorBody || '(respuesta vacía)'
                });
                acts.add({ message: 'Hubo un error al crear el tiquete.', mode: 'error', lifetime: 3 });
                return;
            }

            const payload = await response.json().catch(() => null);
            createdTicket = Array.isArray(payload?.items) ? payload.items[0] : null;
            ticketPreviewBet = snapshotBetForPreview(selectedBet);
            ticketPreviewDate = selectedDate;

            if (selectedDate === today) {
                sellingMatrix.update((matrix) => {
                    for (const entry of ticketEntriesSnapshot.filter((item) => !item.is_reventado)) {
                        matrix[entry.number] = (matrix[entry.number] || 0) + entry.amount;
                    }
                    return matrix;
                });
                reventadoSellingMatrix.update((matrix) => {
                    for (const entry of ticketEntriesSnapshot.filter((item) => item.is_reventado)) {
                        matrix[entry.number] = (matrix[entry.number] || 0) + entry.amount;
                    }
                    return matrix;
                });
                total.update((current) =>
                    current
                    + Object.values(soldSnapshot).reduce((sum, amount) => sum + amount, 0)
                    + namedSoldEntriesSnapshot.reduce((sum, entry) => sum + entry.amount, 0)
                );
            }

            detailsSnapshot = details;
            details = '';
            cleanSell();
            showTicketPreviewModal = true;
        } catch (error) {
            console.error('Error inesperado al crear el tiquete.', error);
            acts.add({ message: 'Hubo un error al crear el tiquete.', mode: 'error', lifetime: 3 });
        } finally {
            isSubmitting = false;
        }
    }

    function cleanSell() {
        sold = {};
        unnamedSoldEntries = [];
        namedSoldEntries = [];
        soldOrder = [];
        priceValue = '';
        numberValue = '';
        reventadoAmountValue = '';
        showReventadoAmount = false;
        showingReventadoMatrix = false;
        selectedAmountName = null;
        isMegareventado = false;
        selectedRowIndex = 0;
    }

    function deleteEntry(index: number) {
        const row = displayedSoldEntries[index];
        if (!row) return;

        const idsToDelete = new Set(row.ids);
        const removedUnnamedEntries = unnamedSoldEntries.filter((entry) => idsToDelete.has(entry.id));
        const nextSold = { ...sold };
        for (const entry of removedUnnamedEntries) {
            const amount = (nextSold[entry.number] ?? 0) - entry.amount;
            if (amount <= 0) delete nextSold[entry.number];
            else nextSold[entry.number] = amount;
        }
        sold = nextSold;
        unnamedSoldEntries = unnamedSoldEntries.filter((entry) => !idsToDelete.has(entry.id));
        namedSoldEntries = namedSoldEntries.filter((entry) => !idsToDelete.has(entry.id));
        soldOrder = soldOrder.filter((item) => !idsToDelete.has(item.id));
        selectedRowIndex = Math.max(0, Math.min(selectedRowIndex, displayedSoldEntries.length - 1));
    }

    function loadTicketEntries(entries: Array<{
        number: string;
        amount: number;
        amount_name: string | null;
        is_reventado?: number | boolean;
        is_megareventado?: number | boolean;
    }>) {
        const nextSold: Record<string, number> = {};
        const nextUnnamed: TicketDetail[] = [];
        const nextNamed: TicketDetail[] = [];
        const nextOrder: SoldOrderEntry[] = [];

        for (const item of entries) {
            const number = String(item.number).padStart(2, '0');
            const entry: TicketDetail = {
                number,
                amount: Number(item.amount) || 0,
                amount_name: item.amount_name ?? null,
                is_reventado: Number(Boolean(item.is_reventado)),
                is_megareventado: Number(Boolean(item.is_megareventado)),
                id: nextEntryId++
            };
            if (entry.amount_name) {
                nextNamed.push(entry);
                nextOrder.push({ type: 'named', id: entry.id });
            } else {
                nextUnnamed.push(entry);
                nextOrder.push({ type: 'number', id: entry.id });
                nextSold[number] = (nextSold[number] ?? 0) + entry.amount;
            }
        }

        const allEntries = [...nextUnnamed, ...nextNamed];
        const pairedBaseIds = new Set<number>();
        for (const reventadoEntry of allEntries.filter((entry) => entry.is_reventado)) {
            const baseEntry = allEntries.find((entry) =>
                !entry.is_reventado
                && !pairedBaseIds.has(entry.id)
                && entry.number === reventadoEntry.number
                && entry.amount_name === reventadoEntry.amount_name
            );
            if (baseEntry) {
                reventadoEntry.reventadoForId = baseEntry.id;
                pairedBaseIds.add(baseEntry.id);
            }
        }

        sold = nextSold;
        unnamedSoldEntries = nextUnnamed;
        namedSoldEntries = nextNamed;
        soldOrder = nextOrder;
        numberInput?.focus();
    }

    async function viewTickets() {
        tickets = await getTickets();
        showTicketsModal = true;
    }

    function handlePrint(event?: SubmitEvent) {
        event?.preventDefault();
        const drawScheduleId = selectedBet?.schedule_id ?? selectedBet?.draw_schedule_id;
        if (
            !showTicketPreviewModal
            && canSellSelectedNumbers(drawScheduleId)
            && !hasProhibitedNumbers(currentAmountsByNumber())
        ) showConfirmModal = true;
    }

    async function handleConfirmDetails() {
        showConfirmModal = false;
        await processTicket();
    }

    async function handleKeydown(event: KeyboardEvent) {
        if (event.repeat) return;
        if (showConfirmModal) {
            if (event.key === 'Enter') {
                event.preventDefault();
                await handleConfirmDetails();
            }
            return;
        }
        if (showTicketPreviewModal || showTicketsModal || showJalarModal || showQrModal) return;

        switch (event.key) {
            case 'r':
            case 'R':
                handlePrint();
                break;
            case 't':
            case 'T':
                await viewTickets();
                break;
            case 'j':
            case 'J':
                showJalarModal = true;
                break;
            case 'q':
            case 'Q':
                hasProhibitedNumbers(currentAmountsByNumber());
                break;
            case 'x':
            case 'X':
                if (displayedSoldEntries.length > 0) deleteEntry(selectedRowIndex);
                break;
            case 'ArrowDown':
                event.preventDefault();
                selectedRowIndex = Math.min(selectedRowIndex + 1, displayedSoldEntries.length - 1);
                break;
            case 'ArrowUp':
                event.preventDefault();
                selectedRowIndex = Math.max(selectedRowIndex - 1, 0);
                break;
        }
    }

    $effect(() => {
        isPrintConfirmationOpen = showConfirmModal;
    });
</script>

<svelte:window onkeydown={handleKeydown} />

<TicketPreviewModal
    bind:showTicketPreviewModal
    createdTicket
    bind:sold={soldSnapshot}
    amountNames={soldAmountNamesSnapshot}
    entries={ticketEntriesSnapshot}
    details={detailsSnapshot}
    selectedBet={ticketPreviewBet}
    selectedDate={ticketPreviewDate}
/>

<QrModal
    bind:showQRModal={showQrModal}
    data={sold}
    total={soldAmount}
    date={selectedDate}
    onClose={() => showQrModal = false}
/>

<ConfirmModalWithInput
    bind:showModal={showConfirmModal}
    message="¿Desea agregar algún detalle?"
    bind:input={details}
    confirm={handleConfirmDetails}
/>

<TicketsModal
    bind:showTicketModal={showTicketsModal}
    bind:tickets
    bind:numbersSold={sold}
    {getSoldNumbersForTicket}
    {getSoldAmountNamesForTicket}
    {getSoldEntriesForTicket}
    loadSoldEntries={loadTicketEntries}
/>

<JalarTicketModal
    bind:showModal={showJalarModal}
    bind:numbersSold={sold}
    loadSoldEntries={loadTicketEntries}
/>

<div class="sell">
    {#if selectedAmountName}
        <span class="selected-amount-name">Rifa: {selectedAmountName}</span>
    {/if}
    <span class="sold-amount">Tiquete: ₡{formatAmount(soldAmount)}</span>

    <SaleForm
        bind:priceValue
        bind:numberValue
        bind:reventadoAmountValue
        bind:showReventadoAmount
        bind:showingReventadoMatrix
        bind:priceInput
        bind:numberInput
        showReventado={Boolean(selectedBet?.draw_is_reventado)}
        bind:selectedAmountName
        {amountNameItems}
        {updateSalesData}
    />

    <SaleActions
        {sold}
        hasNamedEntries={namedSoldEntries.length > 0}
        hasPendingSale={Boolean(
            priceValue
            || numberValue
            || reventadoAmountValue
            || showReventadoAmount
            || selectedAmountName
            || isMegareventado
        )}
        bind:priceValue
        bind:priceInput
        bind:randomCount
        bind:randomCountInput
        {updateSalesData}
        clearSell={cleanSell}
    />

    <div class="sold">
        <TicketTable
            entries={displayedSoldEntries}
            bind:selectedRowIndex
            deleteEntry={deleteEntry}
        />
        <TicketActions
            hasItems={Object.keys(sold).length > 0 || namedSoldEntries.length > 0}
            {isSubmitting}
            handlePrint={handlePrint}
            bind:showQrModal
            bind:showJalarModal
            viewTickets={viewTickets}
        />
    </div>
</div>

<style>
    .sell {
        display: flex;
        flex: 0.75;
        flex-direction: column;
        gap: 0.75rem;
        width: 100%;
        padding: 1rem;
        box-sizing: border-box;
        position: relative;
        background: #fff;
        border: 1px dashed var(--color-border);
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.08);
        height: 100%;
    }

    .selected-amount-name {
        position: absolute;
        top: 1rem;
        right: 1rem;
        max-width: 45%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .sold-amount {
        margin: 0;
        font-size: 1.15rem;
        font-weight: 600;
    }

    .sold {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
        width: 100%;
        gap: 0.25rem;
    }
</style>
