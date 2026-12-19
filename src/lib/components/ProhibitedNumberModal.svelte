<script lang="ts">
	export type ProhibitedNumber = {
		id: number;
		number: number;
		amount: number | string;
		starter: number | string;
		can_sell_after_amount: boolean;
		by_amount: boolean;
		by_percentage: boolean;
	};

	export type BulkProhibitedAction =
		| 'add-to-branch'
		| 'add-to-draw'
		| 'remove-from-branch'
		| 'remove-from-draw';

	export type BulkProhibitedFormValue = {
		action: BulkProhibitedAction;
		number: number;
		amount: number;
		starter: number;
		can_sell_after_amount: boolean;
		by_amount: boolean;
		by_percentage: boolean;
		branchId?: number;
		drawScheduleId?: number;
	};

	type BranchOption = { id: number; name: string };
	type DrawOption = { id: number; label: string };

	let {
		showModal = $bindable(false),
		prohibited = $bindable<ProhibitedNumber>({
			id: -1,
			number: 0,
			amount: 0,
			starter: 0,
			can_sell_after_amount: true,
			by_amount: false,
			by_percentage: true
		}),
		title = 'Agregar número prohibido',
		confirmText = 'Guardar',
		cancelText = 'Cancelar',
		handleAddProhibitedNumber,
		handleUpdateProhibitedNumber,
		handleDeleteProhibitedNumber,
		bulkAction = null,
		branches = [],
		draws = [],
		busy = false,
		handleBulkSubmit,
		handleBulkClose
	}: {
		showModal?: boolean;
		prohibited?: ProhibitedNumber;
		title?: string;
		confirmText?: string;
		cancelText?: string;
		handleAddProhibitedNumber?: (value: ProhibitedNumber) => void | Promise<void>;
		handleUpdateProhibitedNumber?: (value: ProhibitedNumber) => void | Promise<void>;
		handleDeleteProhibitedNumber?: (value: ProhibitedNumber) => void | Promise<void>;
		bulkAction?: BulkProhibitedAction | null;
		branches?: BranchOption[];
		draws?: DrawOption[];
		busy?: boolean;
		handleBulkSubmit?: (value: BulkProhibitedFormValue) => void | Promise<void>;
		handleBulkClose?: () => void;
	} = $props();

	let numberInput = $state<HTMLInputElement>();
	let amountInput = $state<HTMLInputElement>();
	let starterInput = $state<HTMLInputElement>();
	let numberInputValue = $state('');
	let branchId = $state<number | ''>('');
	let drawScheduleId = $state<number | ''>('');
	let wasOpen = false;

	$effect(() => {
		if (showModal && !wasOpen) {
			numberInputValue = prohibited.id === -1 ? '' : String(prohibited.number);
			branchId = '';
			drawScheduleId = '';
			numberInput?.focus();
		}
		wasOpen = showModal;
	});

	function handleNumberInput(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		numberInputValue = input.value.replace(/\D/g, '').slice(0, 2);
		input.value = numberInputValue;
		if (numberInputValue !== '') {
			prohibited.number = Number(numberInputValue);
		}
	}

	const needsBranch = $derived(
		bulkAction === 'add-to-branch' || bulkAction === 'remove-from-branch'
	);
	const needsDraw = $derived(bulkAction === 'add-to-draw' || bulkAction === 'remove-from-draw');
	const isAdding = $derived(
		bulkAction === null || bulkAction === 'add-to-branch' || bulkAction === 'add-to-draw'
	);
	const modalTitle = $derived(
		bulkAction === null
			? title
			: bulkAction === 'add-to-branch'
				? 'Agregar número a todos los sorteos de un puesto'
				: bulkAction === 'add-to-draw'
					? 'Agregar número a todos los puestos de un sorteo'
					: bulkAction === 'remove-from-branch'
						? 'Eliminar número de todos los sorteos de un puesto'
						: 'Eliminar número de todos los puestos de un sorteo'
	);

	function onClose() {
		if (busy) return;
		showModal = false;
		if (bulkAction !== null) {
			handleBulkClose?.();
			return;
		}
		resetProhibited();
	}

	function resetProhibited() {
		numberInputValue = '';
		prohibited = {
			id: -1,
			number: 0,
			amount: 0,
			starter: 0,
			can_sell_after_amount: true,
			by_amount: false,
			by_percentage: true
		};
	}

	function handleSubmit() {
		const number = Number(numberInputValue);
		const amount = Number(prohibited.amount);
		const starter = Number(prohibited.starter);

		if (!/^\d{1,2}$/.test(numberInputValue) || !Number.isInteger(number) || number < 0 || number > 99) return;
		if (isAdding && (!Number.isFinite(starter) || starter < 0)) return;
		if (isAdding && prohibited.by_amount && (!Number.isFinite(amount) || amount < 0)) return;

		if (bulkAction !== null) {
			if (needsBranch && branchId === '') return;
			if (needsDraw && drawScheduleId === '') return;
			void handleBulkSubmit?.({
				action: bulkAction,
				number,
				amount: prohibited.by_amount ? amount : 0,
				starter: isAdding ? starter : 0,
				can_sell_after_amount: isAdding ? prohibited.can_sell_after_amount : false,
				by_amount: isAdding ? prohibited.by_amount : false,
				by_percentage: isAdding ? prohibited.by_percentage : true,
				...(needsBranch ? { branchId: Number(branchId) } : {}),
				...(needsDraw ? { drawScheduleId: Number(drawScheduleId) } : {})
			});
			return;
		}

		try {
			const submitted = { ...prohibited };
			if (prohibited.id === -1) {
				void handleAddProhibitedNumber?.(submitted);
			} else {
				void handleUpdateProhibitedNumber?.(submitted);
			}
			resetProhibited();
		} catch (error) {
			console.error('Error al confirmar número prohibido:', error);
		}
	}

	function handleKeyInput(event: KeyboardEvent) {
		if (event.key !== 'Enter') return;
		event.preventDefault();

		const target = event.target;
		if (target instanceof HTMLInputElement && target.id === 'prohibited-number') {
			if (bulkAction !== null && !isAdding) {
				handleSubmit();
			} else if (amountInput?.disabled) {
				starterInput?.focus();
			} else {
				amountInput?.focus();
			}
		} else if (target instanceof HTMLInputElement && target.id === 'prohibited-amount') {
			starterInput?.focus();
		} else if (target instanceof HTMLInputElement && target.id === 'prohibited-starter') {
			handleSubmit();
		}
	}
</script>

<svelte:window onkeydown={handleKeyInput} />
{#if showModal}
	<div
		class="modal-backdrop"
		role="button"
		tabindex="0"
		onclick={onClose}
		onkeydown={(event) => event.key === 'Escape' && onClose()}
	>
		<div class="modal" role="presentation" onclick={(event) => event.stopPropagation()}>
			<h2 class="modal-title">{modalTitle}</h2>
			<form
				class="modal-form"
				onsubmit={(event) => {
					event.preventDefault();
					handleSubmit();
				}}
			>
				{#if needsBranch}
					<label class="modal-label" for="prohibited-branch">Puesto</label>
					<select id="prohibited-branch" class="modal-input" bind:value={branchId} required>
						<option value="" disabled>Selecciona un puesto</option>
						{#each branches as branch (branch.id)}
							<option value={branch.id}>{branch.name}</option>
						{/each}
					</select>
				{:else if needsDraw}
					<label class="modal-label" for="prohibited-draw">Sorteo</label>
					<select id="prohibited-draw" class="modal-input" bind:value={drawScheduleId} required>
						<option value="" disabled>Selecciona un sorteo</option>
						{#each draws as draw (draw.id)}
							<option value={draw.id}>{draw.label}</option>
						{/each}
					</select>
				{/if}

				<div class="row">
					<div class="number-field">
						<label class="modal-label" for="prohibited-number">Número</label>
						<input
							class="modal-input"
							id="prohibited-number"
							type="text"
							maxlength="2"
							pattern="[0-9+*\-]*"
							inputmode="numeric"
							min="0"
                            max="99"
							bind:this={numberInput}
							bind:value={numberInputValue}
							oninput={handleNumberInput}
							required
						/>

					</div>
					{#if isAdding}
						<div class="amount-field">
							<label class="modal-label" for="prohibited-amount">Monto</label>
							<input
								class="modal-input"
								id="prohibited-amount"
								type="number"
								inputmode="decimal"
								min="0"
								step="0.01"
								bind:this={amountInput}
								bind:value={prohibited.amount}
								disabled={!prohibited.by_amount}
								required={prohibited.by_amount}
							/>
						</div>
						<div class="amount-field">
							<label class="modal-label" for="prohibited-starter">Monto de arranque</label>
							<input
								class="modal-input"
								id="prohibited-starter"
								type="number"
								inputmode="decimal"
								min="0"
								step="0.01"
								bind:this={starterInput}
								bind:value={prohibited.starter}
								required
							/>
						</div>
					{/if}
				</div>

				{#if isAdding}
					<div class="checkbox-field">
						<input
							class="switch-input"
							id="prohibited-can-sell-after-amount"
							type="checkbox"
							bind:checked={prohibited.can_sell_after_amount}
						/>
						<label class="modal-label" for="prohibited-can-sell-after-amount">
							Puede vender después del monto
						</label>
					</div>
					<div class="checkbox-field">
						<input
							class="switch-input"
							id="prohibited-by-amount"
							type="checkbox"
							bind:checked={prohibited.by_amount}
						/>
						<label class="modal-label" for="prohibited-by-amount">Por monto</label>
					</div>
					<div class="checkbox-field">
						<input
							class="switch-input"
							id="prohibited-by-percentage"
							type="checkbox"
							bind:checked={prohibited.by_percentage}
						/>
						<label class="modal-label" for="prohibited-by-percentage">Porcentaje</label>
					</div>
				{/if}

				<div class="modal-actions modal-actions--form">
					<button type="button" onclick={onClose} disabled={busy}>{cancelText}</button>
					<button type="submit" class:negative={bulkAction?.startsWith('remove')} disabled={busy}>
						{busy ? 'Procesando…' : bulkAction === null ? confirmText : isAdding ? 'Agregar' : 'Eliminar'}
					</button>
				</div>

				{#if handleDeleteProhibitedNumber && prohibited.id !== -1}
					<button
						type="button"
						onclick={() => handleDeleteProhibitedNumber?.(prohibited)}
						class="negative"
						disabled={busy}
					>
						Eliminar número prohibido
					</button>
				{/if}
			</form>
		</div>
	</div>
{/if}

<style>
	.modal {
		width: min(500px, calc(100vw - 2rem));
	}

	.modal-form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.modal-input {
		box-sizing: border-box;
		width: 100%;
	}

	.row {
		display: flex;
		gap: 0.75rem;
		width: 100%;
	}

	.number-field {
		flex: 1;
	}

	.amount-field {
		flex: 3;
	}

	.checkbox-field {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.checkbox-field .switch-input {
		flex: 0 0 auto;
	}

	.checkbox-field .modal-label {
		margin: 0;
	}

	.modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
	}
</style>
