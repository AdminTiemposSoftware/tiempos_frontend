<script lang="ts">
    import { goto } from '$app/navigation';
    import Matrix from "$lib/components/venta/Matrix.svelte";
    import Sell from "$lib/components/venta/Sell.svelte";
    import SellHeader from "$lib/components/venta/SellHeader.svelte";
    import { prohibitedNumbers } from "../../../lib/stores/UpdateSellMatrix";
    import { reventadoSellingMatrix, sellingMatrix } from "../../../lib/stores/UpdateSellMatrix";
    import { auth } from "$lib/stores/auth";
    import { total } from "../../../lib/stores/UpdateSellMatrix";

    let { data } = $props();

    type AvailableBet = {
        draw_schedule_branch_id: number;
        comission: string | number;
        schedule_id: number;
        schedule_name: string;
        schedule_time: string;
        draw_id: number;
        draw_name: string;
        draw_is_reventado: boolean;
        draw_is_megareventado: boolean;
        draw_day_id: number;
        day_name: string;
        positions: Position[];
    };

    type Position = {
        position_number: number;
        multiplier: number;
    };

    type NumberTotal = {
        id: number;
        number: number;
        amount: string | number;
        is_reventado: boolean;
        is_megareventado: boolean;
    };

    type ProhibitedNumber = {
        id: number;
        number: number;
        amount: string | number;
        starter: string | number;
        can_sell_after_amount: boolean;
        by_amount: boolean;
        by_percentage: boolean;
    };

    type TicketHeader = {
        id: number;
        relative_id: number;
        username: string;
        serial: string;
        amount: string | number;
        time: string;
        date: string;
        printed_at: string;
        detail: string | null;
        enabled: boolean;
    };

    type Numbers = {
        ticket_header_serial: string;
        number: number;
        amount: string | number;
        amount_name?: string | null;
        is_reventado: boolean;
        is_megareventado: boolean;
    };
    type TicketEntry = {
        number: string;
        amount: number;
        amount_name: string | null;
        is_reventado: boolean;
        is_megareventado: boolean;
    };

    type TicketRow = {
        id: number;
        relative_id: number;
        total: number;
        details: string;
        status?: boolean;
        date?: string;
        serial?: string;
        time?: string;
    };

    type AmountNameItem = {
        id: number;
        amount: string | number;
        name: string;
        key: string;
    };

    const utcMinus6Date = new Date(Date.now() - 6 * 60 * 60 * 1000);
    let selectedDate = $state(utcMinus6Date.toISOString().split('T')[0]);
    let selectedBet = $state<AvailableBet | null>(null);
    let showingReventadoMatrix = $state(false);
    let prohibitedPercentage = $state();
    let availableBets = $state<AvailableBet[]>([]);
    let isMatrixLoading = $state(false);
    let isPrintConfirmationOpen = $state(false);
    let tickets = $state<TicketRow[]>([]);
    let ticketNumbers = $state<Numbers[]>([]);
    let amountNameItems = $state<AmountNameItem[]>([]);
    let now = $state(new Date());

    function formatCloseTime(scheduleTime: string) {
        return scheduleTime.slice(0, 5);
    }

    $effect(() => {
        now;
        const items = Array.isArray(data?.drawItems) ? (data.drawItems as {
            draw_schedule_branch_id: number;
            comission: string | number;
            schedule_id: number;
            schedule_name: string;
            schedule_time: string;
            draw_id: number;
            draw_name: string;
            draw_is_reventado: boolean;
            draw_is_megareventado: boolean;
            draw_day_id: number;
            day_name: string;
            position_number: number;
            multiplier: number;
        }[]) : [];

        const mappedBets = Object.values(
            items.reduce((acc, item) => {
                if (!acc[item.schedule_id]) {
                    acc[item.schedule_id] = {
                        draw_schedule_branch_id: item.draw_schedule_branch_id,
                        comission: item.comission,
                        schedule_id: item.schedule_id,
                        schedule_name: item.schedule_name,
                        schedule_time: formatCloseTime(item.schedule_time),
                        draw_id: item.draw_id,
                        draw_name: item.draw_name,
                        draw_is_reventado: item.draw_is_reventado,
                        draw_is_megareventado: item.draw_is_megareventado,
                        draw_day_id: item.draw_day_id,
                        day_name: item.day_name,
                        positions: [],
                    };
                }
                acc[item.schedule_id].positions.push({
                    position_number: item.position_number,
                    multiplier: item.multiplier,
                });

            return acc;
        }, {} as Record<number, AvailableBet>));

        availableBets = mappedBets;
        const selectedScheduleId = selectedBet?.schedule_id;
        const nextSelectedBet = mappedBets.find((bet) => bet.schedule_id === selectedScheduleId)
            ?? getFirstAvailableScheduleId(mappedBets, selectedDate)
            ?? null;

        if (selectedBet?.schedule_id !== nextSelectedBet?.schedule_id) {
            selectedBet = nextSelectedBet;
            showingReventadoMatrix = false;
        }

        prohibitedPercentage = $auth.user?.prohibitedPercentage;
    });

    $effect(() => {
        const items = Array.isArray(data?.numbers) ? (data.numbers as NumberTotal[]) : [];
        const matrix = Object.fromEntries(
            Array.from({ length: 100 }, (_, i) => [i, 0])
        ) as Record<number, number>;

        const reventadoMatrix = Object.fromEntries(
            Array.from({ length: 100 }, (_, i) => [i, 0])
        ) as Record<number, number>;

        for (const item of items) {
            const amount = Number(item.amount) || 0;
            const isReventado = item.is_reventado === true || Number(item.is_reventado) === 1;
            const targetMatrix = isReventado ? reventadoMatrix : matrix;
            targetMatrix[item.number] = (targetMatrix[item.number] || 0) + amount;
        }

        sellingMatrix.set(matrix);
        reventadoSellingMatrix.set(reventadoMatrix);
        total.set(
            Object.values(matrix).reduce((sum, value) => sum + value, 0)
            + Object.values(reventadoMatrix).reduce((sum, value) => sum + value, 0)
        );

        isMatrixLoading = false;
    });

    $effect(() => {
        const scheduleId = selectedBet?.schedule_id ?? null;
        const activeScheduleId = Number(data?.selectedScheduleId ?? null);
        const activeDate = new URLSearchParams(window.location.search).get('date');
        const dateIsActive = selectedDate === activeDate;
        const scheduleIsActive = scheduleId === activeScheduleId;

        if (scheduleIsActive && dateIsActive) {
            return;
        }

        isMatrixLoading = true;

        const params = new URLSearchParams();
        if (scheduleId) {
            params.set('scheduleId', String(scheduleId));
        }
        params.set('date', selectedDate);

        void goto(`?${params.toString()}`, {
            replaceState: true,
            noScroll: true,
            keepFocus: true
        });
    });

    $effect(() => {
        const items = Array.isArray(data?.prohibitedItems) ? (data.prohibitedItems as ProhibitedNumber[]) : [];
        prohibitedNumbers.set(
            items.map((item) => ({
                id: item.id,
                number: Number(item.number),
                amount: Number(item.amount),
                starter: Number(item.starter),
                can_sell_after_amount: Boolean(item.can_sell_after_amount),
                by_amount: Boolean(item.by_amount),
                by_percentage: Boolean(item.by_percentage)
            }))
        );
    });

    $effect(() => {
        const items = Array.isArray(data?.amountNameItems) ? (data.amountNameItems as AmountNameItem[]) : [];
        amountNameItems = items.map((item) => ({
            id: item.id,
            amount: item.amount,
            name: item.name,
            key: item.key
        }));
    });

    $effect(() => {
        const intervalId = setInterval(() => {now = new Date(); }, 1000);
        return () => clearInterval(intervalId);
    });

    function parseScheduleTime(value: string) {
        if (!value) return null;

        const match = value.match(/^(\d{1,2}):(\d{2})$/);
        if (!match) return null;

        const hours = Number(match[1]);
        const minutes = Number(match[2]);

        if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
            return null;
        }

        return hours * 60 + minutes;
    }

    function isBetOpen(scheduleTime: string, currentTime: Date) {
        const scheduleMinutes = parseScheduleTime(scheduleTime);

        if (scheduleMinutes === null) {
            return false;
        }

        const currentMinutes =
            currentTime.getHours() * 60 +
            currentTime.getMinutes();

        return scheduleMinutes > currentMinutes;
    }

    function getFirstAvailableScheduleId(bets: AvailableBet[], date: string) {
        const filteredBets = date === utcMinus6Date.toISOString().split('T')[0]
            ? bets.filter((bet) => isBetOpen(bet.schedule_time, now))
            : bets;
        return filteredBets[0];
    }

    async function getTickets() {
        const scheduleId = selectedBet?.schedule_id ?? null;
        if (!scheduleId || !selectedDate) {
            tickets = [];
            ticketNumbers = [];
            return tickets;
        }

        const url = new URL('/puesto/venta/tickets', window.location.origin);
        url.searchParams.set('scheduleId', String(scheduleId));
        url.searchParams.set('date', selectedDate);

        const response = await fetch(url.toString(), { method: 'GET' });
        if (!response.ok) {
            tickets = [];
            ticketNumbers = [];
            return tickets;
        }

        const payload = await response.json().catch(() => null);
        const items = Array.isArray(payload?.items) ? (payload.items as TicketHeader[]) : [];
        const numbers = Array.isArray(payload?.numbers) ? (payload.numbers as Numbers[]) : [];
        const firstPosition = selectedBet?.positions.filter((position: {position_number: number, multiplier: number}) => position.position_number === 1)

        tickets = items
            .map((item, index) => ({ item, index }))
            .sort((a, b) => {
                const relativeIdDifference = b.item.relative_id - a.item.relative_id;
                return relativeIdDifference || a.index - b.index;
            })
            .map(({ item }) => ({
                id: item.id,
                relative_id: item.relative_id,
                username: item.username,
                scheduleName: selectedBet?.schedule_name ?? '',
                scheduleTime: selectedBet?.schedule_time ?? '',
                drawName: selectedBet?.draw_name ?? '',
                branchName: $auth.user?.branchName,
                serial: item.serial,
                total: Number(item.amount) || 0,
                details: item.detail ?? '',
                time: item.time ?? '',
                date: item.date ?? '',
                printed_at: item.printed_at ?? '',
                multiplier: firstPosition?.[0]?.multiplier ?? '',
                status: item.enabled
            }));
        ticketNumbers = numbers;

        return tickets;
    }

    function getSoldNumbersForTicket(ticketId: number): Record<string, number> {
        const ticket = tickets.find((item) => item.id === ticketId);
        if (!ticket) return {};

        return ticketNumbers
            .filter((number) => number.ticket_header_serial === ticket.serial)
            .reduce<Record<string, number>>((sold, number) => {
                const key = String(number.number).padStart(2, '0');
                const price = Number(number.amount) || 0;
                sold[key] = (sold[key] ?? 0) + price;
                return sold;
            }, {});
    }

    function getSoldAmountNamesForTicket(ticketId: number): Record<string, string | null> {
        const ticket = tickets.find((item) => item.id === ticketId);
        if (!ticket) return {};

        return ticketNumbers
            .filter((number) => number.ticket_header_serial === ticket.serial)
            .reduce<Record<string, string | null>>((names, number) => {
                names[String(number.number).padStart(2, '0')] = number.amount_name ?? null;
                return names;
            }, {});
    }

    function getSoldEntriesForTicket(ticketId: number): TicketEntry[] {
        const ticket = tickets.find((item) => item.id === ticketId);
        if (!ticket) return [];
        return ticketNumbers
            .filter((number) => number.ticket_header_serial === ticket.serial)
            .map((number) => ({
                number: String(number.number).padStart(2, '0'),
                amount: Number(number.amount) || 0,
                amount_name: number.amount_name ?? null,
                is_reventado: number.is_reventado,
                is_megareventado: number.is_megareventado
            }));
    }
</script>

<svelte:head>
	<title>Venta</title>
</svelte:head>

{#if ['branch'].includes($auth.user?.role ?? '')}
<section class="sell-container">
        <SellHeader
            bind:selectedDate={selectedDate}
            bind:availableBets={availableBets}
            bind:selectedBet={selectedBet}
            bind:showingReventadoMatrix
            bind:prohibitedPercentage={prohibitedPercentage}
            isPrintConfirmationOpen={isPrintConfirmationOpen}
        />
    <section class="set-section">
        <Sell
            getTickets={getTickets}
            selectedDate={selectedDate}
            getSoldNumbersForTicket={getSoldNumbersForTicket}
            getSoldAmountNamesForTicket={getSoldAmountNamesForTicket}
            getSoldEntriesForTicket={getSoldEntriesForTicket}
            selectedBet={selectedBet}
            prohibitedPercentage={prohibitedPercentage}
            bind:showingReventadoMatrix
            bind:isPrintConfirmationOpen={isPrintConfirmationOpen}
            amountNameItems={amountNameItems}
        />
        <Matrix
            mode={'20x5'}
            rows={20}
            columns={5}
            animateKey={selectedBet?.schedule_id ?? "none"}
            isLoading={isMatrixLoading}
            prohibitedPercentage={prohibitedPercentage}
            isReventadoDraw={Boolean(selectedBet?.draw_is_reventado)}
            bind:showingReventado={showingReventadoMatrix}
        />
    </section>
</section>
{/if}

<style>
    .sell-container {
        flex-direction: column;
        gap: 0.5rem;
        flex: 1;
        align-items: start;
    }

    .set-section {
        gap: 1rem;
        width: 100%;
        display: flex;
        flex-direction: row;
    }
</style>
