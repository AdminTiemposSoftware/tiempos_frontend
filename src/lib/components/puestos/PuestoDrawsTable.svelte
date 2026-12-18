<script lang="ts">
	type PuestoSorteo = {
		draw_name: string;
		draw_schedule_name: string;
		comission: string;
		prohibited_percentage?: number | string;
		buy?: number | '' | null;
		buy_first_place?: number | '' | null;
	};

	let { sorteos }: { sorteos: PuestoSorteo[] } = $props();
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
						<th>Prohibidos</th>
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
</style>
