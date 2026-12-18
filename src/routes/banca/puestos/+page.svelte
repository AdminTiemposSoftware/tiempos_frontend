<script lang="ts">
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import PuestoModal from '$lib/components/puestos/PuestoModal.svelte';
	import PuestoCard from '$lib/components/puestos/PuestoCard.svelte';
	import UserModal from '../../../lib/components/puestos/UserModal.svelte';
	import { auth } from '$lib/stores/auth';
	import { invalidateBancaFilterCache } from '$lib/stores/bancaFilterCache';
	import { acts } from '@tadashi/svelte-notification'

	type Puesto = {
		id?: number;
		banking_id: number;
		name: string;
		location: string;
		prohibited_percentage?: number | string;
		comission?: number | string | null;
		buy: number | '' | null;
		buy_first_place: number | '' | null;
		user_count?: number;
		draw_count?: number;
		users: Array<{ id?: number; username: string; name: string; phone: string; password?: string }>;
		sorteos: Array<{
			draw_id: number;
			type: string;
			days: string;
			draw_name: string;
			draw_schedule_id: number;
			draw_schedule_time: string;
			draw_schedule_name: string;
			is_reventado: boolean;
			is_megareventado: boolean;
			comission: string;
			prohibited_percentage?: number | string;
			buy?: number | '' | null;
			buy_first_place?: number | '' | null;
			enabled?: boolean;
		}>;
	};

	let { data } = $props();
	let showModal = $state(false);
	let showUserModal = $state(false);
	let showDeleteModal = $state(false);
	let selectedPuesto = $state<Puesto | null>(null);
	let selectedUser = $state<{ id?: number; username: string; name: string; phone: string; password?: string }>({
		id: -1,
		username: '',
		name: '',
		phone: '',
		password: ''
	});
	let puestoToDelete = $state<Puesto | null>(null);
	let expandedPuestos = $state<number[]>([]);
	let puestos = $state<Puesto[]>([]);

	$effect(() => {
		const items: Puesto[] = Array.isArray(data?.items) ? data.items : [];
		puestos = items.map((item: Puesto) => ({
			...item,
			prohibited_percentage: Number(item.prohibited_percentage ?? 0),
			user_count: Number(item.user_count ?? 0),
			draw_count: Number(item.draw_count ?? 0),
			users: item.users ?? [],
			buy: item.buy ?? null,
			buy_first_place: item.buy_first_place ?? null,
			comission: item.comission ?? null,
			sorteos: item.sorteos ?? [],
		}));
	});

	async function togglePuesto(puestoId: number) {
		expandedPuestos = expandedPuestos.includes(puestoId)
			? expandedPuestos.filter((id) => id !== puestoId)
			: [...expandedPuestos, puestoId];

		const puesto = puestos.find((p) => p.id === puestoId);

		if (puesto && !puesto.users?.length && !puesto.sorteos?.length) {
			// Fetch users and sorteos for the puesto if not already loaded
			try {
				const response = await fetch(`/banca/puestos/${puestoId}/details`);

				if (!response.ok) {
					acts.add({
						message: 'Error al cargar los detalles del puesto',
						mode: 'error',
						lifetime: 3
					});
					return;
				}

				const data = await response.json();

				if (data) {
					const updatedPuesto = { ...puesto, users: data.usersItems ?? [], sorteos: data.drawItems ?? [] };
					puestos = puestos.map((p) => (p.id === puestoId ? updatedPuesto : p));
				}
			} catch (error) {
				console.error('Error fetching puesto details:', error);
				acts.add({
					message: 'Error al cargar los detalles del puesto',
					mode: 'error',
					lifetime: 3
				});
			};
		}
	}

	function openNewPuesto() {
		selectedPuesto = {
			banking_id: Number(data?.bankingId ?? 1),
			name: '',
			location: '',
			prohibited_percentage: 0,
			comission: 0,
			buy: null,
			buy_first_place: null,
			users: [],
			sorteos: []
		};
		showModal = true;
	}

	function handleEdit(puesto: Puesto) {
		selectedPuesto = { ...puesto };
		showModal = true;
	}

	function handleDelete(puesto: Puesto) {
		puestoToDelete = puesto;
		showDeleteModal = true;
	}

	async function handleConfirmDelete() {
		try {
			if (!puestoToDelete) {
				return;
			}
			const response = await fetch(`/banca/puestos/${puestoToDelete?.id}`, {
				method: 'DELETE'
			});

			if (!response.ok) {
				acts.add({
					message: 'Error al eliminar el puesto',
					mode: 'error',
					lifetime: 3
				});
				return;
			}

			acts.add({
				message: 'Puesto eliminado correctamente',
				mode: 'success',
				lifetime: 3
			});
			puestos = puestos.filter((item) => item.id !== puestoToDelete?.id);
			invalidateBancaFilterCache();
			expandedPuestos = expandedPuestos.filter((id) => id !== puestoToDelete?.id);
			puestoToDelete = null;
		} catch (error) {
			console.error('Error al eliminar el puesto:', error);
			acts.add({
				message: 'Error al eliminar el puesto',
				mode: 'error',
				lifetime: 3
			});
		}
	}

	async function handleAddPuesto(payload: Puesto) {
		try {
			const buy = payload.buy === '' || payload.buy === null || payload.buy === undefined
				? null
				: Number(payload.buy);

			const buy_first_place = payload.buy_first_place === '' || payload.buy_first_place === null || payload.buy_first_place === undefined
				? null
				: Number(payload.buy_first_place);

			const response = await fetch('/banca/puestos', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					banking_id: Number(payload.banking_id ?? data?.bankingId ?? 1),
					name: payload.name ?? 'Nuevo puesto',
					location: payload.location ?? '-',
					prohibited_percentage: Number(payload.prohibited_percentage ?? 0),
					comission: Number(payload.comission ?? 0),
					buy,
					buy_first_place
				})
			});

			if (!response.ok) {
				acts.add({
					message: 'Error al crear el puesto',
					mode: 'error',
					lifetime: 3
				});
				return;
			}
			invalidateBancaFilterCache();

			const result = await response.json().catch(() => null);
			const id = result?.items?.[0]?.id;
			const createdPuesto =  {
				id: id,
				banking_id: Number(payload.banking_id ?? data?.bankingId ?? 1),
				name: payload.name ?? 'Nuevo puesto',
				location: payload.location ?? '-',
				prohibited_percentage: Number(payload.prohibited_percentage ?? 0),
				comission: Number(payload.comission ?? 0),
				buy,
				buy_first_place,
				user_count: 0,
				draw_count: 0,
				users: payload.users ?? [],
				sorteos: payload.sorteos ?? []
			};

			acts.add({
				message: 'Puesto creado correctamente',
				mode: 'success',
				lifetime: 3
			});

			showModal = false;
			puestos = [...puestos, createdPuesto];
		} catch (error) {
			console.error('Error al crear el puesto:', error);
			acts.add({
				message: 'Error al crear el puesto',
				mode: 'error',
				lifetime: 3
			});
		}
	}

	async function handleUpdatePuesto(payload: { id: number, name?: string, location?: string, prohibited_percentage?: number, buy?: number | '' | null, buy_first_place?: number | '' | null, comission?: number } ) {
		try {
			if (!payload.id) {
				throw new Error('El payload debe contener un id válido para actualizar el puesto.');
			}

			const buy = payload.buy === '' || payload.buy === null || payload.buy === undefined
				? null
				: Number(payload.buy);

			const buy_first_place = payload.buy_first_place === '' || payload.buy_first_place === null || payload.buy_first_place === undefined
				? null
				: Number(payload.buy_first_place);

			const detailsResponse = await fetch(`/banca/puestos/${payload.id}/details`);
			if (!detailsResponse.ok) {
				throw new Error('No se pudieron cargar los sorteos asociados al puesto.');
			}

			const details = await detailsResponse.json().catch(() => null);
			const sorteos = Array.isArray(details?.drawItems) ? details.drawItems : [];

			const response = await fetch(`/banca/puestos/${payload.id}`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					name: payload.name ?? '',
					location: payload.location ?? '',
					prohibited_percentage: Number(payload.prohibited_percentage ?? 0),
					comission: Number(payload.comission ?? 0),
					buy,
					buy_first_place
				})
			});

			if (!response.ok) {
				acts.add({
					message: 'Error al actualizar el puesto',
					mode: 'error',
					lifetime: 3
				});
				return;
			}
			invalidateBancaFilterCache();

			for (const sorteo of sorteos) {
				if (!sorteo.draw_schedule_id) {
					throw new Error('Uno de los sorteos asociados no tiene un id de horario válido.');
				}

				const scheduleResponse = await fetch('/banca/sorteos/draw-schedule-branch', {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json'
					},
					body: JSON.stringify({
						branch_id: payload.id,
						draw_schedule_id: sorteo.draw_schedule_id,
						comission: Number(payload.comission ?? 0),
						prohibited_percentage: Number(payload.prohibited_percentage ?? 0),
						enabled: sorteo.enabled ?? true,
						buy,
						buy_first_place
					})
				});

				if (!scheduleResponse.ok) {
					throw new Error(`No se pudo actualizar el horario ${sorteo.draw_schedule_id}.`);
				}
			}

			acts.add({
				message: 'Puesto actualizado correctamente',
				mode: 'success',
				lifetime: 3
			});
			puestos = puestos.map((item) => item.id === payload.id ? {
				...item,
				...payload,
				prohibited_percentage: Number(payload.prohibited_percentage ?? 0),
				comission: Number(payload.comission ?? 0),
				buy,
				buy_first_place,
				sorteos: sorteos.map((sorteo) => ({
					...sorteo,
					comission: String(payload.comission ?? 0),
					prohibited_percentage: Number(payload.prohibited_percentage ?? 0),
					buy,
					buy_first_place
				}))
			} : item );
			showModal = false;
		} catch (error) {
			console.error('Error al actualizar el puesto:', error);
			acts.add({
				message: 'Error al actualizar el puesto',
				mode: 'error',
				lifetime: 3
			});
		}
	}

	function handleCreateUser(puesto: Puesto) {
		selectedPuesto = puesto;
		selectedUser = {
			id: -1,
			username: '',
			name: '',
			phone: '',
			password: ''
		};
		showUserModal = true;
	}

	function handleEditUser(puesto: Puesto, user: { id?: number; username: string; name: string; phone: string; password?: string }) {
		selectedPuesto = puesto;
		selectedUser = {
			id: user.id ?? -1,
			username: user.username ?? '',
			name: user.name ?? '',
			phone: user.phone ?? '',
			password: ''
		};
		showUserModal = true;
	}

	async function addUser(payload: { username: string; name: string; phone: string; password?: string }) {
		try {
			if (!selectedPuesto?.id) {
				throw new Error('No se puede agregar un usuario sin un puesto seleccionado.');
			}

			const response = await fetch(`/banca/puestos/users`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({"branch_id": selectedPuesto.id, "username": payload.username, "name": payload.name, "phone": payload.phone, "password": payload.password})
			});

			if (!response.ok) {
				acts.add({
					message: 'Error al agregar el usuario',
					mode: 'error',
					lifetime: 3
				});
				return;
			}

			const result = await response.json().catch(() => null);
			const id = result?.items?.[0].new_user_id;

			acts.add({
				message: 'Usuario agregado correctamente',
				mode: 'success',
				lifetime: 3
			});
			puestos = puestos.map((item) => item.id === selectedPuesto?.id ? {
				...item,
				users: [...(item.users ?? []), { id, username: payload.username, name: payload.name, phone: payload.phone }],
				user_count: (item.user_count ?? 0) + 1
			} : item );

			showUserModal = false;
		} catch (error) {
			console.error('Error al agregar el usuario:', error);
			acts.add({
				message: 'Error al agregar el usuario',
				mode: 'error',
				lifetime: 3
			});
		}
	}

	async function handleUpdateUser(payload: { id?: number; username: string; name: string; phone: string; password?: string }) {
		try {
			if (!selectedPuesto?.id || !payload.id) {
				throw new Error('No se puede actualizar un usuario sin un puesto o id válidos.');
			}

			const updatedUser = {
				...payload,
				password: payload.password?.trim() || undefined
			};

			puestos = puestos.map((item) => {
				if (item.id !== selectedPuesto?.id) {
					return item;
				}

				return {
					...item,
					users: (item.users ?? []).map((currentUser) =>
						currentUser.id === payload.id || (currentUser.username === payload.username && currentUser.name === payload.name)
							? {
								...currentUser,
								username: updatedUser.username,
								name: updatedUser.name,
								phone: updatedUser.phone
							}
							: currentUser
					),
				};
			});

			acts.add({
				message: 'Usuario actualizado correctamente',
				mode: 'success',
				lifetime: 3
			});
			showUserModal = false;
		} catch (error) {
			console.error('Error al actualizar el usuario:', error);
			acts.add({
				message: 'Error al actualizar el usuario',
				mode: 'error',
				lifetime: 3
			});
		}
	}

</script>

<PuestoModal
	bind:showModal={showModal}
	bind:puesto={selectedPuesto}
	addPuesto={handleAddPuesto}
	updatePuesto={handleUpdatePuesto}
/>

<ConfirmModal
	bind:showModal={showDeleteModal}
	title="Eliminar puesto"
	message={`Estas seguro de eliminar ${puestoToDelete?.name ?? 'este puesto'}?`}
	confirmText="Eliminar"
	cancelText="Cancelar"
	confirm={handleConfirmDelete}
/>

<UserModal
	bind:showModal={showUserModal}
	bind:user={selectedUser}
	updateUser={handleUpdateUser}
	addUser={addUser}
/>

<svelte:head>
	<title>Puestos</title>
</svelte:head>

{#if ['banking'].includes($auth.user?.role ?? '')}
<section class="page-stack">
	<header class="header-banking">
		<div>
			<h1 class="title">Puestos</h1>
			<p class="subtitle">Gestiona usuarios y sorteos por puesto.</p>
		</div>
		<button onclick={openNewPuesto}>
			Agregar nuevo puesto
		</button>
	</header>
	<div class="panel-list">
		{#each puestos as puesto}
			<PuestoCard
				{puesto}
				expanded={expandedPuestos.includes(puesto.id ?? 0)}
				onToggle={togglePuesto}
				onEdit={handleEdit}
				onDelete={handleDelete}
				onCreateUser={handleCreateUser}
				onEditUser={handleEditUser}
			/>
		{/each}
	</div>
</section>
{/if}

<style>
	section {
		gap: 0;
	}
</style>
