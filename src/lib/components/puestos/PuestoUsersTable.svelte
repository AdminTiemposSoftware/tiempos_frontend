<script lang="ts">
	import { PenSolid } from 'flowbite-svelte-icons';

	type PuestoUser = { id?: number; username: string; name: string; phone: string };

	let {
		users,
		onAdd,
		onEdit
	}: {
		users: PuestoUser[];
		onAdd: () => void;
		onEdit: (user: PuestoUser) => void;
	} = $props();
</script>

<div class="sub-subsection">
	<h3>Usuarios</h3>
	{#if users.length === 0}
		<p class="empty-state">Sin usuarios asignados.</p>
	{:else}
		<div class="table-scroll table-scroll--rows">
			<table class="mini-table">
				<thead>
					<tr>
						<th>Usuario</th>
						<th>Nombre</th>
						<th>Telefono</th>
						<th>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{#each users as user}
						<tr>
							<td>{user.username}</td>
							<td>{user.name}</td>
							<td>{user.phone}</td>
							<td>
								<button
									class="neutral small"
									type="button"
									onclick={(event) => {
										event.stopPropagation();
										onEdit(user);
									}}
								>
									<PenSolid class="shrink-0 h-4 w-4" />
								</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
	<button onclick={onAdd}>Agregar usuario</button>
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

	.sub-subsection button {
		margin-top: auto;
	}
</style>
