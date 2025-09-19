
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CurrencyDollar } from "@medusajs/icons"
import { Container, Heading, Input, Button, Alert, Label } from "@medusajs/ui"
import { useState, useEffect } from "react"
import { sdk } from "../../lib/sdk"
import CreditHistoryList from "../../components/credit-history-list"

type CompanyCredit = {
  id?: number
  company_id: string
  company_name?: string
  credit_limit: number
  available_balance: number
}

type ApiResponse = {
  pageTotal: number
  totalCount: number
  companies: CompanyCredit[]
}

const PAGE_SIZE = 10

const B2bCreditPage = () => {
  const [companies, setCompanies] = useState<CompanyCredit[]>([])
  const [companyId, setCompanyId] = useState("")
  const [companyName, setCompanyName] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [historyCompanyId, setHistoryCompanyId] = useState<string | null>(null)

  const fetchCompanies = async () => {
    setLoading(true)
    setError(null)
    try {
      const params: {
        current_page: number
        page_size: number
        company_id?: string
        company_name?: string
      } = {
        current_page: currentPage,
        page_size: PAGE_SIZE,
      }
      if (companyId) params.company_id = companyId
      if (companyName) params.company_name = `%${companyName}%`
      const queryString = new URLSearchParams(params).toString()
      const res: ApiResponse = await sdk.client.fetch(`/admin/b2b-credit?${queryString}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      })
      setCompanies(res.companies)
      setTotalCount(res.totalCount)
    } catch (e) {
      console.error(e)
      setError("Failed to fetch companies.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCompanies()
  }, [currentPage])

  const handleFilter = (e: React.FormEvent) => {
    e.preventDefault()
    setCurrentPage(1)
    fetchCompanies()
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE)

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Company Credits</Heading>
      </div>
      {!historyCompanyId && (
        <div className="flex flex-wrap justify-between items-center px-6 pt-4 pb-6">
          <form className="flex flex-wrap gap-4 items-end" onSubmit={handleFilter}>
            <div>
              <Label htmlFor="company_id">Company ID</Label>
              <Input
                id="company_id"
                name="company_id"
                value={companyId}
                onChange={e => setCompanyId(e.target.value)}
                placeholder="Filter by ID"
                autoComplete="off"
              />
            </div>
            <div>
              <Label htmlFor="company_name">Company Name</Label>
              <Input
                id="company_name"
                name="company_name"
                value={companyName}
                onChange={e => setCompanyName(e.target.value)}
                placeholder="Filter by Name"
                autoComplete="off"
              />
            </div>
            <Button type="submit" className="h-10">Filter</Button>
          </form>
        </div>
      )}
      {error && (
        <div className="px-6 py-2">
          <Alert variant="error" dismissible>{error}</Alert>
        </div>
      )}
      <div className="overflow-x-auto px-6 py-4">
        {historyCompanyId ? (
          <>
            <div className="mb-4 flex items-center">
              <Button type="button" variant="secondary" onClick={() => setHistoryCompanyId(null)}>
                ← Back to Companies
              </Button>
            </div>
            <CreditHistoryList
              companyId={historyCompanyId}
              availableBalance={
                companies.find((c) => c.company_id === historyCompanyId)?.available_balance ?? 0
              }
              onRecordAdded={() => fetchCompanies()}
            />
          </>
        ) : (
          <table className="min-w-full border text-sm">
            <thead>
              <tr>
                <th className="border px-4 py-2 text-left">Company ID</th>
                <th className="border px-4 py-2 text-left">Company Name</th>
                <th className="border px-4 py-2 text-left">Available Balance</th>
                <th className="border px-4 py-2 text-left">Credit History</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="text-center py-4">Loading...</td></tr>
              ) : companies.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-4">No companies found.</td></tr>
              ) : (
                companies.map((c) => (
                  <tr key={c.id || c.company_id}>
                    <td className="border px-4 py-2">{c.company_id}</td>
                    <td className="border px-4 py-2">{c.company_name}</td>
                    <td className="border px-4 py-2">{c.available_balance}</td>
                    <td className="border px-4 py-2">
                      <Button
                        type="button"
                        onClick={() => {
                          setHistoryCompanyId(c.company_id)
                        }}
                      >
                        View History
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
      {!historyCompanyId && (
        <div className="flex flex-col md:flex-row justify-between items-center px-6 py-4 gap-2">
          <span>Page {currentPage} of {totalPages || 1}</span>
          <div className="flex gap-2 flex-wrap items-center">
            <Button type="button" disabled={currentPage === 1} onClick={() => setCurrentPage(p => Math.max(1, p - 1))}>Previous</Button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => (
              <Button
                key={pageNum}
                type="button"
                variant={pageNum === currentPage ? "primary" : "secondary"}
                className={pageNum === currentPage ? "font-bold border border-blue-600" : ""}
                onClick={() => setCurrentPage(pageNum)}
                disabled={pageNum === currentPage}
                style={{ minWidth: 36 }}
              >
                {pageNum}
              </Button>
            ))}
            <Button type="button" disabled={currentPage === totalPages || totalPages === 0} onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}>Next</Button>
          </div>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Purchase Credit",
  icon: CurrencyDollar,
})

export default B2bCreditPage
