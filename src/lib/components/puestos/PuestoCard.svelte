<script lang="ts">
	import { PenSolid, TrashBinSolid } from 'flowbite-svelte-icons';
	import PuestoDrawsTable from './PuestoDrawsTable.svelte';
	import PuestoUsersTable from './PuestoUsersTable.svelte';

	type PuestoUser = { id?: number; username: string; name: string; phone: string };
	type ProhibitedNumber = {
		id: number;
		number: number;
		amount: number | string;
		starter: number | string;
		can_sell_after_amount: boolean;
		by_amount: boolean;
		by_percentage: boolean;
	};
	type Puesto = {
		id?: number;
		name: string;
		location: string;
		prohibited_percentage?: number | string;
		comission?: number | string | null;
		buy: number | '' | null;
		buy_first_place: number | '' | null;
		user_count?: number;
		draw_count?: number;
		users: PuestoUser[];
		sorteos: Array<{
			draw_schedule_id: number;
			draw_name: string;
			draw_schedule_name: string;
			comission: string;
			prohibited_percentage?: number | string;
			buy?: number | '' | null;
			buy_first_place?: number | '' | null;
			prohibitedNumbers: ProhibitedNumber[];
		}>;
	};

	let {
		puesto,
		expanded,
		onToggle,
		onEdit,
		onDelete,
		onCreateUser,
		onEditUser,
		onAddProhibited,
		onEditProhibited,
		onDeleteProhibited
	}: {
		puesto: Puesto;
		expanded: boolean;
		onToggle: (id: number) => void;
		onEdit: (puesto: Puesto) => void;
		onDelete: (puesto: Puesto) => void;
		onCreateUser: (puesto: Puesto) => void;
		onEditUser: (puesto: Puesto, user: PuestoUser) => void;
		onAddProhibited: (sorteo: { draw_schedule_id: number }) => void;
		onEditProhibited: (
			sorteo: { draw_schedule_id: number },
			prohibited: ProhibitedNumber
		) => void;
		onDeleteProhibited: (
			sorteo: { draw_schedule_id: number },
			prohibited: ProhibitedNumber
		) => void;
	} = $props();

	const puestoId = $derived(puesto.id ?? 0);
</script>

<div class="panel-card">
	<div
		class="panel-toggle"
		onclick={() => onToggle(puestoId)}
		onkeydown={(event) => event.key === 'Enter' && onToggle(puestoId)}
		role="button"
		tabindex="0"
		aria-expanded={expanded}
	>
		<div class="panel-info">
			<span class="panel-title">{puesto.name}</span>
			<span class="puesto-location">{puesto.location}</span>
			<div class="chip-row">
				<span class="chip chip--muted">{puesto.user_count ?? puesto.users.length} usuarios</span>
				<span class="chip chip--muted">{puesto.draw_count ?? puesto.sorteos.length} sorteos</span>
				<span class="chip chip--muted">Prohibidos al {puesto.prohibited_percentage}%</span>
				{#if puesto.comission !== null && puesto.comission !== undefined}
					<span class="chip chip--muted">Comisión {Number(puesto.comission).toFixed(0)}%</span>
				{/if}
				{#if puesto.buy !== null && puesto.buy !== undefined}
					<span class="chip chip--muted">Compra al {Number(puesto.buy).toFixed(0)}%</span>
				{/if}
				{#if puesto.buy_first_place !== null && puesto.buy_first_place !== undefined}
					<span class="chip chip--muted">Compra el primero al {Number(puesto.buy_first_place).toFixed(0)}%</span>
				{/if}
			</div>
		</div>
		<div class="options-buttons">
			<button
				class="neutral"
				onclick={(event) => {
					event.stopPropagation();
					onEdit(puesto);
				}}
			>
				<PenSolid class="shrink-0 h-4 w-4" />
			</button>
			<button
				class="negative"
				onclick={(event) => {
					event.stopPropagation();
					onDelete(puesto);
				}}
			>
				<TrashBinSolid class="shrink-0 h-4 w-4" />
			</button>
		</div>
	</div>
	{#if expanded}
		<div class="panel-content panel-content--filled">
			<div class="subsection column">
				<PuestoUsersTable
					users={puesto.users}
					onAdd={() => onCreateUser(puesto)}
					onEdit={(user) => onEditUser(puesto, user)}
				/>
				<PuestoDrawsTable
					sorteos={puesto.sorteos}
					{onAddProhibited}
					{onEditProhibited}
					{onDeleteProhibited}
				/>
			</div>
		</div>
	{/if}
</div>

<style>
	.puesto-location {
		color: rgba(0, 0, 0, 0.6);
		font-size: 0.9rem;
	}

	.panel-info {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}

	.chip-row {
		margin-top: 0.5rem;
	}

	.panel-content--filled {
		background: #fff;
		border-top: 1px solid var(--color-border);
		border-bottom-left-radius: 0.5rem;
		border-bottom-right-radius: 0.5rem;
	}

	.subsection {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.subsection.column {
		flex-direction: row;
		width: 100%;
	}
</style>
