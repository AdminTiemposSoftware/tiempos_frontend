<script lang="ts">
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import PuestoModal from '$lib/components/puestos/PuestoModal.svelte';
	import PuestoCard from '$lib/components/puestos/PuestoCard.svelte';
	import ProhibitedNumberModal, {
		type BulkProhibitedAction,
		type BulkProhibitedFormValue
	} from '$lib/components/ProhibitedNumberModal.svelte';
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
			prohibitedNumbers: ProhibitedNumber[];
		}>;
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

	let { data } = $props();
	let showModal = $state(false);
	let showUserModal = $state(false);
	let showDeleteModal = $state(false);
	let showDeleteProhibitedModal = $state(false);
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
	let showProhibitedModal = $state(false);
	let prohibited = $state<ProhibitedNumber & { id: number }>({
		id: -1,
		number: 0,
		amount: 0,
		starter: 0,
		can_sell_after_amount: true,
		by_amount: false,
		by_percentage: true
	});
	let prohibitedTarget = $state<{ branchId: number; drawScheduleId: number } | null>(null);
	let prohibitedToDelete = $state<{
		branchId: number;
		drawScheduleId: number;
		prohibited: ProhibitedNumber;
	} | null>(null);
	let prohibitedActionInProgress = $state(false);
	let bulkProhibitedActionInProgress = $state(false);
	let bulkProhibitedAction = $state<BulkProhibitedAction | null>(null);
	let bulkDrawOptions = $state<Array<{ id: number; label: string }>>([]);
	let bulkBranchOptions = $derived(
		puestos.flatMap((puesto) => puesto.id ? [{ id: puesto.id, name: puesto.name }] : [])
	);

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
			sorteos: (item.sorteos ?? []).map((sorteo) => ({
				...sorteo,
				prohibitedNumbers: sorteo.prohibitedNumbers ?? []
			})),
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
					const updatedPuesto = {
						...puesto,
						users: data.usersItems ?? [],
						sorteos: (data.drawItems ?? []).map((sorteo: Puesto['sorteos'][number]) => ({
							...sorteo,
							prohibitedNumbers: sorteo.prohibitedNumbers ?? []
						}))
					};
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

	function handleAddProhibited(sorteo: { draw_schedule_id: number }) {
		const branchId = selectedPuesto?.id;
		if (!branchId) return;
		bulkProhibitedAction = null;
		prohibitedTarget = { branchId, drawScheduleId: sorteo.draw_schedule_id };
		prohibited = {
			id: -1,
			number: 0,
			amount: 0,
			starter: 0,
			can_sell_after_amount: true,
			by_amount: false,
			by_percentage: true
		};
		showProhibitedModal = true;
	}

	function handleEditProhibited(
		branchId: number,
		sorteo: { draw_schedule_id: number },
		prohibitedNumber: ProhibitedNumber
	) {
		if (!branchId) return;
		bulkProhibitedAction = null;
		prohibitedTarget = { branchId, drawScheduleId: sorteo.draw_schedule_id };
		prohibited = { ...prohibitedNumber };
		showProhibitedModal = true;
	}

	async function fetchPuestoDetails(puestoId: number) {
		const response = await fetch(`/banca/puestos/${puestoId}/details`);
		const result = await response.json().catch(() => null);
		if (!response.ok || !Array.isArray(result?.drawItems)) {
			throw new Error(result?.error ?? 'No se pudieron cargar los sorteos del puesto.');
		}
		const sorteos = result.drawItems.map((sorteo: Puesto['sorteos'][number]) => ({
			...sorteo,
			prohibitedNumbers: sorteo.prohibitedNumbers ?? []
		}));
		puestos = puestos.map((puesto) => puesto.id === puestoId
			? { ...puesto, users: result.usersItems ?? puesto.users, sorteos }
			: puesto
		);
		return { puestoId, sorteos };
	}

	async function loadAllPuestoDetails() {
		const details = await Promise.all(
			puestos.filter((puesto): puesto is Puesto & { id: number } => Boolean(puesto.id))
				.map((puesto) => fetchPuestoDetails(puesto.id))
		);
		return details;
	}

	async function openBulkProhibitedModal(action: BulkProhibitedAction) {
		bulkProhibitedAction = action;
		prohibited = {
			id: -1,
			number: 0,
			amount: 0,
			starter: 0,
			can_sell_after_amount: true,
			by_amount: false,
			by_percentage: true
		};
		bulkDrawOptions = [];
		if (action === 'add-to-draw' || action === 'remove-from-draw') {
			bulkProhibitedActionInProgress = true;
			try {
				const details = await loadAllPuestoDetails();
				const options = new Map<number, string>();
				for (const detail of details) {
					for (const sorteo of detail.sorteos) {
						if (!options.has(sorteo.draw_schedule_id)) {
							const time = sorteo.draw_schedule_time ? ` (${sorteo.draw_schedule_time})` : '';
							options.set(sorteo.draw_schedule_id, `${sorteo.draw_name} ${sorteo.draw_schedule_name}${time}`);
						}
					}
				}
				bulkDrawOptions = [...options].map(([id, label]) => ({ id, label }));
				if (bulkDrawOptions.length === 0) {
					acts.add({ message: 'No hay sorteos disponibles para esta banca.', mode: 'error', lifetime: 4 });
					bulkProhibitedAction = null;
					return;
				}
			} catch (error) {
				console.error('Error al cargar los sorteos para la acción masiva:', error);
				acts.add({
					message: error instanceof Error ? error.message : 'Error al cargar los sorteos.',
					mode: 'error',
					lifetime: 4
				});
				bulkProhibitedAction = null;
				return;
			} finally {
				bulkProhibitedActionInProgress = false;
			}
		}
		showProhibitedModal = true;
	}

	function updateProhibitedNumbers(
		puestoId: number,
		drawScheduleId: number,
		update: (items: ProhibitedNumber[]) => ProhibitedNumber[]
	) {
		puestos = puestos.map((puesto) => puesto.id === puestoId
			? {
				...puesto,
				sorteos: puesto.sorteos.map((sorteo) =>
					sorteo.draw_schedule_id === drawScheduleId
						? { ...sorteo, prohibitedNumbers: update(sorteo.prohibitedNumbers) }
						: sorteo
				)
			}
			: puesto
		);
	}

	function handleDeleteProhibited(
		puestoId: number,
		sorteo: { draw_schedule_id: number },
		prohibitedNumber: ProhibitedNumber
	) {
		prohibitedToDelete = {
			branchId: puestoId,
			drawScheduleId: sorteo.draw_schedule_id,
			prohibited: prohibitedNumber
		};
		showDeleteProhibitedModal = true;
	}

	async function confirmDeleteProhibited() {
		const target = prohibitedToDelete;
		if (!target) return;

		try {
			const response = await fetch(`/banca/puestos/${target.branchId}/prohibited`, {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					scope: 'draw',
					draw_schedule_id: target.drawScheduleId,
					prohibited_id: target.prohibited.id,
					number: target.prohibited.number
				})
			});
			const result = await response.json().catch(() => null);
			if (!response.ok) {
				throw new Error(result?.detail ?? result?.error ?? 'Error al eliminar el número prohibido.');
			}

			updateProhibitedNumbers(target.branchId, target.drawScheduleId, (items) =>
				items.filter((item) => item.id !== target.prohibited.id)
			);
			acts.add({ message: 'Número prohibido eliminado correctamente.', mode: 'success', lifetime: 3 });
		} catch (error) {
			console.error('Error al eliminar número prohibido:', error);
			acts.add({
				message: error instanceof Error ? error.message : 'Error al eliminar el número prohibido.',
				mode: 'error',
				lifetime: 3
			});
		}
	}

	async function addProhibitedInScope(
		scope: 'branch' | 'draw',
		targetId: number,
		prohibitedNumber: BulkProhibitedFormValue
	) {
		const response = await fetch('/banca/puestos/prohibited', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				scope,
				...(scope === 'branch' ? { branch_id: targetId } : { draw_schedule_id: targetId }),
				number: prohibitedNumber.number,
				amount: prohibitedNumber.amount,
				starter: prohibitedNumber.starter,
				can_sell_after_amount: prohibitedNumber.can_sell_after_amount,
				by_amount: prohibitedNumber.by_amount,
				by_percentage: prohibitedNumber.by_percentage
			})
		});
		const result = await response.json().catch(() => null);
		if (!response.ok) {
			throw new Error(result?.detail ?? result?.error ?? 'Error al agregar el número prohibido.');
		}
		if (!Array.isArray(result?.items)) {
			throw new Error('La acción masiva no devolvió los números creados.');
		}

		const created = result.items.map((item: Record<string, unknown>) => {
			const id = Number(item.id);
			const branchId = Number(item.branch_id);
			const drawScheduleId = Number(item.draw_schedule_id);
			if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(branchId) || branchId <= 0 ||
				!Number.isInteger(drawScheduleId) || drawScheduleId <= 0) {
				throw new Error('Un número creado no devolvió identificadores válidos.');
			}
			return {
				branchId,
				drawScheduleId,
				prohibited: {
					id,
					number: Number(item.number),
					amount: Number(item.amount),
					starter: Number(item.starter),
					can_sell_after_amount: Boolean(item.can_sell_after_amount),
					by_amount: Boolean(item.by_amount),
					by_percentage: Boolean(item.by_percentage)
				} satisfies ProhibitedNumber
			};
		});

		for (const item of created) {
			updateProhibitedNumbers(item.branchId, item.drawScheduleId, (items) => [
				...items,
				item.prohibited
			]);
		}
		return created.length;
	}

	async function executeBulkProhibitedAction(form: BulkProhibitedFormValue) {
		if (bulkProhibitedActionInProgress) return;
		bulkProhibitedActionInProgress = true;
		try {
			let added = 0;
			let removed = 0;
			let eligible = 0;

			if (form.action === 'add-to-branch' || form.action === 'remove-from-branch') {
				if (!form.branchId) throw new Error('Selecciona un puesto.');
				const detail = await fetchPuestoDetails(form.branchId);
				const prohibitedInBranch = detail.sorteos.flatMap((sorteo) =>
					sorteo.prohibitedNumbers.filter((item) => Number(item.number) === form.number)
				);

				if (form.action === 'add-to-branch') {
					eligible = detail.sorteos.length;
					added = await addProhibitedInScope('branch', form.branchId, form);
				} else {
					eligible = detail.sorteos.length;
					if (prohibitedInBranch.length > 0) {
						const response = await fetch('/banca/puestos/prohibited', {
							method: 'DELETE',
							headers: { 'Content-Type': 'application/json' },
							body: JSON.stringify({ number: form.number, scope: 'branch', branch_id: form.branchId })
						});
						const result = await response.json().catch(() => null);
						if (!response.ok) {
							throw new Error(result?.detail ?? result?.error ?? 'Error al eliminar el número prohibido.');
						}
						for (const sorteo of detail.sorteos) {
							updateProhibitedNumbers(form.branchId, sorteo.draw_schedule_id, (items) =>
								items.filter((item) => Number(item.number) !== form.number)
							);
						}
						removed = prohibitedInBranch.length;
					}
				}
			} else {
				if (!form.drawScheduleId) throw new Error('Selecciona un sorteo.');
				const details = await loadAllPuestoDetails();
				const targets = details.flatMap((detail) =>
					detail.sorteos
						.filter((sorteo) => sorteo.draw_schedule_id === form.drawScheduleId)
						.map((sorteo) => ({ ...detail, sorteo }))
				);
				eligible = targets.length;

				for (const target of targets) {
					const existing = target.sorteo.prohibitedNumbers.filter((item) => Number(item.number) === form.number);
					if (form.action === 'remove-from-draw') {
						removed += existing.length;
					}
				}

				if (form.action === 'add-to-draw') {
					added = await addProhibitedInScope('draw', form.drawScheduleId, form);
				} else if (removed > 0) {
					const response = await fetch('/banca/puestos/prohibited', {
						method: 'DELETE',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({
							number: form.number,
							scope: 'draw',
							draw_schedule_id: form.drawScheduleId
						})
					});
					const result = await response.json().catch(() => null);
					if (!response.ok) {
						throw new Error(result?.detail ?? result?.error ?? 'Error al eliminar el número prohibido.');
					}
					for (const target of targets) {
						updateProhibitedNumbers(target.puestoId, form.drawScheduleId, (items) =>
							items.filter((item) => Number(item.number) !== form.number)
						);
					}
				}
			}

			const message = eligible === 0
				? form.action === 'add-to-branch'
					? 'El puesto seleccionado no tiene sorteos asociados.'
					: form.action === 'remove-from-branch'
						? 'El número no se encontró en el puesto seleccionado.'
						: 'No hay puestos asociados al sorteo seleccionado.'
				: form.action.startsWith('add')
					? added > 0
						? `Números agregados con éxito: ${added}.`
						: 'El número ya estaba prohibido en el alcance seleccionado.'
					: removed > 0
						? `Números eliminados con éxito: ${removed}.`
						: 'El número no estaba prohibido en el alcance seleccionado.';
			acts.add({ message, mode: eligible === 0 ? 'error' : 'success', lifetime: 5 });
			showProhibitedModal = false;
			bulkProhibitedAction = null;
		} catch (error) {
			console.error('Error al ejecutar la acción masiva de números prohibidos:', error);
			acts.add({
				message: error instanceof Error ? error.message : 'Error al ejecutar la acción sobre números prohibidos.',
				mode: 'error',
				lifetime: 5
			});
		} finally {
			bulkProhibitedActionInProgress = false;
		}
	}

	function closeBulkProhibitedModal() {
		if (bulkProhibitedActionInProgress) return;
		showProhibitedModal = false;
		bulkProhibitedAction = null;
	}

	async function saveProhibitedNumber(payload: ProhibitedNumber) {
		const target = prohibitedTarget;
		if (!target || prohibitedActionInProgress) return;
		prohibitedActionInProgress = true;
		try {
			const response = await fetch(`/banca/puestos/${target.branchId}/prohibited`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					draw_schedule_id: target.drawScheduleId,
					number: Number(payload.number),
					amount: Number(payload.amount),
					starter: Number(payload.starter),
					can_sell_after_amount: payload.can_sell_after_amount,
					by_amount: payload.by_amount,
					by_percentage: payload.by_percentage
				})
			});
			const result = await response.json().catch(() => null);
			if (!response.ok) {
				acts.add({
					message: result?.detail ?? result?.error ?? 'Error al agregar el número prohibido.',
					mode: 'error',
					lifetime: 3
				});
				return;
			}

			const id = Number(result?.items?.[0]?.id ?? result?.items?.[0]?.NewProhibitedId);
			if (!Number.isInteger(id) || id <= 0) {
				throw new Error('The saved prohibited number did not return a valid id.');
			}
			const newProhibited = { ...payload, id };
			puestos = puestos.map((puesto) => puesto.id === target.branchId
				? {
					...puesto,
					sorteos: puesto.sorteos.map((sorteo) =>
						sorteo.draw_schedule_id === target.drawScheduleId
							? { ...sorteo, prohibitedNumbers: [...sorteo.prohibitedNumbers, newProhibited] }
							: sorteo
					)
				}
				: puesto
			);
			showProhibitedModal = false;
			acts.add({ message: 'Número prohibido agregado correctamente.', mode: 'success', lifetime: 3 });
		} catch (error) {
			console.error('Error al agregar número prohibido:', error);
			acts.add({ message: 'Error al agregar el número prohibido.', mode: 'error', lifetime: 3 });
		} finally {
			prohibitedActionInProgress = false;
		}
	}

	async function updateProhibitedNumber(payload: ProhibitedNumber) {
		const target = prohibitedTarget;
		if (!target || payload.id <= 0 || prohibitedActionInProgress) return;
		prohibitedActionInProgress = true;
		try {
			const response = await fetch(`/banca/puestos/${target.branchId}/prohibited`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					id: payload.id,
					number: Number(payload.number),
					amount: Number(payload.amount),
					starter: Number(payload.starter),
					can_sell_after_amount: payload.can_sell_after_amount,
					by_amount: payload.by_amount,
					by_percentage: payload.by_percentage
				})
			});
			const result = await response.json().catch(() => null);
			if (!response.ok) {
				throw new Error(result?.detail ?? result?.error ?? 'Error al actualizar el número prohibido.');
			}

			updateProhibitedNumbers(target.branchId, target.drawScheduleId, (items) =>
				items.map((item) =>
					item.id === payload.id
						? {
							...item,
							number: Number(payload.number),
							amount: Number(payload.amount),
							starter: Number(payload.starter),
							can_sell_after_amount: payload.can_sell_after_amount,
							by_amount: payload.by_amount,
							by_percentage: payload.by_percentage
						}
						: item
				)
			);
			showProhibitedModal = false;
			acts.add({ message: 'Número prohibido actualizado correctamente.', mode: 'success', lifetime: 3 });
		} catch (error) {
			console.error('Error al actualizar número prohibido:', error);
			acts.add({
				message: error instanceof Error ? error.message : 'Error al actualizar el número prohibido.',
				mode: 'error',
				lifetime: 3
			});
		} finally {
			prohibitedActionInProgress = false;
		}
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

<ConfirmModal
	bind:showModal={showDeleteProhibitedModal}
	message={
		prohibitedToDelete
			? `¿Estás seguro de eliminar el número ${String(prohibitedToDelete.prohibited.number).padStart(2, '0')} de este sorteo?`
			: '¿Estás seguro de eliminar este número prohibido?'
	}
	confirmText="Eliminar"
	cancelText="Cancelar"
	confirm={confirmDeleteProhibited}
/>

<UserModal
	bind:showModal={showUserModal}
	bind:user={selectedUser}
	updateUser={handleUpdateUser}
	addUser={addUser}
/>

<ProhibitedNumberModal
	bind:showModal={showProhibitedModal}
	bind:prohibited
	title={prohibited.id === -1 ? 'Agregar número prohibido al sorteo' : 'Editar número prohibido'}
	bulkAction={bulkProhibitedAction}
	branches={bulkBranchOptions}
	draws={bulkDrawOptions}
	busy={bulkProhibitedActionInProgress || prohibitedActionInProgress}
	handleAddProhibitedNumber={saveProhibitedNumber}
	handleUpdateProhibitedNumber={updateProhibitedNumber}
	handleBulkSubmit={executeBulkProhibitedAction}
	handleBulkClose={closeBulkProhibitedModal}
/>

<svelte:head>
	<title>Puestos</title>
</svelte:head>

{#if ['banking'].includes($auth.user?.role ?? '')}
<section class="page-stack">
	<header class="header-banking">
		<div>
			<h1 class="title">Puestos</h1>
			<p class="subtitle">Gestiona usuarios, sorteos y números prohibidos de los puestos.</p>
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
				onAddProhibited={(sorteo) => {
					selectedPuesto = puesto;
					handleAddProhibited(sorteo);
				}}
				onEditProhibited={(sorteo, prohibitedNumber) =>
					handleEditProhibited(puesto.id ?? 0, sorteo, prohibitedNumber)
				}
				onDeleteProhibited={(sorteo, prohibitedNumber) =>
					handleDeleteProhibited(puesto.id ?? 0, sorteo, prohibitedNumber)
				}
			/>
		{/each}
	</div>
	<div class="quick-actions-panel" aria-label="Acciones rápidas para números prohibidos">
		<div class="quick-actions-heading">
			<h2>Números prohibidos</h2>
		</div>
		<div class="quick-actions-buttons">
			<button class="quick-action" type="button" disabled={bulkProhibitedActionInProgress} onclick={() => openBulkProhibitedModal('add-to-branch')}>
				Agregar a todos los sorteos de un puesto
			</button>
			<button class="quick-action" type="button" disabled={bulkProhibitedActionInProgress} onclick={() => openBulkProhibitedModal('add-to-draw')}>
				Agregar a todos los puestos de un sorteo
			</button>
			<button class="quick-action quick-action--negative" type="button" disabled={bulkProhibitedActionInProgress} onclick={() => openBulkProhibitedModal('remove-from-branch')}>
				Eliminar de todos los sorteos de un puesto
			</button>
			<button class="quick-action quick-action--negative" type="button" disabled={bulkProhibitedActionInProgress} onclick={() => openBulkProhibitedModal('remove-from-draw')}>
				Eliminar de todos los puestos de un sorteo
			</button>
		</div>
	</div>
</section>
{/if}

<style>
	section {
		gap: 0;
	}

	.quick-actions-panel {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		width: 100%;
		padding: 0.75rem 0;
	}

	.quick-actions-heading {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
	}

	.quick-actions-heading::before,
	.quick-actions-heading::after {
		flex: 1;
		border-top: 1px solid var(--color-border);
		content: '';
	}

	.quick-actions-heading h2 {
		margin: 0;
		font-size: 1rem;
		font-weight: 600;
		white-space: nowrap;
	}

	.quick-actions-buttons {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		width: 100%;
	}

	.quick-actions-buttons .quick-action {
		display: inline-flex;
		padding: 0.35rem 0.75rem;
		background: transparent;
		color: var(--color-theme-1);
		font-size: 0.9rem;
		font-weight: 500;
		white-space: nowrap;
	}

	.quick-actions-buttons .quick-action:hover {
		background: transparent;
		color: #0056b3;
		text-decoration: underline;
		transform: none;
	}

	.quick-actions-buttons .quick-action--negative {
		color: var(--color-theme-3);
	}

	.quick-actions-buttons .quick-action--negative:hover {
		color: var(--color-theme-4);
	}

	.quick-actions-buttons .quick-action + .quick-action::before {
		margin-right: 0.75rem;
		color: var(--color-border);
		content: '|';
	}
</style>
