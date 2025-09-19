import { useState } from "react"
import { Button, Input, Label, Select, Alert } from "@medusajs/ui"

type Props = {
	companyId: string
	availableBalance?: number
	onSuccess: () => void
	onCancel: () => void
}

const CreditHistoryForm = ({ companyId, availableBalance, onSuccess, onCancel }: Props) => {
	const [type, setType] = useState<string>("increase")
	const [amount, setAmount] = useState<string>("")
	const [description, setDescription] = useState<string>("")
	const [loading, setLoading] = useState(false)
	const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null)

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault()
		setAlert(null)
			if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
				setAlert({ type: "error", message: "Amount must be a positive number." })
				return
			}
					if (type === "decrease" && availableBalance !== undefined && Number(amount) > availableBalance) {
						setAlert({ type: "error", message: `Cannot decrease more than available balance (${availableBalance}).` })
						return
					}
		setLoading(true)
		try {
					const res = await fetch("/admin/b2b-credit-history", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							company_id: companyId,
							amount: Number(amount),
							type,
							description: description || undefined,
						}),
					})
			const data = await res.json()
			if (data.success) {
				setAlert({ type: "success", message: "Balance added successfully." })
				setTimeout(() => {
					setAlert(null)
					onSuccess()
				}, 1000)
			} else {
				setAlert({ type: "error", message: data.error || "Failed to add balance." })
			}
		} catch (e) {
			console.error(e)
			setAlert({ type: "error", message: "Failed to add balance." })
		} finally {
			setLoading(false)
		}
	}

	return (
		<form className="max-w-lg mx-auto p-6 rounded shadow flex flex-col gap-4" onSubmit={handleSubmit}>
			<h3 className="text-lg font-semibold mb-2">Add Balance</h3>
			{alert && <Alert variant={alert.type === "success" ? "success" : "error"}>{alert.message}</Alert>}
					<div>
						<Label htmlFor="type">Balance Type</Label>
						<Select value={type} onValueChange={setType}>
							  <Select.Trigger id="type">
								<Select.Value placeholder="Select type" />
							</Select.Trigger>
							<Select.Content>
								<Select.Item value="increase">Increase</Select.Item>
								<Select.Item value="decrease">Decrease</Select.Item>
							</Select.Content>
						</Select>
					</div>
			<div>
				<Label htmlFor="amount">Amount</Label>
				<Input id="amount" type="number" min={0.01} step={0.01} value={amount} onChange={e => setAmount(e.target.value)} required autoComplete="off" />
			</div>
			<div>
				<Label htmlFor="description">Description</Label>
				<Input id="description" value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional" />
			</div>
			<div className="flex gap-2 justify-end mt-2">
				<Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>Cancel</Button>
				<Button type="submit" disabled={loading}>Add</Button>
			</div>
		</form>
	)
}

export default CreditHistoryForm
