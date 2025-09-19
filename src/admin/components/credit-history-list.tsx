
import { useEffect, useState } from "react"
import { Heading, Button } from "@medusajs/ui"
import { sdk } from "../lib/sdk"
import CreditHistoryForm from "./credit-history-form"

type CreditHistoryRecord = {
  id: string
  company_id: string
  balance: number
  created_at?: string
  description?: string
}

type Props = {
  companyId: string
  availableBalance?: number
  onRecordAdded?: () => void
}

const PAGE_SIZE = 10

const CreditHistoryList = ({ companyId, availableBalance, onRecordAdded }: Props) => {
  const [records, setRecords] = useState<CreditHistoryRecord[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  const fetchHistory = async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({
        company_id: companyId,
        current_page: String(currentPage),
        page_size: String(PAGE_SIZE),
      })
      const res = await sdk.client.fetch(`/admin/b2b-credit-history?${params.toString()}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      })
      setRecords(Array.isArray(res) ? res : [])
    } catch (e) {
      console.error(e)
      setError("Failed to fetch credit history.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [companyId, currentPage])

  if (showForm) {
    return <CreditHistoryForm
      companyId={companyId}
      availableBalance={availableBalance}
      onSuccess={() => {
        setShowForm(false);
        fetchHistory();
  if (onRecordAdded) onRecordAdded();
      }}
      onCancel={() => setShowForm(false)}
    />
  }

  return (
    <div className="w-full">
      <div className="flex justify-between items-center px-6 mb-4">
        <Heading level="h3" className="text-left">Credit History</Heading>
        <Button type="button" onClick={() => setShowForm(true)}>Add Balance</Button>
      </div>
      {error && <div className="text-red-600 my-2 px-6">{error}</div>}
      <div className="overflow-x-auto px-6 py-4">
        <table className="min-w-full border text-sm">
          <thead>
            <tr>
              <th className="border px-4 py-2 text-center">ID</th>
              <th className="border px-4 py-2 text-center">Amount</th>
              <th className="border px-4 py-2 text-center">Description</th>
              <th className="border px-4 py-2 text-center">Created At</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="text-center py-4">Loading...</td></tr>
            ) : records.length === 0 ? (
              <tr><td colSpan={4} className="text-center py-4">No records found.</td></tr>
            ) : (
              records.map((r) => (
                <tr key={r.id}>
                  <td className="border px-4 py-2 text-center">{r.id}</td>
                  <td className={`border px-4 py-2 text-center ${r.balance > 0 ? 'text-green-600' : r.balance < 0 ? 'text-red-600' : ''}`}>{r.balance}</td>
                  <td className="border px-4 py-2 text-center">{r.description || "-"}</td>
                  <td className="border px-4 py-2 text-center">{r.created_at ? new Date(r.created_at).toLocaleString() : "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2 justify-end mt-2 px-6">
        <Button type="button" disabled={currentPage === 1} onClick={() => setCurrentPage(p => Math.max(1, p - 1))}>Previous</Button>
        <Button type="button" onClick={() => setCurrentPage(p => p + 1)} disabled={records.length < PAGE_SIZE}>Next</Button>
      </div>
    </div>
  )
}

export default CreditHistoryList
