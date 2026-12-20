<script lang="ts">
	type PuestoSorteo = {
		draw_schedule_id: number;
		draw_name: string;
		draw_schedule_name: string;
		comission: string;
		prohibited_percentage?: number | string;
		buy?: number | '' | null;
		buy_first_place?: number | '' | null;
		prohibitedNumbers: ProhibitedNumber[];
	};

	type ProhibitedNumber = {
		id: number;
		number: number;
		amount: number | string;
		starter: number | string;
		can_sell_after_amount: boolean;
		by_amount: boolean;
		by_percentage: boolean;
	};

	let {
		sorteos,
		onAddProhibited,
		onEditProhibited,
		onDeleteProhibited
	}: {
		sorteos: PuestoSorteo[];
		onAddProhibited: (sorteo: PuestoSorteo) => void;
		onEditProhibited: (sorteo: PuestoSorteo, prohibited: ProhibitedNumber) => void;
		onDeleteProhibited: (sorteo: PuestoSorteo, prohibited: ProhibitedNumber) => void;
	} = $props();
</script>

<div class="sub-subsection">
	<h3>Sorteos asociados</h3>
	{#if sorteos.length === 0}
		<p class="empty-state">Sin sorteos asignados.</p>
	{:else}
		<div class="table-scroll table-scroll--rows">
			<table class="mini-table">
				<thead>
					<tr>
						<th>Sorteo</th>
						<th>Comisión</th>
						<th>(%) Prohibidos</th>
						<th>Numberos prohibidos</th>
						<th>Compra</th>
						<th>Compra el primero</th>
					</tr>
				</thead>
				<tbody>
					{#each sorteos as sorteo}
						<tr>
							<td>{sorteo.draw_name} {sorteo.draw_schedule_name}</td>
							<td>{Number(sorteo.comission).toFixed(0)}%</td>
							<td>{sorteo.prohibited_percentage != null ? `${Number(sorteo.prohibited_percentage).toFixed(0)}%` : 'N/A'}</td>
							<td>
								<div class="prohibited-cell">
									{#if sorteo.prohibitedNumbers?.length}
										{#each sorteo.prohibitedNumbers as prohibited (prohibited.id)}
											<div class="prohibited-number">
												<button
													type="button"
													class="edit-prohibited"
													aria-label={`Editar número prohibido ${String(prohibited.number).padStart(2, '0')}`}
													title="Editar número prohibido"
													onclick={() => onEditProhibited(sorteo, prohibited)}
												>
													{String(prohibited.number).padStart(2, '0')}
												</button>
												<button
													type="button"
													class="remove-prohibited"
													aria-label={`Eliminar número prohibido ${String(prohibited.number).padStart(2, '0')}`}
													title="Eliminar número prohibido"
													onclick={() => onDeleteProhibited(sorteo, prohibited)}
												>
													×
												</button>
											</div>
										{/each}
									{:else}
										<span>N/A</span>
									{/if}
									<button
										type="button"
										class="add-prohibited"
										aria-label="Agregar número prohibido"
										title="Agregar número prohibido"
										onclick={() => onAddProhibited(sorteo)}
									>
										+
									</button>
								</div>
							</td>
							<td>{sorteo.buy != null ? `${Number(sorteo.buy).toFixed(0)}%` : 'N/A'}</td>
							<td>{sorteo.buy_first_place != null ? `${Number(sorteo.buy_first_place).toFixed(0)}%` : 'N/A'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>

<style>
	.sub-subsection {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 1rem;
	}

	.sub-subsection h3 {
		margin: 0;
		font-size: 1rem;
	}

	.mini-table {
		width: 100%;
		border-collapse: collapse;
	}

	.mini-table th,
	.mini-table td {
		padding: 0.5rem 0.6rem;
		text-align: left;
		border-bottom: 1px solid var(--color-border);
		font-size: 0.9rem;
	}

	.mini-table th {
		color: rgba(0, 0, 0, 0.6);
		font-weight: 600;
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.prohibited-cell {
		display: flex;
		gap: 0.4rem;
		align-items: center;
		flex-wrap: wrap;
	}

	.prohibited-number {
		display: flex;
		align-items: stretch;
		border: 1px solid var(--color-border);
		overflow: hidden;
	}

	.edit-prohibited {
		display: flex;
		flex: 1 1 auto;
		align-items: center;
		border: 0;
		padding: 0.2rem 0.4rem;
		background: transparent;
		color: inherit;
		cursor: pointer;
		font: inherit;
	}

	.edit-prohibited:hover {
		text-decoration: underline;
	}

	.remove-prohibited {
		display: grid;
		flex: 0 0 1.5rem;
		width: 1.5rem;
		min-height: 1.5rem;
		padding: 0;
		place-items: center;
		border: 0;
		border-left: 1px solid var(--color-border);
		background: transparent;
		color: inherit;
		cursor: pointer;
		opacity: 0.7;
		line-height: 1;
	}

	.remove-prohibited:hover,
	.remove-prohibited:focus-visible {
		opacity: 1;
	}

	.add-prohibited {
		display: grid;
		width: 1.75rem;
		height: 1.75rem;
		padding: 0;
		place-items: center;
		font-size: 0.75rem;
		white-space: nowrap;
	}
</style>
