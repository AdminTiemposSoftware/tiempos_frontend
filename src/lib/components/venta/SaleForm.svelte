<script lang="ts">
    import { tick } from 'svelte';
    import { acts } from '@tadashi/svelte-notification';

    type AmountNameItem = { key?: string; amount: number | string; name: string };

    let {
        priceValue = $bindable(''),
        numberValue = $bindable(''),
        reventadoAmountValue = $bindable(''),
        showReventadoAmount = $bindable(false),
        showingReventadoMatrix = $bindable(false),
        priceInput = $bindable<HTMLInputElement | undefined>(),
        numberInput = $bindable<HTMLInputElement | undefined>(),
        reventadoAmountInput = $bindable<HTMLInputElement | undefined>(),
        selectedAmountName = $bindable<string | null>(null),
        amountNameItems = [],
        showReventado = false,
        updateSalesData
    } = $props();

    function formatThousands(value: string) {
        const digits = value.replace(/\D/g, '');
        return digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
    }

    function parseAmount(value: string) {
        const digits = value.replace(/\D/g, '');
        return digits ? Number.parseInt(digits, 10) : 0;
    }

    function warnInvalidReventadoAmount() {
        acts.add({
            message: 'Reventado debe ser menor que el monto.',
            mode: 'warning',
            lifetime: 3
        });
    }

    function handlePriceInput(event: Event) {
        priceValue = formatThousands((event.currentTarget as HTMLInputElement).value);
        selectedAmountName = null;
        const price = parseAmount(priceValue);
        if (
            parseAmount(reventadoAmountValue) > 0 &&
            (price === 0 || parseAmount(reventadoAmountValue) >= price)
        ) {
            reventadoAmountValue = '';
            warnInvalidReventadoAmount();
        }
    }

    function handleReventadoAmountInput(event: Event) {
        const input = event.currentTarget as HTMLInputElement;
        const value = formatThousands(input.value);
        const reventadoAmount = parseAmount(value);
        const price = parseAmount(priceValue);
        if (price > 0 && reventadoAmount >= price) {
            input.value = reventadoAmountValue;
            warnInvalidReventadoAmount();
            return;
        }
        reventadoAmountValue = value;
        input.value = value;
    }

    function disableReventadoForAmountName() {
        if (!showReventadoAmount && !reventadoAmountValue.trim()) return;
        showReventadoAmount = false;
        reventadoAmountValue = '';
        acts.add({
            message: 'Rifa y reventado no aplican juntos.',
            mode: 'warning',
            lifetime: 3
        });
    }

    function handleNumberInput(event: Event) {
        const target = event.currentTarget as HTMLInputElement;
        const raw = target.value.replace(/[^0-9+*\-]/g, '');
        let result = '';
        let digitCount = 0;
        let lastWasOperator = true;

        for (const char of raw) {
            if (char >= '0' && char <= '9') {
                if (digitCount < 2) {
                    result += char;
                    digitCount += 1;
                    lastWasOperator = false;
                }
                continue;
            }
            if (!['+', '-', '*'].includes(char)) continue;
            if (!lastWasOperator && digitCount > 0) {
                result += char;
                digitCount = 0;
                lastWasOperator = true;
            } else if (lastWasOperator && result.length === 0 && char === '*') {
                result = '*';
            } else if (lastWasOperator && result.length > 0) {
                result = result.slice(0, -1) + char;
            }
        }
        numberValue = result;
    }

    function expandNumberExpression(expression: string): string[] {
        const expanded: string[] = [];
        const addIfValid = (number: number) => {
            if (Number.isInteger(number) && number >= 0 && number <= 99) {
                expanded.push(String(number).padStart(2, '0'));
            }
        };

        for (const part of expression.split('+').map((item) => item.trim()).filter(Boolean)) {
            if (part.includes('*')) {
                const base = Number.parseInt(part.replace('*', '').trim(), 10);
                if (Number.isNaN(base)) continue;
                if (part.startsWith('*') && !part.endsWith('*')) {
                    if (base < 10) {
                        for (let digit = 0; digit < 10; digit++) addIfValid(digit * 10 + base);
                    } else addIfValid(base);
                } else {
                    for (let digit = 0; digit < 10; digit++) addIfValid(base * 10 + digit);
                }
            } else if (part.includes('-')) {
                const [startText, endText] = part.split('-').map((item) => item.trim());
                const start = Number.parseInt(startText, 10);
                const end = Number.parseInt(endText, 10);
                if (Number.isNaN(start) || Number.isNaN(end)) continue;
                for (let number = Math.min(start, end); number <= Math.max(start, end); number++) {
                    addIfValid(number);
                }
            } else {
                addIfValid(Number.parseInt(part, 10));
            }
        }
        return expanded;
    }

    function submitForm(event?: SubmitEvent) {
        event?.preventDefault();
        const price = Number.parseInt(priceValue.replace(/\./g, ''), 10);
        if (!numberValue || !Number.isFinite(price) || price <= 0) return;
        const reventadoAmount = parseAmount(reventadoAmountValue);
        if (showReventadoAmount && reventadoAmount > 0 && reventadoAmount >= price) {
            warnInvalidReventadoAmount();
            reventadoAmountInput?.focus();
            return;
        }
        const numbers = expandNumberExpression(numberValue);
        if (numbers.length > 0) updateSalesData(numbers, price, selectedAmountName);
    }

    async function handleKeydown(event: KeyboardEvent) {
        if (event.repeat) return;
        const target = event.target;
        const isSaleInput = target === priceInput
            || target === numberInput
            || target === reventadoAmountInput;
        if (
            showReventado &&
            event.key.toLowerCase() === 'w' &&
            (!(target instanceof HTMLInputElement)
                || isSaleInput)
            && !(target instanceof HTMLTextAreaElement)
            && !(target instanceof HTMLElement && target.isContentEditable)
        ) {
            event.preventDefault();
            if (selectedAmountName) {
                selectedAmountName = null;
                acts.add({
                    message: 'Se quitó la rifa para aplicar reventado.',
                    mode: 'warning',
                    lifetime: 3
                });
            }
            showReventadoAmount = !showReventadoAmount;
            if (showReventadoAmount) {
                showingReventadoMatrix = true;
                if (priceValue.trim()) {
                    await tick();
                    reventadoAmountInput?.focus();
                } else {
                    priceInput?.focus();
                }
            } else {
                reventadoAmountValue = '';
                priceInput?.focus();
            }
            return;
        }

        const typing = target instanceof HTMLInputElement
            || target instanceof HTMLTextAreaElement
            || (target instanceof HTMLElement && target.isContentEditable);

        if (
            event.key === 'Enter' &&
            document.activeElement === document.body &&
            !priceValue.trim() &&
            !reventadoAmountValue.trim() &&
            !numberValue.trim()
        ) {
            event.preventDefault();
            priceInput?.focus();
            return;
        }

        if (event.key === 'Enter') {
            if (target instanceof HTMLInputElement && target.name === 'sorteo') {
                event.preventDefault();
                priceInput?.focus();
                return;
            }
            if (
                isSaleInput &&
                !priceValue.trim() &&
                !reventadoAmountValue.trim() &&
                !numberValue.trim()
            ) {
                event.preventDefault();
                priceInput?.focus();
                return;
            }
            if (target === priceInput) {
                event.preventDefault();
                if (showReventadoAmount && priceValue.trim()) {
                    reventadoAmountInput?.focus();
                } else {
                    numberInput?.focus();
                }
            } else if (target === reventadoAmountInput && reventadoAmountValue.trim()) {
                event.preventDefault();
                numberInput?.focus();
            } else if (target === numberInput) {
                event.preventDefault();
                submitForm();
                priceInput?.focus();
            }
            return;
        }
        if (typing || !['a', 'A'].includes(event.key)) return;
        event.preventDefault();
        submitForm();
    }

    function handleAmountNameShortcut(event: KeyboardEvent): boolean {
        const target = event.target;
        if (
            event.repeat ||
            target instanceof HTMLTextAreaElement ||
            (target instanceof HTMLElement && target.isContentEditable)
        ) return false;

        const shortcut = amountNameItems.find((item: AmountNameItem) =>
            String(item.key ?? '').toLowerCase() === event.key.toLowerCase()
        );
        const amount = shortcut ? Number(shortcut.amount) : NaN;
        if (!shortcut || !Number.isFinite(amount) || amount < 0) return false;
        event.preventDefault();
        disableReventadoForAmountName();
        selectedAmountName = shortcut.name;
        priceValue = formatThousands(String(amount));
        numberInput?.focus();
        return true;
    }

    function handleWindowKeydown(event: KeyboardEvent) {
        if (showReventado && event.key.toLowerCase() === 'w') {
            void handleKeydown(event);
            return;
        }
        if (handleAmountNameShortcut(event)) return;
        void handleKeydown(event);
    }
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<form onsubmit={submitForm}>
    <div class="amount-fields">
        <label class="question monto">
            <span>Monto:</span>
            <input
                type="text"
                inputmode="numeric"
                pattern="[0-9.]*"
                name="price"
                bind:this={priceInput}
                bind:value={priceValue}
                oninput={handlePriceInput}
            />
        </label>
        {#if showReventado && showReventadoAmount}
            <label class="question reventado">
                <span>Reventado:</span>
                <input
                    type="text"
                    inputmode="numeric"
                    pattern="[0-9.]*"
                    name="reventado"
                    bind:this={reventadoAmountInput}
                    value={reventadoAmountValue}
                    oninput={handleReventadoAmountInput}
                />
            </label>
        {/if}
    </div>
    <label class="question numero">
        <span>Número:</span>
        <input
            name="number"
            inputmode="numeric"
            pattern="[0-9+*\-]*"
            bind:this={numberInput}
            bind:value={numberValue}
            oninput={handleNumberInput}
        />
    </label>
    <button type="submit"><span class="button-name"><p>A</p>gregar</span></button>
</form>

<style>
    form {
        display: flex;
        align-items: flex-end;
        gap: 0.75rem;
        width: 100%;
    }

    .question {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        min-width: 0;
        font-weight: 600;
        font-size: 0.85rem;
    }

    .question input {
        width: 100%;
        height: 2.5rem;
        box-sizing: border-box;
    }

    .amount-fields {
        display: flex;
        box-sizing: border-box;
        align-items: flex-end;
        gap: 0.5rem;
        flex: 1;
        min-width: 6rem;
    }

    .monto, .reventado{
        flex: 1;
    }

    .numero {
        flex: 2;
        min-width: 8rem;
    }

    form > button {
        min-width: 6rem;
        height: 2.5rem;
    }

    @media (max-width: 560px) {
        form {
            display: grid;
            grid-template-columns: 1fr 1fr;
        }

        .amount-fields,
        .numero {
            grid-column: 1 / -1;
        }

        .monto,
        .reventado,
        .numero {
            min-width: 0;
        }

        form > button {
            grid-column: 1 / -1;
        }
    }
</style>
